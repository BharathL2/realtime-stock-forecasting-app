import pandas as pd
import numpy as np
from realtime_stock_app.models.model_service import predict, retrain


def make_df(n=500):
    idx = pd.date_range('2024-01-01', periods=n, freq='D')
    close = pd.Series(np.linspace(100, 120, n) + np.random.randn(n), index=idx)
    df = pd.DataFrame({
        'open': (close * 0.99).values,
        'high': (close * 1.01).values,
        'low': (close * 0.98).values,
        'close': close.values,
        'volume': 1_000_000,
    }, index=idx)
    return df


def test_predict_returns_series():
    df = make_df(500)
    out = predict(df, horizon=3)
    assert len(out) == 3
    assert all(isinstance(float(x), float) for x in out)


def test_retrain_saves_model(tmp_path, monkeypatch):
    # Save under a temp models dir
    monkeypatch.chdir(tmp_path)
    df = make_df(500)
    p = retrain(df)
    assert p.startswith('models/model_v')
