# View Trade

**View Trade** is a personal, web-based, real-time financial charting terminal built with React 18, TypeScript, Lightweight Charts v5, Tailwind CSS, Zustand, Fastify, WebSockets (`ws`), and SQLite.

## Features

- **Real-time Candlestick Terminal**: 1000+ historical candles via Binance Spot REST API with live WebSocket candle streaming, automatic reconnect (<5s) with last-candle gap resync, and multi-endpoint fallback.
- **Timeframes & Chart Types**: `1m`, `5m`, `15m`, `1h`, `4h`, `1d`; Candles, Hollow Candles, Bars, Line, Area, and Heikin Ashi; Normal, Logarithmic, and Percentage price scales; infinite left-scroll history pagination.
- **Technical Indicators**: Wilder RSI (matching standard exchange RSI), EMA, SMA, MACD, Bollinger Bands, daily-anchored VWAP, ATR, and direction-colored Volume histogram—each with configurable length, color, and line width.
- **Trading Sessions**: Shaded UTC intraday bands for Asia (`00:00–07:00`), London (`07:00–13:00`), and New York (`13:00–21:00`) with editable hours, colors, and optional session high/low lines (auto-hidden on `1d`).
- **Interactive Drawing Tools**: Trendline, Horizontal Line, Vertical Line, Rectangle, Fibonacci Retracement, Text Note, and Measure (`Alt+Drag`), with OHLC magnet snapping, undo/redo, selection/resize/move handles, and per-symbol SQLite persistence.
- **Watchlists, Layouts & Server-Side Alerts**: Multiple named watchlists with live 24h prices/changes, symbol search autocomplete, saved named layouts, and server-side price alerts (`above`, `below`, `cross`) evaluated even when browser tabs are closed.
- **Pure Black Theme**: `#000000` background, `#090909` panels, `#1c1c1c` borders, `#26a69a` / `#ef5350` candles, `#2962ff` accent, plus an optional Light theme and timezone selector.

## Project Structure

```text
view-trade/
  packages/shared/   # Shared TypeScript types, WS protocol, default configs
  apps/server/       # Fastify REST API, Binance adapter, WS fan-out hub, alert engine, SQLite
  apps/web/          # React + Vite + Lightweight Charts v5 + Canvas drawing overlay
```

## Quick Start

Requires **Node.js 22.5+** (uses built-in `node:sqlite`) and **npm**.

```bash
npm install
npm run dev
```

- Web UI: `http://localhost:5173`
- API & WebSocket Server: `http://localhost:4000`

## Scripts

- `npm run dev` — Run server and web dev servers concurrently
- `npm run build` — Build shared, server, and web packages
- `npm run typecheck` — Run strict TypeScript checks across all workspaces
- `npm run test` — Run unit tests (indicators, SQLite repositories, alert evaluation)
- `npm run start` — Start production server (serves built web app from `apps/web/dist`)

## Docker

```bash
docker build -t view-trade .
docker run -p 4000:4000 -v view-trade-data:/app/data view-trade
```

## Keyboard Shortcuts

- `/` or `Ctrl+K` — Symbol search
- `1` – `6` — Switch timeframes (`1m`, `5m`, `15m`, `1h`, `4h`, `1d`)
- `Alt + Drag` — Quick price/time measurement
- `Ctrl+Z` / `Ctrl+Y` — Undo / Redo drawing
- `Delete` / `Backspace` — Delete selected drawing
- `Esc` — Close open panels or reset drawing tool
