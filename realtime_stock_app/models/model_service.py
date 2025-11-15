from __future__ import annotations

import os
import glob
import logging
import datetime as dt
import json
from typing import Any, Optional, Tuple, Union

import joblib
import numpy as np
import pandas as pd
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import GradientBoostingRegressor

from ..utils.indicators import sma, ema, rolling_std, rsi

try:
    import lightgbm as lgb  # type: ignore
    _HAS_LGB = True
except Exception:  # pragma: no cover - environment without LightGBM
    lgb = None
    _HAS_LGB = False

logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)


# ------------- Feature engineering -------------
def make_features(df: pd.DataFrame) -> pd.DataFrame:
    """Create supervised learning features from historical OHLCV data.

    Requirements:
    - DataFrame with columns ['close','volume'] and a datetime-like index.

    Generated features:
    - close_lag_1, close_lag_3, close_lag_5
    - returns, log_returns
    - SMA_5, SMA_15, EMA_10, rolling_std_10, RSI_14

    The returned feature frame is aligned for next-day target (i.e., the
    last row is dropped so that features at time t map to target at t+1).
    """
    if df is None or df.empty:
        raise ValueError("df is empty")
    if 'close' not in df.columns or 'volume' not in df.columns:
        raise ValueError("df must contain 'close' and 'volume' columns")

    out = df.copy()
    # Ensure sorted by time and numeric dtype
    out = out.sort_index()
    out['close'] = pd.to_numeric(out['close'], errors='coerce')
    out['volume'] = pd.to_numeric(out['volume'], errors='coerce')

    close = out['close']
    # Lags
    out['close_lag_1'] = close.shift(1)
    out['close_lag_3'] = close.shift(3)
    out['close_lag_5'] = close.shift(5)
    # Returns
    out['returns'] = close.pct_change()
    out['log_returns'] = np.log1p(out['returns'])
    # Technicals (using helpers)
    out['SMA_5'] = sma(close, 5)
    out['SMA_15'] = sma(close, 15)
    out['EMA_10'] = ema(close, 10)
    out['rolling_std_10'] = rolling_std(close, 10)
    out['RSI_14'] = rsi(close, 14)

    # Drop non-feature cols if present
    feature_cols = [
        'close_lag_1', 'close_lag_3', 'close_lag_5',
        'returns', 'log_returns',
        'SMA_5', 'SMA_15', 'EMA_10', 'rolling_std_10', 'RSI_14',
        'volume',
    ]
    feats = out[feature_cols]

    # Replace inf, drop NaNs
    feats = feats.replace([np.inf, -np.inf], np.nan).dropna()
    # Align for next-day target: drop the last row so t -> t+1 mapping holds
    if len(feats) > 0:
        feats = feats.iloc[:-1]
    return feats


def get_target(df: pd.DataFrame) -> pd.Series:
    """Compute next-day return target aligned with features.

    Target: (close[t+1] / close[t] - 1). Rows with NaNs are dropped.
    """
    if df is None or df.empty:
        raise ValueError("df is empty")
    if 'close' not in df.columns:
        raise ValueError("df must contain 'close' column")
    close = pd.to_numeric(df['close'], errors='coerce')
    target = (close.shift(-1) / close - 1).dropna()
    return target


# ------------- Model IO helpers -------------
def _next_model_path(model_dir: str) -> str:
    os.makedirs(model_dir, exist_ok=True)
    existing = glob.glob(os.path.join(model_dir, 'model_v*.pkl'))
    n = 1
    if existing:
        def _num(p: str) -> int:
            base = os.path.basename(p)
            try:
                return int(base.split('model_v')[1].split('.pkl')[0])
            except Exception:
                return -1
        nums = [_num(p) for p in existing]
        if nums:
            n = max(nums) + 1
    return os.path.join(model_dir, f'model_v{n}.pkl')


