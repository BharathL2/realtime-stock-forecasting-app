// config.js
// Purpose: Centralize API base URL for frontend. Override with VITE_API_BASE in .env.local if needed.

export const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000'
