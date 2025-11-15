// StockCard component
// Purpose: Reusable featured stock card with symbol, company, price, daily change, small stats and a sparkline chart.
// Props: { symbol, name, price, changePct, stats: { aiReturn30d, risk }, sparkline?: number[] }
// Note: Replace placeholder sparkline data with real API data or predictions from backend WebSocket.
// This file wires the View button to the shared ActionDialog. No backend calls.

import React, { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Line } from "react-chartjs-2";
import useUI from "../hooks/useUI";
import PredictionPanel from "./PredictionPanel";
import ComparisonPanel from "./ComparisonPanel";

export default function StockCard({ symbol, name, price, changePct, stats = {}, sparkline }) {
  const ui = useUI()
  const navigate = useNavigate()
  const up = Number(changePct) >= 0
  const spark = useMemo(() => {
    const values = sparkline && sparkline.length ? sparkline : Array.from({ length: 30 }, (_, i) => 100 + Math.sin(i / 5) * 2 + (Math.random() - 0.5) * 1.5)
    return {
      labels: values.map((_, i) => String(i + 1)),
      datasets: [
        {
          data: values,
          borderColor: up ? '#16a34a' : '#dc2626',
          backgroundColor: 'transparent',
          pointRadius: 0,
          borderWidth: 2,
          tension: 0.3,
        },
      ],
    }
  }, [sparkline, up])

  const options = useMemo(() => ({
    responsive: true,
    plugins: { legend: { display: false }, tooltip: { enabled: false } },
    scales: { x: { display: false }, y: { display: false } },
    elements: { line: { borderJoinStyle: 'round' } },
  }), [])

  const handleViewClick = () => {
    navigate(`/stock/${symbol}`)
  }

  const handlePredictClick = () => {
    ui.openDialog({
      title: `${symbol} — Prediction`,
      body: <PredictionPanel symbol={symbol} horizon={10} autoRun />,
      actions: [
        {
          label: 'Log symbol',
          onClick: () => console.log('Prediction requested for', symbol),
          variant: 'secondary',
        },
      ],
    })
  }

  const handleChartClick = () => {
    ui.openDialog({
      title: `${symbol} — Model comparison`,
      body: <ComparisonPanel symbol={symbol} />,
      actions: [],
      size: "lg",
    })
  }

  return (
    <article className="rounded-xl p-4 bg-card-light dark:bg-card-dark glass-card flex flex-col gap-3" aria-label={`${symbol} card`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">{symbol}</h3>
          <p className="text-sm text-muted">{name}</p>
        </div>
        <button aria-label="Add to watchlist" className="p-2 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700/40">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 5v14M5 12h14"/>
          </svg>
        </button>
      </div>

      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="text-xl font-bold">{Number(price).toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
          <div className={`text-sm ${up ? 'text-success' : 'text-red-600'} flex items-center gap-1`}>
            {up ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M3 17l6-6 4 4 8-8"/>
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M21 7l-6 6-4-4-8 8"/>
              </svg>
            )}
            {Number(changePct).toFixed(2)}%
          </div>
        </div>
        <div className="h-14 w-28">
          <Line data={spark} options={options} aria-label={`${symbol} 30-day sparkline`} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-2">
          <div className="text-muted">30d AI return</div>
          <div className="font-semibold">{stats.aiReturn30d ?? '+3.2%'}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-2">
          <div className="text-muted">Risk</div>
          <div className="font-semibold">{stats.risk ?? 'Moderate'}</div>
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={handleChartClick}
          className="inline-flex items-center rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-600 dark:hover:bg-slate-700/40"
          aria-label={`View chart for ${symbol}`}
        >
          Chart
        </button>
        <button
          type="button"
          onClick={handlePredictClick}
          className="inline-flex items-center rounded-md border border-blue-600 px-3 py-2 text-sm text-blue-600 hover:bg-blue-600/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          aria-label={`Predict ${symbol}`}
        >
          Predict
        </button>
        <button
          type="button"
          onClick={handleViewClick}
          className="inline-flex items-center rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          aria-label={`View details for ${symbol}`}
        >
          View
        </button>
      </div>
    </article>
  )
}
