// Hero component
// Purpose: Large welcoming banner with gradient background, headline, subtext, CTA, and quick search.

import React from 'react'

export default function Hero() {
  return (
    <section className="bg-hero-soft rounded-2xl shadow-glass p-6 md:p-10 border border-white/40 dark:border-white/10 relative overflow-hidden">
      {/* Decorative constellation/network lines */}
      <svg className="absolute -right-10 -top-10 opacity-30 dark:opacity-20" width="260" height="260" viewBox="0 0 200 200" fill="none" aria-hidden>
        <g stroke="currentColor" strokeWidth="0.6">
          <circle cx="20" cy="40" r="2"/><circle cx="60" cy="20" r="2"/><circle cx="100" cy="50" r="2"/>
          <circle cx="140" cy="30" r="2"/><circle cx="180" cy="60" r="2"/>
          <path d="M20 40 L60 20 L100 50 L140 30 L180 60"/>
        </g>
      </svg>

      <div className="max-w-3xl">
        <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">Welcome to DeepStock</h1>
        <p className="mt-3 text-slate-700 dark:text-slate-300 text-sm md:text-base">
          A modern dashboard for realtime markets, AI forecasts, and your personal watchlist. Explore insights, compare symbols, and stream live ticks.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <a href="#tools" className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-primary text-white hover:opacity-90">
            Try AI Screener
          </a>
          <div className="flex-1">
            <label htmlFor="quick-search" className="sr-only">Quick Search</label>
            <input id="quick-search" type="search" placeholder="Quick search: AAPL, TCS, INFY..." aria-label="Quick search"
                   className="w-full px-4 py-2 rounded-md bg-white/80 dark:bg-card-dark/80 border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary" />
          </div>
        </div>
      </div>
    </section>
  )
}
