"""ASGI app (FastAPI) for realtime-stock-forecasting-app.

Exposes REST and WebSocket endpoints for predictions and live streaming.
"""
from __future__ import annotations

import asyncio
import datetime as dt
from typing import List, Dict
import contextlib
import os

import pandas as pd
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Request, BackgroundTasks, status
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .services.data_service import get_historical, subscribe_realtime
from .models.model_service import predict as model_predict
from .models.model_service import load_latest_model, load_manifest, retrain_and_save
from .models.long_term import forecast_years


app = FastAPI(title="realtime-stock-forecasting-app")
templates = Jinja2Templates(directory="templates")
app.mount("/static", StaticFiles(directory="static"), name="static")

# CORS for local dev and typical localhost ports
origins = [
    "http://localhost",
    "http://127.0.0.1",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8080",
    "http://127.0.0.1:8080",
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup() -> None:
    """Attempt to load latest model and manifest at startup.

    Stores model object under app.state.model and manifest metadata under app.state.model_meta.
    If no model is found, leaves state fields as None.
    """
    app.state.model = None
    app.state.model_meta = None
    try:
        # Load manifest first for metadata
        meta = load_manifest("models")
        # Load model if available
        model = load_latest_model("models")
        app.state.model = model
        app.state.model_meta = meta or None
    except Exception:
        # No model available or failed to load; continue without model
        app.state.model = None
        app.state.model_meta = None


class PredictRequest(BaseModel):
    symbol: str
    horizon: int = 10


class PredictResponse(BaseModel):
    symbol: str
    horizon: int
    predictions: List[float]


class HistoricalPoint(BaseModel):
    t: str
    close: float


class HistoricalResponse(BaseModel):
    range: str
    symbols: List[str]
    data: Dict[str, List[HistoricalPoint]]


class HistoricalFullPoint(BaseModel):
    t: str
    open: float
    high: float
    low: float
    close: float
    volume: float


class HistoricalFullResponse(BaseModel):
    range: str
    symbols: List[str]
    data: Dict[str, List[HistoricalFullPoint]]


class ForecastPoint(BaseModel):
    date: str
    price: float


class ForecastResponse(BaseModel):
    symbol: str
    years: int
    interval: str
    forecast: List[ForecastPoint]


@app.get("/")
async def root() -> str:
    return (
        "<html><body><h1>realtime-stock-forecasting-app</h1>"
        "<p>FastAPI backend is running. Try POST /api/predict or connect to /ws/live/{symbol}</p>"
        "</body></html>"
    )

@app.get("/health")
async def health() -> dict:
    return {"status": "ok"}


@app.get("/frontend")
async def frontend(request: Request):
    """Serve a simple interactive frontend page that calls the backend APIs.

    Uses Chart.js via CDN to visualize historical closes and a 5-year forecast overlay.
    """
    return templates.TemplateResponse("frontend.html", {"request": request})


@app.post("/api/predict", response_model=PredictResponse)
async def api_predict(req: PredictRequest) -> PredictResponse:
    # Default: last 365 calendar days
    end = dt.date.today().isoformat()
    start = (dt.date.today() - dt.timedelta(days=365)).isoformat()
    df = await get_historical(req.symbol, start, end)
    # Prefer in-memory model if available
    mdl = getattr(app.state, 'model', None)
    try:
        if mdl is not None:
            preds = model_predict(mdl, df, req.horizon)
        else:
            preds = model_predict(df, req.horizon)
    except TypeError:
        # Backward safety
        preds = model_predict(df, req.horizon)
    return PredictResponse(symbol=req.symbol.upper(), horizon=req.horizon, predictions=[float(x) for x in preds])


@app.get("/api/historical", response_model=HistoricalResponse)
async def api_historical(symbols: str, range: str = "1y") -> HistoricalResponse:
    """Return normalized historical close data for one or more comma-separated symbols.

    range: one of '1y','5y'. Defaults to 1y.
    JSON shape: { range, symbols, data: { SYM: [ { t, close }, ... ] } }
    """
    range = range.lower()
    days = 365 if range == "1y" else 5 * 365 if range == "5y" else 365
    end = dt.date.today().isoformat()
    start = (dt.date.today() - dt.timedelta(days=days)).isoformat()
    sym_list = [s.strip().upper() for s in symbols.split(',') if s.strip()]

    async def fetch(sym: str):
        try:
            df = await get_historical(sym, start, end)
            if df.empty:
                return sym, []
            out = [
                HistoricalPoint(t=pd.Timestamp(idx).isoformat().replace("+00:00", "Z"), close=float(row.close))
                for idx, row in df.iterrows()
                if not pd.isna(row.close)
            ]
            return sym, out
        except Exception:
            return sym, []

    results = await asyncio.gather(*(fetch(s) for s in sym_list))
    data_map: Dict[str, List[HistoricalPoint]] = {sym: rows for sym, rows in results}
    return HistoricalResponse(range=range, symbols=sym_list, data=data_map)


@app.get("/api/historical_full", response_model=HistoricalFullResponse)
async def api_historical_full(symbols: str, range: str = "1y") -> HistoricalFullResponse:
    """Return normalized historical OHLCV data for one or more comma-separated symbols.

    JSON shape: { range, symbols, data: { SYM: [ { t, open, high, low, close, volume }, ... ] } }
    """
    range = range.lower()
    days = 365 if range == "1y" else 5 * 365 if range == "5y" else 365
    end = dt.date.today().isoformat()
    start = (dt.date.today() - dt.timedelta(days=days)).isoformat()
    sym_list = [s.strip().upper() for s in symbols.split(',') if s.strip()]

    async def fetch(sym: str):
        try:
            df = await get_historical(sym, start, end)
            if df.empty:
                return sym, []
            out = []
            for idx, row in df.iterrows():
                try:
                    out.append(HistoricalFullPoint(
                        t=pd.Timestamp(idx).isoformat().replace("+00:00", "Z"),
                        open=float(row.open) if row.open is not None else None,
                        high=float(row.high) if row.high is not None else None,
                        low=float(row.low) if row.low is not None else None,
                        close=float(row.close) if row.close is not None else None,
                        volume=float(row.volume) if row.volume is not None else 0.0,
                    ))
                except Exception:
                    # Skip malformed rows
                    pass
            return sym, out
        except Exception:
            return sym, []

    results = await asyncio.gather(*(fetch(s) for s in sym_list))
    data_map: Dict[str, List[HistoricalFullPoint]] = {sym: rows for sym, rows in results}
    return HistoricalFullResponse(range=range, symbols=sym_list, data=data_map)


@app.get("/api/model-info")
async def api_model_info() -> dict:
    """Return information about the currently loaded model and manifest contents."""
    mdl = getattr(app.state, 'model', None)
    meta = getattr(app.state, 'model_meta', None) or load_manifest("models") or {}
    loaded = mdl is not None
    model_path = meta.get('latest_model') if isinstance(meta, dict) else None
    version = meta.get('version') if isinstance(meta, dict) else None
    trained_on = meta.get('trained_on') if isinstance(meta, dict) else None
    feature_names = meta.get('feature_names') if isinstance(meta, dict) else None
    return {
        "model_loaded": bool(loaded),
        "model_path": model_path if loaded else None,
        "model_version": version if loaded else None,
        "trained_on": trained_on if loaded else None,
        "feature_names": feature_names if loaded else None,
    }


class RetrainRequest(BaseModel):
    symbol: str
    history_days: int = 1095


@app.post("/api/retrain", status_code=status.HTTP_202_ACCEPTED)
async def api_retrain(req: RetrainRequest, background_tasks: BackgroundTasks) -> dict:
    """Start a background retrain for the given symbol and recent history.

    Security note: In production, protect this endpoint (authz/rbac) to prevent misuse.
    """
    # Compute date range
    end_date = dt.date.today()
    start_date = end_date - dt.timedelta(days=max(1, int(req.history_days)))

    async def _do_retrain(symbol: str, start: str, end: str):
        try:
            df = await get_historical(symbol, start, end)
            if df is None or df.empty:
                return
            # Retrain and save
            _ = retrain_and_save(df)
            # Reload manifest and model into app state
            meta = load_manifest("models")
            try:
                model = load_latest_model("models")
            except Exception:
                model = None
            app.state.model = model
            app.state.model_meta = meta or None
        except Exception as e:
            # Log and preserve current model
            import logging as _logging
            _logging.getLogger(__name__).exception("Background retrain failed: %s", e)

    # Schedule background task
    background_tasks.add_task(_do_retrain, req.symbol.upper(), start_date.isoformat(), end_date.isoformat())

    # Return immediate 202 with current info
    info = await api_model_info()
    return {"status": "retrain started", "symbol": req.symbol.upper(), "current_model": info}


@app.get("/api/forecast/{symbol}", response_model=ForecastResponse)
async def api_forecast(symbol: str, years: int = 5, interval: str = "monthly") -> ForecastResponse:
    """Provide a simple long-term forecast path using historical drift approximation.

    interval: currently only 'monthly' supported.
    Returns monthly points for the specified number of years.
    """
    if years <= 0 or years > 10:
        years = 5
    days = years * 365
    end = dt.date.today().isoformat()
    start = (dt.date.today() - dt.timedelta(days=days)).isoformat()
    df = await get_historical(symbol, start, end)
    forecast_points = forecast_years(df, years=years, interval=interval)
    resp = [ForecastPoint(date=p['date'], price=float(p['price'])) for p in forecast_points]
    return ForecastResponse(symbol=symbol.upper(), years=years, interval=interval, forecast=resp)


@app.websocket("/ws/live/{symbol}")
async def ws_live(websocket: WebSocket, symbol: str) -> None:
    await websocket.accept()

    queue: asyncio.Queue = asyncio.Queue(maxsize=100)

    def on_tick(msg: dict) -> None:
        # push into queue from callback context
        try:
            loop = asyncio.get_running_loop()
            loop.call_soon_threadsafe(queue.put_nowait, msg)
        except RuntimeError:
            # In rare cases, no running loop; drop the tick
            pass

    poll_interval = float(os.getenv("POLL_INTERVAL", "1.5"))
    task = asyncio.create_task(subscribe_realtime(symbol, on_tick, poll_interval=poll_interval))

    try:
        while True:
            tick = await queue.get()
            timestamp = tick.get("timestamp")
            price = float(tick.get("price"))

            # Compute a short horizon prediction (3 steps) using recent history
            try:
                end = dt.date.today().isoformat()
                start = (dt.date.today() - dt.timedelta(days=60)).isoformat()
                hist = await get_historical(symbol, start, end)
                mdl = getattr(app.state, 'model', None)
                if not hist.empty:
                    if mdl is not None:
                        preds = model_predict(mdl, hist, 3)
                    else:
                        preds = model_predict(hist, 3)
                else:
                    preds = pd.Series([price])
            except Exception:
                preds = pd.Series([price])

            await websocket.send_json({
                "timestamp": timestamp,
                "price": price,
                "prediction": [float(x) for x in preds],
            })
    except WebSocketDisconnect:
        # Graceful disconnect
        pass
    finally:
        task.cancel()
        with contextlib.suppress(Exception):
            await task


# Expose ASGI application
# Run with: uvicorn realtime_stock_app.main:app --port 8000
