/******************************************************************************
 TailwindCSS configuration for realtime-stock-forecasting-app frontend
******************************************************************************/
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: '#2563EB',
        accent: '#7C3AED',
        'surface-light': '#ffffff',
        'surface-dark': '#0b1220',
        'card-light': '#ffffff',
        'card-dark': '#0f1724',
        success: '#16a34a',
        muted: '#6b7280',
      },
      fontFamily: {
        sans: [
          'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI',
          'Roboto', 'Helvetica', 'Arial', 'Noto Sans', 'sans-serif',
          'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji'
        ],
      },
      boxShadow: {
        glass: '0 10px 30px rgba(0,0,0,0.12)',
      }
    },
  },
  plugins: [],
};
