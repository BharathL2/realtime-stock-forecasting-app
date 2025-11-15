import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import CandlestickChart from "../components/CandlestickChart";
import ComparisonPanel from "../components/ComparisonPanel";
import PredictionPanel from "../components/PredictionPanel";
import { getHistorical } from "../api/api";

export default function StockDetailPage({ isAuthenticated, onRequestLogin }) {
  const { symbol: symbolParam } = useParams();
  const navigate = useNavigate();
  const symbol = (symbolParam || "").toUpperCase();
  const [history, setHistory] = useState({ candles: [], status: "loading", error: null, placeholder: false });

  useEffect(() => {
    let active = true;

    if (!symbol) {
      setHistory({ candles: [], status: "error", error: "Symbol missing", placeholder: false });
      return () => {
        active = false;
      };
    }

    async function loadHistory() {
      setHistory((prev) => ({ ...prev, status: "loading", error: null }));
      const response = await getHistorical(symbol, 180);
      if (!active) return;
      if (response?.candles?.length) {
        setHistory({
          candles: response.candles,
          status: "ready",
          error: null,
          placeholder: Boolean(response?.placeholder),
        });
      } else {
        setHistory({
          candles: [],
          status: "error",
          error: response?.error || "Unable to load historical data.",
          placeholder: true,
        });
      }
    }

    loadHistory();

    return () => {
      active = false;
    };
  }, [symbol]);

  const metrics = useMemo(() => {
    const candles = history.candles || [];
    if (!candles.length) {
      return null;
    }
    const closes = candles.map((candle) => Number(candle.c)).filter((value) => Number.isFinite(value));
    if (!closes.length) {
      return null;
    }

    const lastClose = closes[closes.length - 1];
    const high = Math.max(...closes);
    const low = Math.min(...closes);
    const dailyReturns = closes.slice(1).map((value, index) => {
      const prev = closes[index];
      return prev ? (value - prev) / prev : 0;
    });
    const variance =
      dailyReturns.length > 0
        ? dailyReturns.reduce((acc, ret) => acc + ret * ret, 0) / dailyReturns.length
        : 0;
    const volatility = Math.sqrt(Math.max(variance, 0)) * Math.sqrt(252) * 100;
    const riskLabel = volatility > 40 ? "High" : volatility > 20 ? "Medium" : "Low";
    const averageVolume = candles.reduce((acc, candle) => acc + (Number(candle.v) || 0), 0) / candles.length || 0;

    return {
      lastClose,
      high,
      low,
      volatility,
      riskLabel,
      averageVolume,
    };
  }, [history.candles]);

  const goBack = () => navigate(-1);

  if (!symbol) {
    return (
      <section className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 px-4 py-16 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-400">No symbol provided.</p>
        <button
          type="button"
          onClick={goBack}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          Go back
        </button>
      </section>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={goBack}
            className="mb-4 inline-flex items-center text-xs font-medium uppercase tracking-wide text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
          >
            ← Back
          </button>
          <h1 className="text-3xl font-semibold text-slate-900 dark:text-slate-100">{symbol}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Deep dive into {symbol}&rsquo;s historical performance and model forecasts.
          </p>
        </div>
        {isAuthenticated ? (
          <span className="inline-flex items-center rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700 dark:bg-green-900/40 dark:text-green-300">
            Synced
          </span>
        ) : (
          <button
            type="button"
            onClick={onRequestLogin}
            className="rounded-md border border-blue-600 px-3 py-2 text-xs font-medium text-blue-600 transition hover:bg-blue-600/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            Sign in to save
          </button>
        )}
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        {history.status === "loading" && (
          <div className="flex h-80 items-center justify-center text-sm text-slate-500">Loading history…</div>
        )}
        {history.status === "error" && (
          <div className="flex h-80 items-center justify-center text-sm text-red-600">
            {history.error || "Unable to load history."}
          </div>
        )}
        {history.status === "ready" && (
          <CandlestickChart
            symbol={symbol}
            lookback={180}
            predictionsByModel={{}}
            initialCandles={history.candles}
            initialUsingFallback={history.placeholder}
          />
        )}
      </section>

      {metrics && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard label="Last close" value={`$${metrics.lastClose.toFixed(2)}`} />
          <MetricCard label="52w high" value={`$${metrics.high.toFixed(2)}`} />
          <MetricCard label="52w low" value={`$${metrics.low.toFixed(2)}`} />
          <MetricCard label="Average volume" value={`${Math.round(metrics.averageVolume).toLocaleString()}`} />
          <MetricCard label="Annualized volatility" value={`${metrics.volatility.toFixed(2)}%`} />
          <MetricCard label="Risk" value={metrics.riskLabel} />
        </section>
      )}

      <section className="grid gap-6 lg:grid-cols-[2fr,1fr]">
        <div className="space-y-6">
          <ComparisonPanel symbol={symbol} />
        </div>
        <aside className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Quick prediction</h2>
            <PredictionPanel symbol={symbol} horizon={10} autoRun />
          </div>
          {!isAuthenticated && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-700 dark:border-blue-900/40 dark:bg-blue-900/30 dark:text-blue-200">
              Sign in to export these forecasts and enable model tuning for {symbol}.
            </div>
          )}
        </aside>
      </section>
    </div>
  );
}

function MetricCard({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
      <div className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">{value}</div>
    </div>
  );
}
