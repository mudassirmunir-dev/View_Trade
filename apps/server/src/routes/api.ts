import type { FastifyInstance } from 'fastify';
import {
  TIMEFRAMES,
  type AlertCondition,
  type Drawing,
  type LayoutConfig,
  type Settings,
  type Timeframe,
} from '@view-trade/shared';
import type { CandleCache } from '../cache/candleCache.js';
import type { TerminalRepository } from '../db/repositories.js';
import type { MarketDataAdapter } from '../providers/types.js';
import type { NewsCalendarService } from '../services/newsCalendar.js';
import type { AlertEngine } from '../ws/alerts.js';

interface RouteDeps {
  repo: TerminalRepository;
  adapter: MarketDataAdapter;
  cache: CandleCache;
  alertEngine: AlertEngine;
  newsCalendar: NewsCalendarService;
}

const SYMBOL_REGEX = /^[A-Z0-9_]{2,20}$/;

function parseSymbol(raw?: string): string | null {
  if (!raw) return null;
  const clean = raw.trim().toUpperCase();
  return SYMBOL_REGEX.test(clean) ? clean : null;
}

function parseTimeframe(raw?: string): Timeframe | null {
  if (!raw) return null;
  return (TIMEFRAMES as readonly string[]).includes(raw) ? (raw as Timeframe) : null;
}

