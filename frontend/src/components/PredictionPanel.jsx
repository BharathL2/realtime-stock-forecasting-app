import React, { useCallback, useEffect, useMemo, useState } from "react";
import { postPredict } from "../api/api";

const STATUS = {
  idle: "idle",
  loading: "loading",
  success: "success",
  error: "error",
};

export default function PredictionPanel({ symbol, horizon = 10, autoRun = false }) {
  const [status, setStatus] = useState(autoRun ? STATUS.loading : STATUS.idle);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const normalizedHorizon = useMemo(() => {
    const parsed = parseInt(horizon, 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return 1;
    }
    return parsed;
  }, [horizon]);

  const runPrediction = useCallback(async () => {
    if (!symbol) {
      setError("Symbol is required");
      setStatus(STATUS.error);
      return;
    }

    setStatus(STATUS.loading);
    setError(null);

    const response = await postPredict(symbol, normalizedHorizon);

    if (response.error) {
      setResult(null);
      setError(response.error);
      setStatus(STATUS.error);
      return;
    }

    const predictions = Array.isArray(response?.predictions)
      ? response.predictions
      : [];

    if (!predictions.length) {
      setResult(null);
      setError("No predictions available yet");
      setStatus(STATUS.error);
      return;
    }

    setResult(response);
    setStatus(STATUS.success);
    console.log("Prediction result", response);
  }, [normalizedHorizon, symbol]);

  useEffect(() => {
    if (autoRun && symbol) {
      runPrediction();
    }
  }, [autoRun, runPrediction, symbol]);

  const currentPrice =
    result?.current_price ?? result?.currentPrice ?? result?.latestClose;
  const predictedPrice = Array.isArray(result?.predictions)
    ? result.predictions[0]
    : undefined;
  const confidence = result?.confidence ?? result?.probability ?? "—";

  return (
    <div className="space-y-3 text-sm">
      <div>
        <div className="text-xs uppercase tracking-wide text-muted">Symbol</div>
        <div className="text-base font-semibold">{symbol}</div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
          <div className="text-xs text-muted uppercase">Current</div>
          <div className="text-lg font-semibold">
            {currentPrice !== undefined && currentPrice !== null
              ? Number(currentPrice).toFixed(2)
              : "—"}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
          <div className="text-xs text-muted uppercase">Predicted</div>
          <div className="text-lg font-semibold text-primary">
            {predictedPrice !== undefined && predictedPrice !== null
              ? Number(predictedPrice).toFixed(2)
              : status === STATUS.loading
              ? "…"
              : "—"}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-xs uppercase tracking-wide text-muted">Confidence</span>
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
          {typeof confidence === "number" ? `${(confidence * 100).toFixed(1)}%` : confidence}
        </span>
      </div>

      {status === STATUS.loading && (
        <div className="rounded-md border border-primary/30 bg-primary/10 p-2 text-xs text-primary">
          Fetching prediction…
        </div>
      )}

      {status === STATUS.error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-2 text-xs text-red-700">
          {error || "Backend unavailable"}
        </div>
      )}

      {status === STATUS.success && predictedPrice !== undefined && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 p-2 text-xs text-emerald-700">
          Next forecast: {Number(predictedPrice).toFixed(2)}
        </div>
      )}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={runPrediction}
          className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          disabled={status === STATUS.loading}
        >
          {status === STATUS.loading ? "Predicting…" : "Predict"}
        </button>
      </div>
    </div>
  );
}
