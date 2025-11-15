import React, { useEffect, useState } from "react";
import { getModelInfo } from "../api/api";

export default function ModelInfo() {
  const [info, setInfo] = useState({ model: "Loading…" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const data = await getModelInfo();
      if (!cancelled) {
        setInfo(data || { model: "LightGBM (v1)" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const label = info?.model || "LightGBM (v1)";
  const status = info?.status;

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs text-primary">
      <span className="font-medium">Model:</span>
      <span>{label}</span>
      {status === "offline" && (
        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-700">
          offline mode
        </span>
      )}
    </div>
  );
}
