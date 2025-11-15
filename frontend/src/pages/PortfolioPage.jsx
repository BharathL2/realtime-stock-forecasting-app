import React from "react";

export default function PortfolioPage({ isAuthenticated, onRequestLogin }) {
  if (!isAuthenticated) {
    return (
      <section className="mx-auto flex w-full max-w-3xl flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Portfolio</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Connect your account to unlock portfolio tracking and risk analytics.
        </p>
        <button
          type="button"
          onClick={onRequestLogin}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          Launch login
        </button>
      </section>
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Portfolio overview</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Aggregate returns, benchmark comparisons, and drawdown metrics will appear here once backend wiring is complete.
        </p>
      </header>
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
        Portfolio analytics are currently mocked. Integrate account APIs to bring this page to life.
      </div>
    </section>
  );
}
