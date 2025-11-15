from __future__ import annotations

import os
import asyncio
import datetime as dt
from typing import Callable, Dict, Optional
import logging
import httpx

import pandas as pd
import yfinance as yf


# Simple in-memory TTL cache for historical queries
# Key: (symbol, start, end) -> (timestamp_cached, DataFrame)
_TTL_SECONDS = 60 * 60  # 1 hour
_MAX_BACKOFF = 30.0  # seconds

logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)
_hist_cache: Dict[tuple, tuple[float, pd.DataFrame]] = {}


async def _fetch_yf_historical(symbol: str, start: str, end: str) -> pd.DataFrame:
    """
    Fetch historical data using yfinance in a background thread.
    Returns a DataFrame with datetime index and at least a 'Close' column.
    """
    def sync_fetch() -> pd.DataFrame:
        return yf.download(symbol, start=start, end=end, progress=False)

    df = await asyncio.to_thread(sync_fetch)
    if isinstance(df, pd.DataFrame) and not df.empty:
        # Ensure consistent columns casing
        if 'close' in df.columns and 'Close' not in df.columns:
            df.rename(columns={'close': 'Close'}, inplace=True)
        return df
    raise RuntimeError("yfinance returned empty DataFrame")


async def _fetch_twelvedata_historical(symbol: str, start: str, end: str) -> pd.DataFrame:
    """
    Fetch historical data using TwelveData API.
    Requires TWELVEDATA_API_KEY in environment. Returns a DataFrame similar to yfinance output.
    """
    api_key = os.getenv("TWELVEDATA_API_KEY")
    if not api_key:
        raise RuntimeError("TWELVEDATA_API_KEY not set for TwelveData fallback")

    base_url = "https://api.twelvedata.com/time_series"
    params = {
        "symbol": symbol,
        "interval": "1day",
        "start_date": start,
        "end_date": end,
        "apikey": api_key,
        "format": "JSON",
        "outputsize": 5000,
        "order": "asc",
    }
    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.get(base_url, params=params)
        resp.raise_for_status()
        data = resp.json()
        if "values" not in data:
            raise RuntimeError("TwelveData response missing 'values'")
        values = data["values"]
        df = pd.DataFrame(values)
        if df.empty:
            raise RuntimeError("TwelveData returned empty DataFrame")
        df["datetime"] = pd.to_datetime(df["datetime"], utc=True)
        df.set_index("datetime", inplace=True)
        for c in ["open", "high", "low", "close", "volume"]:
            if c in df.columns:
                df[c] = pd.to_numeric(df[c], errors="coerce")
        df.sort_index(inplace=True)
        # unify schema to lowercase names; downstream will standardize
        return df


def _get_cache_key(symbol: str, start: str, end: str) -> tuple:
    return (symbol.upper(), start, end)


def _evict_expired() -> None:
    now = asyncio.get_event_loop().time() if asyncio.get_event_loop().is_running() else None
    now = now if now is not None else 0.0
    expired = []
    for k, (ts, _df) in _hist_cache.items():
        if now - ts > _TTL_SECONDS:
            expired.append(k)
    for k in expired:
        _hist_cache.pop(k, None)


