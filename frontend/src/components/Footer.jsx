// Footer component
// Purpose: Minimal footer with quick links.

import React from 'react'

export default function Footer() {
  return (
    <footer className="mt-12 py-8 border-t border-slate-200 dark:border-slate-700 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap gap-4 items-center justify-between">
        <nav className="flex items-center gap-4" aria-label="Footer">
          <a className="hover:underline" href="/">Home</a>
          <a className="hover:underline" href="#tools">Tools</a>
          <a className="hover:underline" href="#watchlist">Watchlist</a>
          <a className="hover:underline" href="#login">Login</a>
          <a className="hover:underline" href="#signup">Sign up</a>
        </nav>
        <p className="text-muted">© {new Date().getFullYear()} DeepStock</p>
      </div>
    </footer>
  )
}
