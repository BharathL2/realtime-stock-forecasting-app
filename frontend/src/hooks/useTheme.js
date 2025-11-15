// useTheme hook
// Purpose: centralize theme state (dark/light), persist to localStorage, and apply/remove the `dark` class on document.documentElement.

import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'theme'

export default function useTheme(defaultTheme = 'dark') {
  const [theme, setTheme] = useState(() => {
    const stored = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
    // Respect user preference initially if nothing stored
    if (!stored && typeof window !== 'undefined' && window.matchMedia) {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
      return prefersDark ? 'dark' : defaultTheme
    }
    return stored || defaultTheme
  })

  // Apply the class to <html>
  useEffect(() => {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    if (theme === 'dark') root.classList.add('dark')
    else root.classList.remove('dark')
    try { localStorage.setItem(STORAGE_KEY, theme) } catch {}
  }, [theme])

  const toggle = useCallback(() => setTheme(t => (t === 'dark' ? 'light' : 'dark')), [])
  const setDark = useCallback(() => setTheme('dark'), [])
  const setLight = useCallback(() => setTheme('light'), [])

  return { theme, setTheme, toggle, setDark, setLight }
}
