@echo off
set PYTHONPATH=%cd%
echo Starting FastAPI backend on http://localhost:8000 ...
python -m uvicorn realtime_stock_app.main:app --host 0.0.0.0 --port 8000 --reload