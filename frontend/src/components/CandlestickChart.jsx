import React, { useEffect, useMemo, useState } from "react";
import { Chart } from "react-chartjs-2";
import { getHistorical } from "../api/api";

export const MODEL_COLORS = [
  "#2563eb",
  "#16a34a",
  "#f97316",
  "#a855f7",
  "#dc2626",
  "#0f766e",
];

const assignedColorCache = new Map();

export function getModelColor(model, index = 0) {
  if (assignedColorCache.has(model)) {
    return assignedColorCache.get(model);
  }
  const color = MODEL_COLORS[index % MODEL_COLORS.length];
  assignedColorCache.set(model, color);
  return color;
}

function mapPredictionToDataset(model, series, index) {
  const color = getModelColor(model, index);
  return {
    type: "line",
    label: `${model} prediction`,
    data: series.map((point) => ({ x: point.t, y: point.value })),
    borderColor: color,
    backgroundColor: color,
    borderWidth: 2,
    tension: 0.25,
    pointRadius: 0,
    pointHitRadius: 6,
    yAxisID: "y",
  };
}

function buildCandleDataset(symbol, candles) {
  return {
    type: "candlestick",
    label: `${symbol} price`,
    data: candles.map((item) => ({
      x: item.t,
      o: item.o,
      h: item.h,
      l: item.l,
      c: item.c,
    })),
    barThickness: 6,
    color: {
      up: "#16a34a",
      down: "#dc2626",
      unchanged: "#1d4ed8",
    },
    borderColor: "#1d4ed8",
  };
}

export default function CandlestickChart({
  symbol,
  lookback = 120,
  predictionsByModel = {},
  initialCandles = null,
  initialUsingFallback = false,
}) {
  const [candles, setCandles] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [usingFallback, setUsingFallback] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadHistorical() {
      setStatus("loading");
      setError(null);
      setUsingFallback(false);

      const response = await getHistorical(symbol, lookback);
      if (cancelled) return;

      if (response?.candles?.length) {
        setCandles(response.candles);
        setStatus("ready");
        setUsingFallback(Boolean(response?.placeholder));
      } else {
        setStatus("error");
        setError(response?.error || "Historical data unavailable.");
      }
    }

    if (Array.isArray(initialCandles) && initialCandles.length) {
      setCandles(initialCandles);
      setStatus("ready");
      setUsingFallback(initialUsingFallback);
      return () => {
        cancelled = true;
      };
    }

    loadHistorical();

    return () => {
      cancelled = true;
    };
  }, [symbol, lookback, initialCandles, initialUsingFallback]);

  const datasets = useMemo(() => {
    const base = candles.length ? [buildCandleDataset(symbol, candles)] : [];
    const overlays = Object.entries(predictionsByModel).map(([model, series], index) =>
      mapPredictionToDataset(model, series, index)
    );
    return [...base, ...overlays];
  }, [candles, predictionsByModel, symbol]);

  const gridColor = useMemo(() => {
    if (typeof window === "undefined") return "rgba(148, 163, 184, 0.2)";
    const prefersDark =
      typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = document.documentElement.classList.contains("dark") || prefersDark;
    return isDark ? "rgba(148, 163, 184, 0.25)" : "rgba(148, 163, 184, 0.2)";
  }, []);

  const chartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "nearest", intersect: false },
      scales: {
        x: {
          type: "time",
          adapters: {
            date: {},
          },
          time: {
            unit: "day",
          },
          grid: {
            color: gridColor,
          },
        },
        y: {
          beginAtZero: false,
          grid: {
            color: gridColor,
          },
          ticks: {
            callback: (value) => `$${Number(value).toFixed(2)}`,
          },
        },
      },
      plugins: {
        legend: {
          position: "top",
          labels: { usePointStyle: true },
        },
        tooltip: {
          callbacks: {
            label: (context) => {
              if (context.raw?.o !== undefined) {
                const { o, h, l, c } = context.raw;
                return `O ${o.toFixed(2)}  H ${h.toFixed(2)}  L ${l.toFixed(2)}  C ${c.toFixed(2)}`;
              }
              if (context.parsed?.y !== undefined) {
                return `${context.dataset.label}: $${context.parsed.y.toFixed(2)}`;
              }
              return context.label || "";
            },
          },
        },
      },
    }),
    [gridColor]
  );

  if (status === "loading") {
    return (
      <div className="flex h-72 w-full items-center justify-center rounded-lg border border-dashed border-slate-300 text-sm text-slate-500">
        Loading price history…
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex h-72 w-full items-center justify-center rounded-lg border border-red-200 bg-red-50 text-sm text-red-700">
        {error || "Unable to load chart"}
      </div>
    );
  }

  if (!candles.length) {
    return (
      <div className="flex h-72 w-full items-center justify-center rounded-lg border border-slate-300 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-300">
        No historical candles available.
      </div>
    );
  }

  return (
    <div className="h-72 w-full space-y-2">
      <Chart
        type="candlestick"
        options={chartOptions}
        data={{ datasets }}
        aria-label={`Candlestick chart for ${symbol}`}
        role="img"
      />
      {usingFallback && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Displaying generated sample data until the backend provides OHLC candles.
        </p>
      )}
    </div>
  );
}
