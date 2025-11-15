import types
import asyncio
import builtins

import scripts.retrain_cli as cli


def test_retrain_cli_flow(monkeypatch, capsys):
    # Mock get_historical to avoid network
    async def fake_hist(symbol, start, end):
        import pandas as pd
        import numpy as np
        idx = pd.date_range('2024-01-01', periods=120, freq='D', tz='UTC')
        base = np.linspace(100, 110, len(idx))
        return pd.DataFrame({'close': base, 'volume': 1_000_000}, index=idx)

    # Mock retrain_and_save to be fast
    def fake_retrain(df):
        return 'models/model_v1.pkl'

    monkeypatch.setattr(cli, 'get_historical', fake_hist)
    monkeypatch.setattr(cli, 'retrain_and_save', fake_retrain)
    monkeypatch.setattr(cli, 'load_manifest', lambda *_: {'latest_model': 'models/model_v1.pkl', 'version': 1, 'trained_on': '2025-01-01T00:00:00Z', 'feature_names': ['close', 'volume'], 'metrics': {}})

    code = cli.main(['--symbol', 'AAPL', '--history-days', '90'])
    assert code == 0
    out = capsys.readouterr().out
    assert 'Saved model:' in out
    assert 'models/model_v1.pkl' in out