export async function registerApiRoutes(
  app: FastifyInstance,
  deps: RouteDeps,
): Promise<void> {
  const { repo, adapter, cache, alertEngine, newsCalendar } = deps;

  app.get('/api/health', async () => ({
    ok: true,
    service: 'view-trade-server',
    provider: adapter.name,
    timestamp: Date.now(),
  }));

  // GET /api/candles?symbol&tf&limit&before
  app.get('/api/candles', async (request, reply) => {
    const q = request.query as {
      symbol?: string;
      tf?: string;
      limit?: string;
      before?: string;
    };

    const symbol = parseSymbol(q.symbol);
    if (!symbol) {
      return reply.code(400).send({ error: 'Invalid or missing symbol' });
    }
    const tf = parseTimeframe(q.tf ?? '1h');
    if (!tf) {
      return reply.code(400).send({ error: `Invalid timeframe. Supported: ${TIMEFRAMES.join(', ')}` });
    }

    const limitNum = Math.min(Math.max(Number(q.limit ?? 1000) || 1000, 1), 5000);
    const beforeNum =
      q.before !== undefined && q.before !== '' ? Number(q.before) : undefined;
    if (beforeNum !== undefined && (!Number.isFinite(beforeNum) || beforeNum <= 0)) {
      return reply.code(400).send({ error: 'Invalid before timestamp' });
    }

    if (beforeNum === undefined) {
      const cached = cache.getLatest(symbol, tf, limitNum);
      if (cached) {
        return { symbol, tf, candles: cached, cached: true };
      }
    }

    try {
      const candles = await adapter.getCandles(symbol, tf, limitNum, beforeNum);
      if (candles.length === 0 && beforeNum === undefined) {
        const valid = await adapter.validateSymbol(symbol);
        if (!valid) {
          return reply.code(404).send({ error: `Unknown symbol "${symbol}"` });
        }
      }
      if (candles.length > 0) {
        cache.setHistory(symbol, tf, candles);
      }
      return { symbol, tf, candles, cached: false };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load candles';
      const status = message.includes('(400)') || message.includes('Invalid symbol') ? 404 : 502;
      return reply.code(status).send({
        error:
          status === 404
            ? `Unknown symbol "${symbol}" on ${adapter.name}`
            : message,
      });
    }
  });

  // GET /api/symbols?q=
  app.get('/api/symbols', async (request, reply) => {
    const q = request.query as { q?: string; limit?: string };
    const limit = Math.min(Math.max(Number(q.limit ?? 30) || 30, 1), 100);
    try {
      const symbols = await adapter.searchSymbols(q.q ?? '', limit);
      return { symbols };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Symbol search failed';
      return reply.code(502).send({ error: message });
    }
  });

  // GET /api/ticker?symbols=BTCUSDT,ETHUSDT
  app.get('/api/ticker', async (request, reply) => {
    const q = request.query as { symbols?: string };
    const rawList = (q.symbols ?? '')
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter((s) => SYMBOL_REGEX.test(s))
      .slice(0, 50);

    if (rawList.length === 0) {
      return { tickers: [] };
    }
    try {
      const tickers = await adapter.getTickers(rawList);
      return { tickers };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ticker fetch failed';
      return reply.code(502).send({ error: message });
    }
  });

  // GET / PUT /api/settings
  app.get('/api/settings', async () => {
    return { settings: repo.getSettings() };
  });

  app.put('/api/settings', async (request, reply) => {
    const body = request.body as Partial<Settings> | undefined;
    if (!body || typeof body !== 'object') {
      return reply.code(400).send({ error: 'Invalid settings payload' });
    }
    const merged: Settings = {
      ...repo.getSettings(),
      ...body,
    };
    const saved = repo.saveSettings(merged);
    return { settings: saved };
  });

  // Watchlist endpoints
  app.get('/api/watchlist', async () => {
    return { watchlists: repo.getWatchlists() };
  });

  app.post('/api/watchlist', async (request, reply) => {
    const body = request.body as
      | { action?: 'add_item' | 'create_list'; watchlistId?: string; symbol?: string; name?: string }
      | undefined;
    if (!body) {
      return reply.code(400).send({ error: 'Missing request body' });
    }
    if (body.action === 'create_list') {
      if (!body.name || !body.name.trim()) {
        return reply.code(400).send({ error: 'Watchlist name is required' });
      }
      const watchlist = repo.createWatchlist(body.name);
      return reply.code(201).send({ watchlist });
    }

    const symbol = parseSymbol(body.symbol);
    if (!symbol) {
      return reply.code(400).send({ error: 'Invalid symbol' });
    }
    const valid = await adapter.validateSymbol(symbol);
    if (!valid) {
      return reply.code(404).send({ error: `Unknown symbol "${symbol}"` });
    }
    const watchlistId = body.watchlistId?.trim() || 'default';
    const item = repo.addWatchlistItem(watchlistId, symbol);
    return reply.code(201).send({ item });
  });

  app.put('/api/watchlist/reorder', async (request, reply) => {
    const body = request.body as
      | { watchlistId?: string; itemIds?: string[] }
      | undefined;
    if (!body || !Array.isArray(body.itemIds)) {
      return reply.code(400).send({ error: 'itemIds array required' });
    }
    repo.reorderWatchlistItems(body.watchlistId || 'default', body.itemIds);
    return { watchlists: repo.getWatchlists() };
  });

  app.delete('/api/watchlist', async (request, reply) => {
    const q = request.query as { itemId?: string; watchlistId?: string };
    if (q.itemId) {
      const deleted = repo.removeWatchlistItem(q.itemId);
      return deleted ? { ok: true } : reply.code(404).send({ error: 'Item not found' });
    }
    if (q.watchlistId) {
      const deleted = repo.deleteWatchlist(q.watchlistId);
      return deleted
        ? { ok: true }
        : reply.code(400).send({ error: 'Cannot delete default or missing watchlist' });
    }
    return reply.code(400).send({ error: 'Provide itemId or watchlistId' });
  });

  app.delete('/api/watchlist/:itemId', async (request, reply) => {
    const { itemId } = request.params as { itemId: string };
    const deleted = repo.removeWatchlistItem(itemId);
    return deleted ? { ok: true } : reply.code(404).send({ error: 'Item not found' });
  });

  // Layouts endpoints
  app.get('/api/layouts', async () => {
    return { layouts: repo.getLayouts() };
  });

  app.post('/api/layouts', async (request, reply) => {
    const body = request.body as
      | { id?: string; name?: string; symbol?: string; tf?: string; config?: LayoutConfig }
      | undefined;
    const symbol = parseSymbol(body?.symbol);
    const tf = parseTimeframe(body?.tf);
    if (!body?.name?.trim() || !symbol || !tf || !body.config) {
      return reply.code(400).send({ error: 'name, symbol, tf and config are required' });
    }
    const layout = repo.saveLayout({
      id: body.id,
      name: body.name,
      symbol,
      tf,
      config: body.config,
    });
    return reply.code(201).send({ layout });
  });

  app.delete('/api/layouts', async (request, reply) => {
    const q = request.query as { id?: string };
    if (!q.id) return reply.code(400).send({ error: 'Missing layout id' });
    const deleted = repo.deleteLayout(q.id);
    return deleted ? { ok: true } : reply.code(404).send({ error: 'Layout not found' });
  });

  app.delete('/api/layouts/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const deleted = repo.deleteLayout(id);
    return deleted ? { ok: true } : reply.code(404).send({ error: 'Layout not found' });
  });

  // Drawings endpoints
  app.get('/api/drawings', async (request, reply) => {
    const q = request.query as { symbol?: string };
    const symbol = parseSymbol(q.symbol);
    if (!symbol) {
      return reply.code(400).send({ error: 'Invalid or missing symbol' });
    }
    return { drawings: repo.getDrawings(symbol) };
  });

  app.post('/api/drawings', async (request, reply) => {
    const body = request.body as Partial<Drawing> | undefined;
    const symbol = parseSymbol(body?.symbol);
    if (
      !symbol ||
      !body?.type ||
      !Array.isArray(body.points) ||
      !body.style
    ) {
      return reply.code(400).send({ error: 'Invalid drawing payload' });
    }
    const drawing = repo.saveDrawing({
      id: body.id,
      symbol,
      type: body.type,
      points: body.points,
      style: body.style,
      createdAt: body.createdAt,
    });
    return reply.code(201).send({ drawing });
  });

  app.put('/api/drawings/batch', async (request, reply) => {
    const body = request.body as { symbol?: string; drawings?: Drawing[] } | undefined;
    const symbol = parseSymbol(body?.symbol);
    if (!symbol || !Array.isArray(body?.drawings)) {
      return reply.code(400).send({ error: 'symbol and drawings array required' });
    }
    const saved = repo.replaceDrawingsForSymbol(symbol, body.drawings);
    return { drawings: saved };
  });

  app.delete('/api/drawings', async (request, reply) => {
    const q = request.query as { id?: string };
    if (!q.id) return reply.code(400).send({ error: 'Missing drawing id' });
    const deleted = repo.deleteDrawing(q.id);
    return deleted ? { ok: true } : reply.code(404).send({ error: 'Drawing not found' });
  });

  app.delete('/api/drawings/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const deleted = repo.deleteDrawing(id);
    return deleted ? { ok: true } : reply.code(404).send({ error: 'Drawing not found' });
  });

  // Alerts endpoints
  app.get('/api/alerts', async () => {
    return { alerts: repo.getAlerts(false) };
  });

  app.post('/api/alerts', async (request, reply) => {
    const body = request.body as
      | { symbol?: string; condition?: AlertCondition; price?: number; message?: string }
      | undefined;
    const symbol = parseSymbol(body?.symbol);
    const validConditions: AlertCondition[] = ['above', 'below', 'cross', 'rsi_above', 'rsi_below'];
    if (
      !symbol ||
      !body?.condition ||
      !validConditions.includes(body.condition) ||
      typeof body.price !== 'number' ||
      !Number.isFinite(body.price) ||
      body.price <= 0
    ) {
      return reply.code(400).send({ error: 'Valid symbol, condition, and positive price are required' });
    }
    const alert = repo.createAlert({
      symbol,
      condition: body.condition,
      price: body.price,
      message: body.message,
    });
    alertEngine.syncSubscriptions();
    return reply.code(201).send({ alert });
  });

  app.patch('/api/alerts/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as
      | {
          active?: boolean;
          condition?: AlertCondition;
          price?: number;
          message?: string;
        }
      | undefined;

    if (
      body?.active === undefined &&
      body?.condition === undefined &&
      body?.price === undefined &&
      body?.message === undefined
    ) {
      return reply.code(400).send({ error: 'At least one field is required' });
    }
    if (body?.price !== undefined && (!Number.isFinite(body.price) || body.price <= 0)) {
      return reply.code(400).send({ error: 'Price must be positive' });
    }
    const updated = repo.updateAlert(id, body);
    if (!updated) return reply.code(404).send({ error: 'Alert not found' });
    alertEngine.syncSubscriptions();
    return { ok: true, alert: updated };
  });

  app.delete('/api/alerts/clear', async (request) => {
    const q = request.query as { symbol?: string; onlyTriggered?: string };
    const sym = q.symbol ? parseSymbol(q.symbol) ?? undefined : undefined;
    const onlyTriggered = q.onlyTriggered === 'true' || q.onlyTriggered === '1';
    const count = repo.clearAlerts({ symbol: sym, onlyTriggered });
    alertEngine.syncSubscriptions();
    return { ok: true, deleted: count };
  });

  app.delete('/api/alerts', async (request, reply) => {
    const q = request.query as { id?: string; symbol?: string; onlyTriggered?: string };
    if (q.id) {
      const deleted = repo.deleteAlert(q.id);
      if (!deleted) return reply.code(404).send({ error: 'Alert not found' });
      alertEngine.syncSubscriptions();
      return { ok: true };
    }
    if (q.symbol || q.onlyTriggered !== undefined) {
      const sym = q.symbol ? parseSymbol(q.symbol) ?? undefined : undefined;
      const onlyTriggered = q.onlyTriggered === 'true' || q.onlyTriggered === '1';
      const count = repo.clearAlerts({ symbol: sym, onlyTriggered });
      alertEngine.syncSubscriptions();
      return { ok: true, deleted: count };
    }
    return reply.code(400).send({ error: 'Missing alert id' });
  });

  app.delete('/api/alerts/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const deleted = repo.deleteAlert(id);
    if (!deleted) return reply.code(404).send({ error: 'Alert not found' });
    alertEngine.syncSubscriptions();
    return { ok: true };
  });

  // Forex Factory Economic Calendar & News
  app.get('/api/calendar', async (_request, reply) => {
    try {
      const events = await newsCalendar.getEconomicCalendar();
      return { events };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Calendar unavailable';
      return reply.code(502).send({ error: message });
    }
  });

  app.get('/api/news', async (request, reply) => {
    const q = request.query as { category?: string };
    try {
      const items = await newsCalendar.getNews(q.category ?? 'Markets');
      return { items };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'News unavailable';
      return reply.code(502).send({ error: message });
    }
  });
}