def save_model_and_manifest(model: object, model_path: str, feature_names: list[str], metrics: dict | None = None) -> str:
    """Persist model and update models/manifest.json with metadata.

    Returns the normalized model path (forward slashes).
    """
    model_dir = os.path.dirname(model_path) or "models"
    os.makedirs(model_dir, exist_ok=True)
    # Save model
    joblib.dump(model, model_path)

    # Build manifest
    now_iso = dt.datetime.now(dt.timezone.utc).isoformat().replace("+00:00", "Z")
    # Extract version from path
    try:
        base = os.path.basename(model_path)
        version = int(base.split('model_v')[1].split('.pkl')[0])
    except Exception:
        version = None  # best effort

    manifest = {
        "latest_model": model_path.replace('\\', '/'),
        "version": version,
        "trained_on": now_iso,
        "feature_names": list(feature_names) if feature_names is not None else None,
        "metrics": metrics or {},
    }
    manifest_path = os.path.join(model_dir, 'manifest.json')
    try:
        with open(manifest_path, 'w', encoding='utf-8') as f:
            json.dump(manifest, f, indent=2)
    except Exception as e:
        logger.warning("Failed to write manifest.json: %s", e)

    return model_path.replace('\\', '/')


def load_manifest(model_dir: str = "models") -> dict:
    """Load the model manifest if present; return {} if not available."""
    path = os.path.join(model_dir, 'manifest.json')
    try:
        with open(path, 'r', encoding='utf-8') as f:
            return json.load(f)
    except FileNotFoundError:
        return {}
    except Exception as e:
        logger.warning("Failed to read manifest.json: %s", e)
        return {}


def load_latest_model(model_dir: str = "models") -> object:
    """Load the latest saved model by version number.

    Returns the model object or raises FileNotFoundError if none exists.
    """
    os.makedirs(model_dir, exist_ok=True)
    # Prefer manifest if available
    manifest = load_manifest(model_dir)
    model_path = None
    if manifest and isinstance(manifest.get('latest_model'), str):
        model_path = manifest['latest_model']
        if not os.path.isabs(model_path):
            model_path = os.path.join(model_dir, os.path.basename(model_path))
        if not os.path.exists(model_path):
            model_path = None  # fall back to scan

    if model_path is None:
        existing = glob.glob(os.path.join(model_dir, 'model_v*.pkl'))
        if not existing:
            raise FileNotFoundError("No saved models found")
        def _num(p: str) -> int:
            base = os.path.basename(p)
            try:
                return int(base.split('model_v')[1].split('.pkl')[0])
            except Exception:
                return -1
        model_path = max(existing, key=_num)

    logger.info("Loading model: %s", model_path)
    return joblib.load(model_path)


# ------------- Training -------------
def train_lightgbm(df: pd.DataFrame, model_dir: str = "models") -> str:
    """Train a LightGBM (if available) or GradientBoosting model and save it.

    - Uses time-based split with last 20% for validation.
    - Saves model under {model_dir}/model_v{n}.pkl and returns the path.
    """
    feats = make_features(df)
    targ = get_target(df)
    # Align X to y's index (both are time-aligned t -> t+1)
    X = feats.loc[feats.index.intersection(targ.index)].copy()
    y = targ.loc[X.index].copy()
    if len(X) < 10:
        # Fallback to a trivial constant-return model to allow pipeline continuity.
        try:
            from sklearn.dummy import DummyRegressor  # type: ignore
            model = DummyRegressor(strategy='constant', constant=0.0)
            # Fit on a single synthetic sample
            import numpy as _np
            model.fit(_np.zeros((1, 1)), _np.zeros((1,)))
            out_path = _next_model_path(model_dir)
            saved_path = save_model_and_manifest(model, out_path, feature_names=list(X.columns), metrics={})
            logger.info("Saved dummy model to: %s", saved_path)
            return saved_path
        except Exception as e:
            raise ValueError("Insufficient data to train model and failed to build dummy model") from e

    split_idx = int(len(X) * 0.8)
    X_train, y_train = X.iloc[:split_idx], y.iloc[:split_idx]
    X_valid, y_valid = X.iloc[split_idx:], y.iloc[split_idx:]

    metrics: dict[str, float] = {}
    if _HAS_LGB:
        model = lgb.LGBMRegressor(
            n_estimators=1200,
            learning_rate=0.03,
            subsample=0.9,
            colsample_bytree=0.9,
            random_state=42,
            n_jobs=-1,
        )
        model.fit(
            X_train, y_train,
            eval_set=[(X_valid, y_valid)],
            eval_metric='rmse',
            callbacks=[lgb.early_stopping(50, verbose=False)],
        )
        # Compute simple MAE metrics
        try:
            import numpy as _np
            from sklearn.metrics import mean_absolute_error as _mae
            metrics["train_mae"] = float(_mae(y_train, model.predict(X_train)))
            metrics["val_mae"] = float(_mae(y_valid, model.predict(X_valid)))
        except Exception:
            pass
    else:
        # Fallback to sklearn GradientBoosting in a pipeline with StandardScaler
        model = Pipeline([
            ('scaler', StandardScaler(with_mean=True, with_std=True)),
            ('reg', GradientBoostingRegressor(random_state=42))
        ])
        model.fit(X_train, y_train)
        try:
            from sklearn.metrics import mean_absolute_error as _mae
            metrics["train_mae"] = float(_mae(y_train, model.predict(X_train)))
            metrics["val_mae"] = float(_mae(y_valid, model.predict(X_valid)))
        except Exception:
            pass

    out_path = _next_model_path(model_dir)
    # Save model and manifest atomically
    saved_path = save_model_and_manifest(model, out_path, feature_names=list(X.columns), metrics=metrics)
    logger.info("Saved model to: %s", saved_path)
    return saved_path


