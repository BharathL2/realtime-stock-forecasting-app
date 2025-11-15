import pandas as pd
import numpy as np
import datetime as dt
import asyncio
from fastapi.testclient import TestClient

import realtime_stock_app.main as main_mod

app = main_mod.app
client = TestClient(app)

# Helper: build a simple OHLCV dataframe

def make_df(days=400):
    idx = pd.date_range(dt.date.today() - dt.timedelta(days=days), periods=days, freq='D', tz='UTC')
    base = np.linspace(100, 120, days)
    df = pd.DataFrame({
        'open': base * 0.99,
        'high': base * 1.01,
        'low': base * 0.98,
        'close': base,
        'volume': 1_000_000,
        'datetime': idx,
    }, index=idx)
    return df

async def fake_get_historical(symbol: str, start: str, end: str):
    # ignore dates for test simplicity
    return make_df(200 if symbol == 'AAPL' else 150)


def test_historical_multi_symbol(monkeypatch):
    monkeypatch.setattr(main_mod, 'get_historical', fake_get_historical)
    r = client.get('/api/historical?symbols=AAPL,MSFT&range=1y')
    assert r.status_code == 200
    js = r.json()
    assert js['range'] == '1y'
    assert set(js['symbols']) == {'AAPL','MSFT'}
    assert 'AAPL' in js['data'] and 'MSFT' in js['data']
    assert len(js['data']['AAPL']) > 0
    pt = js['data']['AAPL'][0]
    assert 't' in pt and 'close' in pt


def test_forecast_endpoint(monkeypatch):
    monkeypatch.setattr(main_mod, 'get_historical', fake_get_historical)
    r = client.get('/api/forecast/AAPL?years=5&interval=monthly')
    assert r.status_code == 200
    js = r.json()
    assert js['symbol'] == 'AAPL'
    assert js['years'] == 5
    assert js['interval'] == 'monthly'
    # Expect 5 years * 12 months points
    assert len(js['forecast']) == 5 * 12
    sample = js['forecast'][0]
    assert 'date' in sample and 'price' in sample
