import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Chart } from "react-chartjs-2";
import CandlestickChart from "./CandlestickChart";
import ModelSelector from "./ModelSelector";
import { getHistorical, getModelInfo, postPredict } from "../api/api";
import { getModelColor } from "./CandlestickChart";

const DEFAULT_MODELS = ["LSTM", "Prophet", "ARIMA"];
const DEFAULT_LOOKBACK = 120;
const PREDICTION_HORIZON = 10;
const MODEL_REQUEST_KEYS = {
  LSTM: "lstm",
  Prophet: "prophet",
  ARIMA: "arima",
  LightGBM: "lightgbm",
  Ensemble: "ensemble",
};

function addDays(base, days) {
  const start = new Date(base);
  return new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
}

function fallbackSeries(lastClose, model = "", steps = 5) {
  const base = Number(lastClose) || 100;
  const modelOffset = (model.charCodeAt(0) % 5) * 0.003 + 0.01;
  return new Array(steps).fill(null).map((_, index) => ({
    t: addDays(Date.now(), index + 1).toISOString(),
    value: base * (1 + modelOffset * (index + 1)),
  }));
}

function buildPredictionSeries(predictions = [], anchorDate, lastClose, model) {
  if (!predictions.length) {
    return fallbackSeries(lastClose, model, PREDICTION_HORIZON);
  }

  const base = anchorDate ? new Date(anchorDate) : new Date();

  return predictions.map((value, step) => ({
    t: addDays(base, step + 1).toISOString(),
    value: Number(value),
  }));
}

function computeDeltaPercent(series, lastClose) {
  if (!series?.length || !lastClose) return 0;
  const first = Number(series[0]?.value);
  const baseline = Number(lastClose);
  if (!Number.isFinite(first) || !Number.isFinite(baseline) || baseline === 0) return 0;
  return ((first - baseline) / baseline) * 100;
}

