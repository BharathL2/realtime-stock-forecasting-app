import React, { useEffect, useMemo, useRef, useState } from "react";
import useWebSocket from "../hooks/useWebSocket";
import { getHistorical } from "../api/api";
import useUI from "../hooks/useUI";

function LiveTickerRow({ symbol }) {
  const [price, setPrice] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const ui = useUI();
  const warnedRef = useRef(false);
  const wsUrl = useMemo(
    () => `ws://localhost:8000/ws/live/${encodeURIComponent(symbol)}`,
    [symbol]
  );

  const { connected: wsConnected } = useWebSocket(wsUrl, (message) => {
    if (!message) return;
    const payload = typeof message === "object" ? message : {};
    if (payload.price !== undefined) {
      setPrice(Number(payload.price));
    }
    if (payload.predicted !== undefined) {
      setPrediction(Number(payload.predicted));
    }
  });

  useEffect(() => {
    if (wsConnected) return;
    let timer;

    const poll = async () => {
      try {
        const result = await getHistorical(symbol, 1);
        const rows = result?.series || result?.data || [];
        const last = Array.isArray(rows) ? rows[rows.length - 1] : null;
        if (last?.close) {
          setPrice(Number(last.close));
        }
      } catch (error) {
        console.warn("LiveTicker fallback poll failed", error);
        if (!warnedRef.current) {
          warnedRef.current = true;
          ui.openDialog({
            title: "Backend unavailable",
            body: (
              <p>
                Unable to reach live data for {symbol}. Showing placeholder values until the backend is online.
              </p>
            ),
          });
        }
      }
    };

    poll();
    timer = setInterval(poll, 15000);

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [symbol, wsConnected]);

  const formattedPrice = price === null ? "—" : price.toFixed(2);
  const formattedPrediction =
    prediction === null ? "—" : prediction.toFixed(2);

  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <div className="font-medium text-slate-900 dark:text-slate-100">{symbol}</div>
      <div className="flex items-center gap-3">
        <span className="font-semibold text-primary">{formattedPrice}</span>
        <span className="rounded-full bg-primary/10 px-2 py-1 text-xs text-primary">
          next: {formattedPrediction}
        </span>
        <span
          className={`text-xs ${wsConnected ? "text-emerald-500" : "text-amber-500"}`}
        >
          {wsConnected ? "live" : "poll"}
        </span>
      </div>
    </div>
  );
}

export default function LiveTicker({ symbols = [] }) {
  if (!Array.isArray(symbols) || symbols.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-2" aria-label="Live ticker">
      {symbols.map((symbol) => (
        <LiveTickerRow key={symbol} symbol={symbol} />
      ))}
    </section>
  );
}
