# realtime-stock-forecasting-app

Fast, pluggable realtime stock price forecasting with a Python FastAPI backend and a lightweight React frontend.

## Overview

realtime-stock-forecasting-app provides a simple, extensible foundation for streaming live quotes, fetching historical data, and producing quick forecasts using scikit-learn. It is designed to be easy to run locally with Docker or directly with Python, and to be extended with your own data sources and models.

## Features

- Realtime stream over WebSocket: price ticks and on-the-fly predictions
- Historical data via yfinance with TwelveData fallback
- Scikit-learn baseline model with handy technical features (SMA, EMA, returns, rolling std, RSI)
- REST prediction endpoint for ad-hoc forecasts
- React frontend with a live dual-line chart (price vs prediction)
- Dockerized backend and frontend with a one-command compose setup
- Basic tests and CI pipeline

## Architecture

Text diagram of the core components:

```
[Frontend (React + Chart.js)]
      |           \
      | REST       \ WebSocket
      v              v
[FastAPI backend] <- subscribe_realtime (async)
      |
      | get_historical (cached)
      v
[yfinance] --(fallback)--> [TwelveData API]

[Model service (scikit-learn)]
  | predict() | retrain() -> models/model_v{n}.pkl
```

## Tech Stack

- Backend: Python, FastAPI, Uvicorn, pandas, numpy, scikit-learn, yfinance, aiohttp
- Frontend: React, Vite, Chart.js, TailwindCSS
- Containerization: Docker, docker-compose
- CI: GitHub Actions, pytest

## Realtime Data Flow

1. Frontend opens a WebSocket to `/ws/live/{symbol}`.
2. Backend polls for latest quote (yfinance first, TwelveData if needed) every ~1s.
3. For each tick, backend computes a short-horizon prediction and streams `{timestamp, price, prediction}`.
4. Frontend appends points to a live Chart.js line chart (last 200 samples).

## API Endpoints

- POST `/api/predict`
  - Request JSON: `{ "symbol": "AAPL", "horizon": 10 }`
  - Response JSON: `{ "symbol": "AAPL", "horizon": 10, "predictions": [float, ...] }`

- WebSocket `/ws/live/{symbol}`
  - Outbound messages: `{ "timestamp": "2025-01-01T12:00:00Z", "price": 123.45, "prediction": 123.67 }`

- GET `/api/historical?symbols=AAPL,MSFT&range=5y`
  - Multi-symbol normalized historical close data (range: `1y` or `5y`).
  - Response JSON: `{ "range": "5y", "symbols": ["AAPL","MSFT"], "data": { "AAPL": [{"t":"2025-01-01T00:00:00Z","close":123.4}, ...] } }`

- GET `/api/forecast/{symbol}?years=5&interval=monthly`
  - Naive geometric drift long-term projection (visualization only).
  - Response JSON: `{ "symbol": "AAPL", "years": 5, "interval": "monthly", "forecast": [{"date":"2026-02-01","price":130.12}, ...] }`

## Quickstart

### Local (Python)

1. Ensure Python 3.10+ is installed.
2. Install dependencies:
## Run locally (FastAPI + built-in frontend)

If older packages in `requirements.txt` fail on Python 3.13, use the lean backend set:

1) Optional: create a virtual environment

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\activate
```

2) Install backend dependencies

```powershell
pip install -r backend-requirements.txt
```

3) Start the backend (auto-frees port 8000)

```powershell
powershell -ExecutionPolicy Bypass -File .\run_backend.ps1
```

4) Open the frontend (served by FastAPI)

```
http://localhost:8000/frontend
```

- Use the “Load Historical” button to draw AAPL,MSFT lines
- Click “Add Forecast” for a dashed 5-year overlay
- Toggle dark mode in the header
- A simple live ticker (WebSocket) for the first symbol shows the latest price
3. Run the backend:
   - `uvicorn realtime_stock_app.main:app --reload --port 8000`
4. Frontend (dev):
  - `cd frontend && npm ci && npm run dev`
  - Open http://localhost:5173 (dev server) or use Docker for port 3000.

### Docker

1. Copy `.env.example` to `.env` and set `TWELVEDATA_API_KEY` (optional but recommended for fallback data).
2. Start everything:
   - `docker compose up --build`
3. Visit the frontend at http://localhost:3000 and backend at http://localhost:8000.

## Directory Structure

```
realtime_stock_app/
  main.py                # FastAPI app (REST + WebSocket)
  services/
    data_service.py      # Historical + realtime data fetch with TTL cache
  models/
    model_service.py     # Features, predict(), retrain(), model versioning
frontend/
  src/App.jsx            # Live chart + controls
                        # Added multi-symbol compare, range selector, 5Y forecast overlay
  ...                    # Vite + Tailwind build files
models/                  # Saved models (model_v{n}.pkl)
tests/                   # pytest tests for data/model services
Dockerfile.backend       # Backend container
Dockerfile.frontend      # Frontend container (nginx serving built app)
docker-compose.yml       # Orchestrates frontend (3000) + backend (8000)
.github/workflows/ci.yml # CI for tests + frontend build
```

## Data Sources

- yfinance (default) for historical and polled quotes
- TwelveData (fallback) for historical and realtime if yfinance fails

Set `TWELVEDATA_API_KEY` to enable TwelveData fallback. Without it, the app will still work primarily via yfinance. Optional: `DEBUG`, `POLL_INTERVAL`.

## Model Versioning

- Baseline models are saved under `models/model_v{n}.pkl` when calling `retrain()`.
- The next version number is computed automatically from existing files.
- You can implement your own strategy (e.g., date-based, Git SHA) by adjusting `model_service.py`.

## Contributing

Contributions are welcome. Please open an issue or pull request. For larger changes, start a discussion to align on design and scope.

## License

This project is licensed under the MIT License. See `LICENSE` for details.

## Acknowledgements

Derived from: kaushikjadhav01/Stock-Market-Prediction-Web-App-using-Machine-Learning-And-Sentiment-Analysis
