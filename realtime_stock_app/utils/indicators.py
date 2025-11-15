"""Technical indicators helpers used by the model service.

All functions accept and return pandas Series where appropriate. Missing values
are handled conservatively: we allow NaNs during intermediate calculations and
expect the caller to dropna() as needed before ML.
"""
from __future__ import annotations

import numpy as np
import pandas as pd


def sma(series: pd.Series, window: int) -> pd.Series:
    """Simple moving average over a rolling window."""
    return series.rolling(window=window, min_periods=window).mean()


def ema(series: pd.Series, span: int) -> pd.Series:
    """Exponential moving average using pandas ewm."""
    return series.ewm(span=span, adjust=False).mean()


def rolling_std(series: pd.Series, window: int) -> pd.Series:
    """Rolling standard deviation of percentage returns."""
    return series.pct_change().rolling(window=window, min_periods=window).std()


def rsi(series: pd.Series, window: int = 14) -> pd.Series:
    """Relative Strength Index (RSI).

    Uses a simple moving average of gains/losses. Values are between 0 and 100.
    """
    delta = series.diff()
    up = delta.clip(lower=0.0)
    down = -delta.clip(upper=0.0)
    roll_up = up.rolling(window=window, min_periods=window).mean()
    roll_down = down.rolling(window=window, min_periods=window).mean()
    rs = roll_up / roll_down.replace(0, np.nan)
    return 100.0 - (100.0 / (1.0 + rs))
