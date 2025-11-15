// FeatureCards component
// Purpose: Four feature cards row (Screener, Watchlist, Portfolio Tracker, AI Guide) with soft glass effect and hover lift.

import React from 'react'

const items = [
  {
    key: 'screener',
    title: 'Stock Screener',
    desc: 'Filter markets with AI-driven tags.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <circle cx="12" cy="12" r="8" /><path d="M2 12h4M18 12h4M12 2v4M12 18v4" />
      </svg>
    ),
  },
  {
    key: 'watchlist',
    title: 'Watchlist',
    desc: 'Pin favorites and get live ticks.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
      </svg>
    ),
  },
  {
    key: 'portfolio',
    title: 'Portfolio Tracker',
    desc: 'Track P&L and risk over time.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M3 3h18v4H3z"/><rect x="3" y="7" width="18" height="14" rx="2" />
      </svg>
    ),
  },
  {
    key: 'ai-guide',
    title: 'AI Guide',
    desc: 'Learn the models behind signals.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M20 6H8a2 2 0 00-2 2v11"/>
      </svg>
    ),
  },
]

export default function FeatureCards({ onFeatureSelect }) {
  return (
    <section aria-label="Features" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {items.map((it) => (
        <button
          key={it.key}
          type="button"
          onClick={() => onFeatureSelect?.(it)}
          className="group rounded-xl p-4 bg-card-light/80 dark:bg-card-dark/80 glass-card hover:-translate-y-0.5 transition transform text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <div className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center" aria-hidden>{it.icon}</div>
          <h3 className="mt-3 font-semibold">{it.title}</h3>
          <p className="text-sm text-muted mt-1">{it.desc}</p>
        </button>
      ))}
    </section>
  )
}
