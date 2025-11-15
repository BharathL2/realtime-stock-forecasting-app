// FeaturedGrid component
// Purpose: Responsive grid of StockCard items with a section title.

import React from 'react'
import StockCard from './StockCard'
import useUI from '../hooks/useUI'

export default function FeaturedGrid({ items }) {
  const ui = useUI()

  const handleViewAll = () => {
    ui.openDialog({
      title: 'Featured stocks overview',
      body: (
        <p>
          This placeholder will lead to the full stock catalog once backend integration is ready.
        </p>
      ),
      actions: [
        {
          label: 'Open dashboard',
          onClick: () => console.log('Navigate to full dashboard'),
          variant: 'primary',
        },
      ],
    })
  }

  return (
    <section aria-label="Featured Stocks" className="mt-8">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-semibold">Featured Stocks</h2>
        <button
          type="button"
          onClick={handleViewAll}
          className="text-sm text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/80 rounded"
        >
          View all
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map(it => (
          <StockCard key={it.symbol} {...it} />
        ))}
      </div>
    </section>
  )
}
