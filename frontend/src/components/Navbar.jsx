// Navbar component
// Purpose: Responsive top navigation bar with brand, search, watchlist/login actions, and dark mode toggle.

import React from "react";
import { Link } from "react-router-dom";
import DarkModeToggle from "./DarkModeToggle";

export default function Navbar({
  isAuthenticated,
  onLoginClick,
  onLogout,
  onWatchlist,
  onPortfolio,
}) {
  const handleAuthClick = () => {
    if (isAuthenticated) {
      onLogout?.();
    } else {
      onLoginClick?.();
    }
  };

  const authLabel = isAuthenticated ? "Logout" : "Login";
  const handleWatchlistClick = () => {
    if (isAuthenticated) {
      onWatchlist?.();
    } else {
      onLoginClick?.();
    }
  };

  const handlePortfolioClick = () => {
    if (isAuthenticated) {
      onPortfolio?.();
    } else {
      onLoginClick?.();
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/60 bg-surface-light/80 backdrop-blur dark:border-slate-700/60 dark:bg-surface-dark/80">
      <nav className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8" aria-label="Primary">
        {/* Left: Logo */}
        <Link to="/" className="flex items-center gap-2 text-primary font-bold text-lg" aria-label="DeepStock Home">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 12l3 3 6-6 6 6 3-3"/>
          </svg>
          <span className="tracking-tight">DeepStock</span>
        </Link>

        {/* Center: Search */}
        <div className="hidden flex-1 md:flex">
          <label htmlFor="global-search" className="sr-only">Search</label>
          <input
            id="global-search"
            type="search"
            aria-label="Search for stocks"
            placeholder="Search for stocks, e.g., AAPL, Reliance..."
            className="w-full max-w-xl rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm placeholder:italic placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-700 dark:bg-card-dark"
          />
        </div>

        {/* Right: Actions */}
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={handleWatchlistClick}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-700/40"
            aria-label="Open Watchlist"
          >
            Watchlist
          </button>
          <button
            type="button"
            onClick={handlePortfolioClick}
            className="hidden rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-700/40 sm:inline-flex"
            aria-label="Open Portfolio"
          >
            Portfolio
          </button>
          <button
            type="button"
            onClick={handleAuthClick}
            className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            aria-label={authLabel === "Login" ? "Login to account" : "Logout of account"}
          >
            {authLabel}
          </button>
          <DarkModeToggle />
        </div>
      </nav>
    </header>
  );
}
