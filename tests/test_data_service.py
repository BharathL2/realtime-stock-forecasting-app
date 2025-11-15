import asyncio
import pandas as pd
import numpy as np
import datetime as dt
import types

import realtime_stock_app.services.data_service as ds
import httpx


class DummyYF:
    def __init__(self, symbol):
        self.symbol = symbol

    def history(self, period, interval):
        idx = pd.date_range('2024-01-01', periods=2, freq='T')
        return pd.DataFrame({'Close': [100.0, 101.0], 'Volume': [1000, 1200]}, index=idx)


def test_get_historical_schema_and_cache(monkeypatch):
    async def fake_fetch(symbol, start, end):
        idx = pd.date_range(start='2024-01-01', periods=10, freq='D', tz='UTC')
        return pd.DataFrame({
            'Open': np.linspace(100, 101, 10),
            'High': np.linspace(101, 102, 10),
            'Low': np.linspace(99, 100, 10),
            'Close': np.linspace(100, 110, 10),
            'Volume': 1000,
        }, index=idx)

    monkeypatch.setattr(ds, '_fetch_yf_historical', fake_fetch)

    df1 = asyncio.run(ds.get_historical('AAPL', '2024-01-01', '2024-01-31'))
    df2 = asyncio.run(ds.get_historical('AAPL', '2024-01-01', '2024-01-31'))
    assert all(c in df1.columns for c in ['datetime','open','high','low','close','volume'])
    # Ensure UTC index
    assert str(df1.index.tz) == 'UTC'
    # Cache equality
    assert df1.equals(df2)


def test_subscribe_realtime_one_tick(monkeypatch):
    # Replace yfinance.Ticker with dummy
    import yfinance as yfin
    monkeypatch.setattr(yfin, 'Ticker', lambda sym: DummyYF(sym))

    got = {}

    def cb(msg):
        got.update(msg)
        raise SystemExit  # stop after first tick via exception

    async def run_once():
        try:
            await ds.subscribe_realtime('AAPL', cb, poll_interval=0.1)
        except SystemExit:
            pass

    asyncio.run(run_once())
    assert got.get('symbol') == 'AAPL'
    assert 'price' in got


def test_get_historical_fallback_httpx(monkeypatch):
    """If yfinance fails, ensure httpx/TwelveData fallback path returns expected schema."""
    async def yf_fail(symbol, start, end):
        raise RuntimeError("yfinance failed")

    class DummyResp:
        def __init__(self, data):
            self._data = data
        def raise_for_status(self):
            return None
        def json(self):
            return self._data

    class DummyClient:
        def __init__(self, *a, **k):
            pass
        async def __aenter__(self):
            return self
        async def __aexit__(self, exc_type, exc, tb):
            return False
        async def get(self, url, params=None):
            # minimal time_series payload
            values = [
                {"datetime": "2024-01-01", "open": "100", "high": "101", "low": "99", "close": "100.5", "volume": "1000"},
                {"datetime": "2024-01-02", "open": "101", "high": "102", "low": "100", "close": "101.5", "volume": "1100"},
            ]
            return DummyResp({"values": values})

    monkeypatch.setattr(ds, '_fetch_yf_historical', yf_fail)
    monkeypatch.setattr(ds.httpx, 'AsyncClient', DummyClient)

    df = asyncio.run(ds.get_historical('AAPL', '2024-01-01', '2024-01-31'))
    assert all(c in df.columns for c in ['datetime','open','high','low','close','volume'])
