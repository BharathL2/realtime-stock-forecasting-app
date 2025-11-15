from __future__ import annotations

"""CLI to retrain the model on recent history and save a new version.

Usage:
  python -m scripts.retrain_cli --symbol AAPL --history-days 1095

This script fetches history via data_service.get_historical, retrains using
model_service.retrain_and_save, and prints the saved path and manifest.
"""
import argparse
import asyncio
import sys
from typing import Optional

from realtime_stock_app.services.data_service import get_historical
from realtime_stock_app.models.model_service import retrain_and_save, load_manifest


async def _run(symbol: str, history_days: int) -> int:
    end = __import__('datetime').date.today()
    start = end - __import__('datetime').timedelta(days=max(1, history_days))
    df = await get_historical(symbol, start.isoformat(), end.isoformat())
    if df is None or df.empty:
        print("No historical data available; aborting retrain.")
        return 2
    path = retrain_and_save(df)
    manifest = load_manifest("models")
    print("Saved model:", path)
    print("Manifest:")
    print(manifest)
    return 0


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Retrain and save a model from historical data")
    parser.add_argument("--symbol", required=True, help="Ticker symbol (e.g., AAPL)")
    parser.add_argument("--history-days", type=int, default=1095, help="Number of days of history")
    args = parser.parse_args(argv)
    return asyncio.run(_run(args.symbol.upper(), args.history_days))


if __name__ == "__main__":
    raise SystemExit(main())
