"""Minimal FastAPI app to verify environment and port bindings.
Run:
  set PYTHONPATH=.
  python serve_minimal.py
Then browse http://localhost:8000/health
"""
from fastapi import FastAPI
import uvicorn

app = FastAPI(title="minimal-health")

@app.get("/")
def root():
    return {"ok": True, "msg": "Minimal root"}

@app.get("/health")
def health():
    return {"status": "up"}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)