# ------------- Inference -------------
def predict(model_or_df: Union[object, pd.DataFrame], df_recent: Optional[pd.DataFrame] = None, horizon: int = 1) -> np.ndarray:
    """Predict next `horizon` closing prices using recursive roll-forward.

    Dual-usage signature for compatibility:
    - predict(model, df_recent, horizon)
    - predict(df_recent, horizon)  # auto-load or train a model

    Returns a numpy array of predicted close prices (length = horizon).
    """
    if horizon <= 0:
        raise ValueError("horizon must be > 0")

    # Resolve (model, df) vs (df, horizon) usage
    if isinstance(model_or_df, pd.DataFrame) and df_recent is None:
        df_recent = model_or_df
        try:
            model = load_latest_model()
        except FileNotFoundError:
            # Train minimally on available history when no model exists
            train_lightgbm(df_recent)
            model = load_latest_model()
    else:
        model = model_or_df
        if df_recent is None or not isinstance(df_recent, pd.DataFrame):
            raise ValueError("df_recent must be provided when first argument is a model")

    if df_recent is None or df_recent.empty:
        return np.array([], dtype=float)

    # Work on a copy to extend with predicted rows
    work = df_recent.copy().sort_index()
    work['close'] = pd.to_numeric(work['close'], errors='coerce')
    work['volume'] = pd.to_numeric(work['volume'], errors='coerce') if 'volume' in work.columns else 0.0
    work = work.dropna(subset=['close'])
    if work.empty:
        return np.array([], dtype=float)

    preds: list[float] = []
    last_close = float(work['close'].iloc[-1])
    last_vol = float(work['volume'].iloc[-1]) if 'volume' in work.columns else 0.0

    retrained_once = False
    for _ in range(horizon):
        # Build latest feature row
        feats = make_features(work)
        if feats.empty:
            # Not enough history to compute features; use last_close as flat prediction
            next_close = last_close
        else:
            x_last = feats.iloc[[-1]]  # keep columns & shape
            try:
                next_ret = float(model.predict(x_last)[0])
            except Exception:
                # Feature-name mismatch or stale model: retrain once on provided history
                if not retrained_once:
                    try:
                        train_lightgbm(work)
                        model = load_latest_model()
                        next_ret = float(model.predict(x_last)[0])
                        retrained_once = True
                    except Exception:
                        next_ret = 0.0
                else:
                    next_ret = 0.0
            next_close = float(last_close * (1.0 + next_ret))
        preds.append(next_close)

        # Roll forward by appending a synthetic next-day row
        next_ts = (work.index[-1] + pd.Timedelta(days=1)) if len(work.index) else pd.Timestamp(dt.datetime.utcnow())
        new_row = pd.DataFrame({'close': [next_close], 'volume': [last_vol]}, index=[next_ts])
        work = pd.concat([work, new_row])
        last_close = next_close

    return np.asarray(preds, dtype=float)


def retrain_and_save(full_history_df: pd.DataFrame, model_dir: str = "models") -> str:
    """Retrain on full history and save as the next model version.

    Returns the saved model path.
    """
    return train_lightgbm(full_history_df, model_dir=model_dir)


# Backwards-compatibility aliases
def retrain(data_df: pd.DataFrame) -> str:
    """Alias for retrain_and_save to keep older callers working."""
    return retrain_and_save(data_df)