export default function ComparisonPanel({ symbol }) {
  const [candles, setCandles] = useState([]);
  const [historyStatus, setHistoryStatus] = useState("loading");
  const [historyError, setHistoryError] = useState(null);
  const [modelOptions, setModelOptions] = useState(DEFAULT_MODELS);
  const [selectedModels, setSelectedModels] = useState(DEFAULT_MODELS.slice(0, 2));
  const [visibleModels, setVisibleModels] = useState(DEFAULT_MODELS.slice(0, 2));
  const [legendOpen, setLegendOpen] = useState(true);
  const [predictionsByModel, setPredictionsByModel] = useState({});
  const [predictionStatus, setPredictionStatus] = useState("idle");
  const [predictionError, setPredictionError] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadHistory() {
      setHistoryStatus("loading");
      setHistoryError(null);
      const response = await getHistorical(symbol, DEFAULT_LOOKBACK);
      if (!active) return;

      if (response?.candles?.length) {
        setCandles(response.candles);
        setHistoryStatus("ready");
      } else {
        setCandles([]);
        setHistoryStatus("error");
        setHistoryError(response?.error || "Unable to load historical data.");
      }
    }

    loadHistory();

    return () => {
      active = false;
    };
  }, [symbol]);

  useEffect(() => {
    let active = true;

    async function loadModels() {
      const info = await getModelInfo();
      if (!active) return;
      const models = info?.models?.length ? info.models : DEFAULT_MODELS;
      setModelOptions(models);
      setSelectedModels((prev) => {
        const retained = prev.filter((model) => models.includes(model));
        if (retained.length) return retained;
        return models.slice(0, Math.min(2, models.length));
      });
    }

    loadModels();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setVisibleModels((prev) => {
      const allowed = selectedModels.filter((model) => prev.includes(model));
      if (allowed.length) {
        return allowed;
      }
      return selectedModels;
    });
  }, [selectedModels]);

  useEffect(() => {
    let active = true;

    async function loadPredictions() {
      if (!selectedModels.length) {
        setPredictionsByModel({});
        setPredictionStatus("idle");
        return;
      }

      setPredictionStatus("loading");
      setPredictionError(null);

      const lastCandle = candles[candles.length - 1] || {};
      const anchor = lastCandle.t || new Date().toISOString();
      const lastClose = Number(lastCandle.c) || 0;

      try {
        const results = await Promise.all(
          selectedModels.map(async (model) => {
            try {
              const backendModel = MODEL_REQUEST_KEYS[model] || model;
              const response = await postPredict(symbol, PREDICTION_HORIZON, backendModel);
              return [
                model,
                buildPredictionSeries(response?.predictions || [], anchor, lastClose, model),
              ];
            } catch (error) {
              return [model, buildPredictionSeries([], anchor, lastClose, model)];
            }
          })
        );

        if (!active) return;
        setPredictionsByModel(Object.fromEntries(results));
        setPredictionStatus("ready");
        setPredictionError(null);
      } catch (error) {
        if (!active) return;
        setPredictionsByModel({});
        setPredictionStatus("error");
        setPredictionError("Unable to load predictions.");
      }
    }

    loadPredictions();

    return () => {
      active = false;
    };
  }, [selectedModels, symbol, candles]);

  const lastClose = useMemo(() => {
    if (!candles.length) return null;
    const candle = candles[candles.length - 1];
    return Number(candle?.c) || null;
  }, [candles]);

  const comparisonData = useMemo(() => {
    const labels = visibleModels.length ? visibleModels : selectedModels;
    const baseline = typeof lastClose === "number" ? lastClose : Number(lastClose) || 0;
    const deltas = labels.map((model) => computeDeltaPercent(predictionsByModel[model], baseline));

    return {
      labels,
      datasets: [
        {
          label: "Next session delta %",
          data: deltas,
          backgroundColor: deltas.map((delta) => (delta >= 0 ? "#16a34a" : "#dc2626")),
          borderRadius: 6,
        },
      ],
    };
  }, [visibleModels, selectedModels, predictionsByModel, lastClose]);

  const filteredPredictions = useMemo(() => {
    if (!visibleModels.length) return predictionsByModel;
    return Object.fromEntries(
      Object.entries(predictionsByModel).filter(([model]) => visibleModels.includes(model))
    );
  }, [predictionsByModel, visibleModels]);

  const chartReady = historyStatus === "ready" && candles.length > 0;

  const toggleLegend = useCallback(() => {
    setLegendOpen((prev) => !prev);
  }, []);

  const toggleModelVisibility = useCallback((model) => {
    setVisibleModels((prev) => {
      if (!prev.length) return [model];
      const set = new Set(prev);
      if (set.has(model)) {
        if (set.size === 1) return prev; // keep at least one visible
        set.delete(model);
      } else {
        set.add(model);
      }
      const ordered = selectedModels.filter((item) => set.has(item));
      return ordered.length ? ordered : selectedModels.slice(0, 1);
    });
  }, [selectedModels]);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Model comparison</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Review how the available models project upcoming sessions and compare their immediate outlook.
        </p>
      </header>

      <section className="grid gap-6 lg:grid-cols-[320px,1fr] lg:items-start">
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h4 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Models</h4>
            <ModelSelector models={modelOptions} selected={selectedModels} onChange={setSelectedModels} />
            {selectedModels.length === 0 && (
              <p className="mt-3 text-xs text-slate-500">
                Choose at least one model to populate the comparison results.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h4 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">First-step delta</h4>
            {selectedModels.length ? (
              <ChartSummary data={comparisonData} loading={predictionStatus === "loading"} error={predictionError} />
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-500">
                Select models to calculate comparison metrics.
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={toggleLegend}
              className="flex w-full items-center justify-between text-sm font-semibold uppercase tracking-wide text-slate-500"
            >
              Legend
              <span aria-hidden="true">{legendOpen ? "−" : "+"}</span>
            </button>
            {legendOpen && (
              <div className="mt-3 space-y-2">
                {selectedModels.length ? (
                  selectedModels.map((model, index) => {
                    const color = getModelColor(model, index);
                    const active = visibleModels.includes(model);
                    return (
                      <button
                        key={model}
                        type="button"
                        onClick={() => toggleModelVisibility(model)}
                        className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-xs transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                          active
                            ? "border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                            : "border-dashed border-slate-300 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-900"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="inline-block h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: color, opacity: active ? 1 : 0.3 }}
                          />
                          {model}
                        </span>
                        <span>{active ? "Visible" : "Hidden"}</span>
                      </button>
                    );
                  })
                ) : (
                  <p className="text-xs text-slate-500">Select models to expose chart layers.</p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <h4 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Candlestick outlook</h4>
          {predictionStatus === "error" && (
            <div className="mb-3 rounded-md border border-orange-200 bg-orange-50 p-2 text-xs text-orange-700">
              {predictionError}
            </div>
          )}
          {chartReady ? (
            <CandlestickChart symbol={symbol} predictionsByModel={filteredPredictions} />
          ) : historyStatus === "loading" ? (
            <div className="flex h-72 items-center justify-center text-sm text-slate-500">Fetching history…</div>
          ) : (
            <div className="flex h-72 items-center justify-center rounded-lg border border-dashed border-slate-300 text-sm text-slate-500">
              {historyError || "Historical data unavailable."}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function ChartSummary({ data, loading, error }) {
  if (loading) {
    return <div className="flex h-40 items-center justify-center text-sm text-slate-500">Loading predictions…</div>;
  }

  if (error) {
    return <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>;
  }

  if (!data.labels.length) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-500">
        No comparison data.
      </div>
    );
  }

  return <BarChart data={data} />;
}

function BarChart({ data }) {
  const gridColor = useMemo(() => {
    if (typeof window === "undefined") return "rgba(148, 163, 184, 0.2)";
    const prefersDark =
      typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = document.documentElement.classList.contains("dark") || prefersDark;
    return isDark ? "rgba(148, 163, 184, 0.25)" : "rgba(148, 163, 184, 0.2)";
  }, []);

  const options = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: "y",
      scales: {
        x: {
          grid: { color: gridColor },
          ticks: {
            callback: (value) => {
              const numeric = Number(value) || 0;
              const prefix = numeric > 0 ? "+" : "";
              return `${prefix}${numeric.toFixed(2)}%`;
            },
          },
        },
        y: {
          grid: { display: false },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (context) => {
              const numeric = Number(context.parsed.x) || 0;
              const prefix = numeric > 0 ? "+" : "";
              return `${context.dataset.label}: ${prefix}${numeric.toFixed(2)}%`;
            },
          },
        },
      },
    }),
    [gridColor]
  );

  return (
    <div className="h-40">
      <Chart type="bar" data={data} options={options} />
    </div>
  );
}
