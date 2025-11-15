import React, { useEffect, useMemo, useRef, useState } from "react";
import { login } from "../api/api";
import { setToken } from "../auth";

const initialState = { email: "", password: "" };

export default function LoginModal({ open, onClose, onSuccess }) {
  const [form, setForm] = useState(initialState);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState(null);
  const dialogRef = useRef(null);
  const overlayRef = useRef(null);

  useEffect(() => {
    if (!open) {
      setForm(initialState);
      setStatus("idle");
      setError(null);
      return;
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose?.();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    const firstField = dialogRef.current?.querySelector("input");
    if (firstField) {
      firstField.focus({ preventScroll: true });
    }

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  const handleOverlay = (event) => {
    if (event.target === overlayRef.current) {
      onClose?.();
    }
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const disabled = useMemo(() => status === "loading", [status]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.email || !form.password) {
      setError("Please enter email and password.");
      return;
    }

    setStatus("loading");
    setError(null);

    const result = await login(form.email, form.password);

    if (result?.token) {
      setToken(result.token);
      setStatus("success");
      onSuccess?.({ token: result.token, mocked: result.mocked });
      onClose?.();
      return;
    }

    setStatus("error");
    setError(result?.error || "Unable to login.");
  };

  if (!open) return null;

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Login"
      onMouseDown={handleOverlay}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md rounded-2xl bg-white shadow-xl transition dark:bg-slate-900"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Sign in</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Use your DeepStock account to sync watchlists and preferences.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          <div className="space-y-2">
            <label htmlFor="login-email" className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Email
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800"
              autoComplete="username"
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="login-password" className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Password
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800"
              autoComplete="current-password"
            />
          </div>

          {status === "loading" && (
            <div className="rounded-md border border-blue-500/40 bg-blue-500/5 px-3 py-2 text-xs text-blue-600">
              Signing you in…
            </div>
          )}

          {status === "error" && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-300 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={disabled}
              className="inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {status === "loading" ? "Signing in…" : "Sign in"}
            </button>
          </div>
        </form>
        <div className="border-t border-slate-200 px-6 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Tip: backend login is optional here—when unavailable we will use a demo token locally.
        </div>
      </div>
    </div>
  );
}