async def get_historical(symbol: str, start: str, end: str) -> pd.DataFrame:
    """Get historical OHLCV data.

    - First checks an in-memory TTL cache (1 hour).
    - Tries yfinance; if empty or error, falls back to TwelveData (if API key is configured).
        - Returns a pandas DataFrame indexed by UTC datetime with columns
            ['datetime','open','high','low','close','volume'] (lowercase).
    """
    _evict_expired()
    key = _get_cache_key(symbol, start, end)
    cache_hit = _hist_cache.get(key)
    now = asyncio.get_running_loop().time()
    if cache_hit:
        ts, df = cache_hit
        if now - ts <= _TTL_SECONDS:
            return df.copy()

    # Try yfinance first
    try:
        df = await _fetch_yf_historical(symbol, start, end)
        # Standardize columns from yfinance
        if not df.empty:
            df.index = pd.to_datetime(df.index, utc=True)
            out = pd.DataFrame(index=df.index)
            # Robust case-insensitive lookup supporting MultiIndex columns
            def _lower_key(col):
                base = col[0] if isinstance(col, tuple) else col
                return str(base).lower()

            cols_map = { _lower_key(c): c for c in df.columns }

            def _get_col(*names):
                for n in names:
                    if n in cols_map:
                        return cols_map[n]
                    # direct string match when no map entry
                    title = n.title()
                    if title in df.columns:
                        return title
                return None

            c_open = _get_col("open")
            c_high = _get_col("high")
            c_low = _get_col("low")
            c_close = _get_col("close", "adj close")
            c_volume = _get_col("volume")

            if c_open is not None:
                out["open"] = pd.to_numeric(df[c_open], errors="coerce")
            if c_high is not None:
                out["high"] = pd.to_numeric(df[c_high], errors="coerce")
            if c_low is not None:
                out["low"] = pd.to_numeric(df[c_low], errors="coerce")
            if c_close is not None:
                out["close"] = pd.to_numeric(df[c_close], errors="coerce")
            if c_volume is not None:
                out["volume"] = pd.to_numeric(df[c_volume], errors="coerce")
            else:
                out["volume"] = 0.0

            out["datetime"] = out.index
            # Keep only available standard columns
            keep_cols = [c for c in ["open","high","low","close","volume","datetime"] if c in out.columns]
            df = out[keep_cols]
    except Exception as e:
        logger.warning("yfinance historical failed, falling back to TwelveData: %s", e)
        df = await _fetch_twelvedata_historical(symbol, start, end)
        # Standardize columns from TwelveData
        df = df[[c for c in ["open","high","low","close","volume"] if c in df.columns]].copy()
        df["datetime"] = df.index

    # Cache result
    _hist_cache[key] = (now, df.copy())
    return df


async def subscribe_realtime(symbol: str, callback: Callable[[Dict], None], poll_interval: float = 1.5) -> None:
    """Subscribe to realtime price updates using a simple polling loop.

    This function polls approximately every 1-2 seconds and invokes `callback`
    with a dict: { 'symbol', 'timestamp', 'price', 'volume' }.

    It attempts yfinance first by fetching the last 1m bar; if unavailable, it
    tries TwelveData's quote endpoint (requires TWELVEDATA_API_KEY).
    """
    symbol = symbol.upper()
    api_key = os.getenv("TWELVEDATA_API_KEY")
    td_quote_url = f"https://api.twelvedata.com/quote?symbol={symbol}&apikey={api_key}" if api_key else None

    backoff = poll_interval
    async with httpx.AsyncClient(timeout=10.0) as client:
        while True:
            price: Optional[float] = None
            volume: Optional[float] = None
            ts = dt.datetime.utcnow().replace(tzinfo=dt.timezone.utc)

            # Try yfinance last 1m
            try:
                def sync_last():
                    h = yf.Ticker(symbol).history(period="1d", interval="1m")
                    return h.tail(1)

                last_df = await asyncio.to_thread(sync_last)
                if not last_df.empty and "Close" in last_df.columns:
                    price = float(last_df["Close"].iloc[-1])
                    if "Volume" in last_df.columns:
                        volume = float(last_df["Volume"].iloc[-1])
            except Exception:
                price = None

            # Fallback to TwelveData quote
            if price is None and td_quote_url:
                try:
                    r = await client.get(td_quote_url)
                    r.raise_for_status()
                    data = r.json()
                    if isinstance(data, dict) and data.get("price"):
                        price = float(data["price"])
                        v = data.get("volume")
                        if v is not None:
                            try:
                                volume = float(v)
                            except Exception:
                                volume = None
                except Exception as e:
                    logger.warning("TwelveData quote error: %s", e)
                    price = None

            if price is not None:
                payload = {
                    "symbol": symbol,
                    "timestamp": ts.isoformat().replace("+00:00", "Z"),
                    "price": price,
                    "volume": volume if volume is not None else 0.0,
                }
                try:
                    callback(payload)
                except Exception as e:
                    logger.error("Realtime callback error: %s", e)
                backoff = poll_interval  # reset backoff on success

            # Exponential backoff on failures
            try:
                await asyncio.sleep(backoff)
                backoff = min(_MAX_BACKOFF, backoff * 2.0) if price is None else poll_interval
            except asyncio.CancelledError:
                logger.info("subscribe_realtime(%s) cancelled", symbol)
                raise
