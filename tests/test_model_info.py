import os
import json
import pandas as pd
import numpy as np
import datetime as dt

from realtime_stock_app.models.model_service import retrain_and_save, load_manifest
import realtime_stock_app.main as main_mod
from fastapi.testclient import TestClient


def make_df(n=120):
    idx = pd.date_range('2024-01-01', periods=n, freq='D', tz='UTC')
    base = np.linspace(100, 120, n)
    df = pd.DataFrame({
        'open': base * 0.99,
        'high': base * 1.01,
        'low': base * 0.98,
        'close': base,
        'volume': 1_000_000,
    }, index=idx)
    return df


def test_manifest_created_and_load(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    df = make_df(200)
    path = retrain_and_save(df)
    assert path.startswith('models/model_v')
    # Manifest exists
    mpath = tmp_path / 'models' / 'manifest.json'
    assert mpath.exists()
    manifest = load_manifest('models')
    assert isinstance(manifest, dict)
    assert 'latest_model' in manifest and manifest['latest_model'].endswith('.pkl')
    assert 'version' in manifest and isinstance(manifest['version'], int)
    assert 'trained_on' in manifest and isinstance(manifest['trained_on'], str)
    assert 'feature_names' in manifest and isinstance(manifest['feature_names'], list)


def test_model_info_endpoint_minimal(monkeypatch, tmp_path):
    # With no model loaded, model-info should report not loaded
    monkeypatch.chdir(tmp_path)
    app = main_mod.app
    app.state.model = None
    app.state.model_meta = None
    client = TestClient(app)
    r = client.get('/api/model-info')
    assert r.status_code == 200
    js = r.json()
    assert js['model_loaded'] is False
    assert js['model_path'] is None
