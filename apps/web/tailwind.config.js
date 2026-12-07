/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        vt: {
          bg: 'var(--vt-bg)',
          panel: 'var(--vt-panel)',
          elevated: 'var(--vt-elevated)',
          border: 'var(--vt-border)',
          text: 'var(--vt-text)',
          muted: 'var(--vt-muted)',
          up: 'var(--vt-up)',
          down: 'var(--vt-down)',
          accent: 'var(--vt-accent)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};
