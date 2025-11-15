import React from "react";
import { getModelColor } from "./CandlestickChart";

export default function ModelSelector({ models = [], selected = [], onChange }) {
  const handleToggle = (model) => {
    if (!onChange) return;
    const next = selected.includes(model)
      ? selected.filter((item) => item !== model)
      : [...selected, model];
    onChange(next);
  };

  if (!models.length) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
        No models available.
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      {models.map((model, index) => {
        const checked = selected.includes(model);
        const color = getModelColor(model, index);
        return (
          <label
            key={model}
            className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm transition hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900"
          >
            <span className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-100">
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: color }}
              />
              {model}
            </span>
            <input
              type="checkbox"
              checked={checked}
              onChange={() => handleToggle(model)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
          </label>
        );
      })}
    </div>
  );
}
