"""Long-term forecasting utilities.

Provides a simplistic geometric drift forecast based on historical average daily returns.
This is NOT a predictive financial model; it's a baseline projection for UI visualization.
"""
from __future__ import annotations

import math
import datetime as dt
from typing import List, Dict

import pandas as pd


def forecast_years(df: pd.DataFrame, years: int = 5, interval: str = "monthly") -> List[Dict[str, float]]:
    """Generate a naive long-term forecast path.

    - Uses geometric drift: price_t = price_0 * exp(mu * t)
    - mu estimated as mean of daily log returns.
    - interval: 'monthly' only for now.
    - Returns list of {date: ISO8601 YYYY-MM-01, price: float} points.

    If insufficient data (< 60 rows) or missing 'close', returns flat path.
    """
    if df is None or df.empty or 'close' not in df.columns:
        return _flat_path(df, years, interval)

    close = df['close'].dropna()
    if len(close) < 60:
        return _flat_path(df, years, interval)

    # Compute log returns
    log_returns = (close.astype(float).pct_change() + 1).apply(lambda x: math.log(x) if x > 0 else 0.0).dropna()
    if log_returns.empty:
        return _flat_path(df, years, interval)

    mu = log_returns.mean()  # average log return per day
    start_price = float(close.iloc[-1])

    points: List[Dict[str, float]] = []
    today = dt.date.today()
    total_months = years * 12
    days_per_month = 21  # approx trading days

    for m in range(1, total_months + 1):
        t_days = m * days_per_month
        price_t = start_price * math.exp(mu * t_days)
        # Date set to first day of month offset from today
        month_date = (today + dt.timedelta(days=30 * m)).replace(day=1)
        points.append({"date": month_date.isoformat(), "price": price_t})

    return points


def _flat_path(df: pd.DataFrame, years: int, interval: str) -> List[Dict[str, float]]:
    """Return a flat price path when we lack sufficient data."""
    start_price = 100.0
    if df is not None and not df.empty and 'close' in df.columns and not df['close'].dropna().empty:
        start_price = float(df['close'].dropna().iloc[-1])

    today = dt.date.today()
    total_months = years * 12
    points: List[Dict[str, float]] = []
    for m in range(1, total_months + 1):
        month_date = (today + dt.timedelta(days=30 * m)).replace(day=1)
        points.append({"date": month_date.isoformat(), "price": start_price})
    return points
