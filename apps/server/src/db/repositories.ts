import { randomUUID } from 'node:crypto';
import {
  DEFAULT_SETTINGS,
  type Alert,
  type AlertCondition,
  type Drawing,
  type DrawingPoint,
  type DrawingStyle,
  type DrawingType,
  type Layout,
  type LayoutConfig,
  type Settings,
  type Timeframe,
  type Watchlist,
  type WatchlistItem,
} from '@view-trade/shared';
import type { SqlDatabase } from './database.js';

export class TerminalRepository {
  constructor(private readonly db: SqlDatabase) {}

  getSettings(): Settings {
    const row = this.db
      .prepare('SELECT value FROM settings WHERE key = ?')
      .get('user_settings') as { value: string } | undefined;
    if (!row) return { ...DEFAULT_SETTINGS };
    try {
      const parsed = JSON.parse(row.value) as Partial<Settings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        sessions: parsed.sessions ?? DEFAULT_SETTINGS.sessions,
        indicators: parsed.indicators ?? DEFAULT_SETTINGS.indicators,
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  saveSettings(settings: Settings): Settings {
    this.db
      .prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      )
      .run('user_settings', JSON.stringify(settings));
    return settings;
  }

  // Watchlists & Items
  getWatchlists(): Watchlist[] {
    const lists = this.db
      .prepare('SELECT id, name, position FROM watchlists ORDER BY position ASC')
      .all() as Array<{ id: string; name: string; position: number }>;
    const items = this.db
      .prepare(
        'SELECT id, watchlist_id, symbol, position FROM watchlist_items ORDER BY position ASC',
      )
      .all() as Array<{ id: string; watchlist_id: string; symbol: string; position: number }>;

    const itemsByList = new Map<string, WatchlistItem[]>();
    for (const row of items) {
      const list = itemsByList.get(row.watchlist_id) ?? [];
      list.push({
        id: row.id,
        watchlistId: row.watchlist_id,
        symbol: row.symbol,
        position: row.position,
      });
      itemsByList.set(row.watchlist_id, list);
    }

    return lists.map((wl) => ({
      id: wl.id,
      name: wl.name,
      position: wl.position,
      items: itemsByList.get(wl.id) ?? [],
    }));
  }

  createWatchlist(name: string): Watchlist {
    const maxRow = this.db
      .prepare('SELECT COALESCE(MAX(position), -1) as maxPos FROM watchlists')
      .get() as { maxPos: number };
    const id = randomUUID();
    const position = maxRow.maxPos + 1;
    this.db
      .prepare('INSERT INTO watchlists (id, name, position) VALUES (?, ?, ?)')
      .run(id, name.trim(), position);
    return { id, name: name.trim(), position, items: [] };
  }

  deleteWatchlist(id: string): boolean {
    if (id === 'default') return false;
    const res = this.db.prepare('DELETE FROM watchlists WHERE id = ?').run(id);
    return res.changes > 0;
  }

  addWatchlistItem(watchlistId: string, symbol: string): WatchlistItem {
    const cleanSymbol = symbol.trim().toUpperCase();
    const existing = this.db
      .prepare(
        'SELECT id, watchlist_id, symbol, position FROM watchlist_items WHERE watchlist_id = ? AND symbol = ?',
      )
      .get(watchlistId, cleanSymbol) as
      | { id: string; watchlist_id: string; symbol: string; position: number }
      | undefined;

    if (existing) {
      return {
        id: existing.id,
        watchlistId: existing.watchlist_id,
        symbol: existing.symbol,
        position: existing.position,
      };
    }

    const maxRow = this.db
      .prepare(
        'SELECT COALESCE(MAX(position), -1) as maxPos FROM watchlist_items WHERE watchlist_id = ?',
      )
      .get(watchlistId) as { maxPos: number };
    const id = randomUUID();
    const position = maxRow.maxPos + 1;
    this.db
      .prepare(
        'INSERT INTO watchlist_items (id, watchlist_id, symbol, position) VALUES (?, ?, ?, ?)',
      )
      .run(id, watchlistId, cleanSymbol, position);
    return { id, watchlistId, symbol: cleanSymbol, position };
  }

  removeWatchlistItem(itemId: string): boolean {
    const res = this.db.prepare('DELETE FROM watchlist_items WHERE id = ?').run(itemId);
    return res.changes > 0;
  }

  reorderWatchlistItems(watchlistId: string, orderedItemIds: string[]): void {
    const stmt = this.db.prepare(
      'UPDATE watchlist_items SET position = ? WHERE id = ? AND watchlist_id = ?',
    );
    orderedItemIds.forEach((id, idx) => {
      stmt.run(idx, id, watchlistId);
    });
  }

  // Layouts
  getLayouts(): Layout[] {
    const rows = this.db
      .prepare(
        'SELECT id, name, symbol, tf, config, created_at FROM layouts ORDER BY created_at DESC',
      )
      .all() as Array<{
      id: string;
      name: string;
      symbol: string;
      tf: string;
      config: string;
      created_at: number;
    }>;
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      symbol: row.symbol,
      tf: row.tf as Timeframe,
      config: JSON.parse(row.config) as LayoutConfig,
      createdAt: row.created_at,
    }));
  }

  saveLayout(input: {
    id?: string;
    name: string;
    symbol: string;
    tf: Timeframe;
    config: LayoutConfig;
  }): Layout {
    const id = input.id ?? randomUUID();
    const createdAt = Date.now();
    this.db
      .prepare(
        `INSERT INTO layouts (id, name, symbol, tf, config, created_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           symbol = excluded.symbol,
           tf = excluded.tf,
           config = excluded.config`,
      )
      .run(id, input.name.trim(), input.symbol.toUpperCase(), input.tf, JSON.stringify(input.config), createdAt);

    return {
      id,
      name: input.name.trim(),
      symbol: input.symbol.toUpperCase(),
      tf: input.tf,
      config: input.config,
      createdAt,
    };
  }

  deleteLayout(id: string): boolean {
    const res = this.db.prepare('DELETE FROM layouts WHERE id = ?').run(id);
    return res.changes > 0;
  }

  // Drawings
  getDrawings(symbol: string): Drawing[] {
    const rows = this.db
      .prepare(
        'SELECT id, symbol, type, points, style, created_at FROM drawings WHERE symbol = ? ORDER BY created_at ASC',
      )
      .all(symbol.toUpperCase()) as Array<{
      id: string;
      symbol: string;
      type: string;
      points: string;
      style: string;
      created_at: number;
    }>;

    return rows.map((row) => ({
      id: row.id,
      symbol: row.symbol,
      type: row.type as DrawingType,
      points: JSON.parse(row.points) as DrawingPoint[],
      style: JSON.parse(row.style) as DrawingStyle,
      createdAt: row.created_at,
    }));
  }

  saveDrawing(drawing: Omit<Drawing, 'id'> & { id?: string }): Drawing {
    const id = drawing.id ?? randomUUID();
    const createdAt = drawing.createdAt ?? Date.now();
    const symbol = drawing.symbol.toUpperCase();
    this.db
      .prepare(
        `INSERT INTO drawings (id, symbol, type, points, style, created_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           points = excluded.points,
           style = excluded.style,
           type = excluded.type`,
      )
      .run(
        id,
        symbol,
        drawing.type,
        JSON.stringify(drawing.points),
        JSON.stringify(drawing.style),
        createdAt,
      );
    return {
      id,
      symbol,
      type: drawing.type,
      points: drawing.points,
      style: drawing.style,
      createdAt,
    };
  }

  replaceDrawingsForSymbol(symbol: string, drawings: Drawing[]): Drawing[] {
    const cleanSymbol = symbol.toUpperCase();
    this.db.prepare('DELETE FROM drawings WHERE symbol = ?').run(cleanSymbol);
    const saved: Drawing[] = [];
    for (const d of drawings) {
      saved.push(this.saveDrawing({ ...d, symbol: cleanSymbol }));
    }
    return saved;
  }

  deleteDrawing(id: string): boolean {
    const res = this.db.prepare('DELETE FROM drawings WHERE id = ?').run(id);
    return res.changes > 0;
  }

  // Alerts
  getAlerts(onlyActive = false): Alert[] {
    const sql = onlyActive
      ? 'SELECT id, symbol, condition, price, active, triggered_at, message, created_at FROM alerts WHERE active = 1 ORDER BY created_at DESC'
      : 'SELECT id, symbol, condition, price, active, triggered_at, message, created_at FROM alerts ORDER BY created_at DESC';
    const rows = this.db.prepare(sql).all() as Array<{
      id: string;
      symbol: string;
      condition: string;
      price: number;
      active: number;
      triggered_at: number | null;
      message: string;
      created_at: number;
    }>;

    return rows.map((row) => ({
      id: row.id,
      symbol: row.symbol,
      condition: row.condition as AlertCondition,
      price: row.price,
      active: row.active === 1,
      triggeredAt: row.triggered_at,
      message: row.message,
      createdAt: row.created_at,
    }));
  }

  createAlert(input: {
    symbol: string;
    condition: AlertCondition;
    price: number;
    message?: string;
  }): Alert {
    const id = randomUUID();
    const createdAt = Date.now();
    const symbol = input.symbol.toUpperCase();
    const message =
      input.message?.trim() || `${symbol} ${input.condition} ${input.price}`;
    this.db
      .prepare(
        'INSERT INTO alerts (id, symbol, condition, price, active, triggered_at, message, created_at) VALUES (?, ?, ?, ?, 1, NULL, ?, ?)',
      )
      .run(id, symbol, input.condition, input.price, message, createdAt);
    return {
      id,
      symbol,
      condition: input.condition,
      price: input.price,
      active: true,
      triggeredAt: null,
      message,
      createdAt,
    };
  }

  triggerAlert(id: string, triggeredAt: number): void {
    this.db
      .prepare('UPDATE alerts SET active = 0, triggered_at = ? WHERE id = ?')
      .run(triggeredAt, id);
  }

  setAlertActive(id: string, active: boolean): boolean {
    const res = this.db
      .prepare('UPDATE alerts SET active = ?, triggered_at = CASE WHEN ? = 1 THEN NULL ELSE triggered_at END WHERE id = ?')
      .run(active ? 1 : 0, active ? 1 : 0, id);
    return res.changes > 0;
  }

  updateAlert(
    id: string,
    patch: {
      active?: boolean;
      condition?: AlertCondition;
      price?: number;
      message?: string;
    },
  ): Alert | null {
    const existing = this.getAlerts(false).find((a) => a.id === id);
    if (!existing) return null;

    const nextActive = patch.active ?? existing.active;
    const nextCond = patch.condition ?? existing.condition;
    const nextPrice = patch.price ?? existing.price;
    const nextMessage = patch.message !== undefined ? patch.message : existing.message;
    const nextTriggeredAt =
      patch.active === true ? null : existing.triggeredAt;

    this.db
      .prepare(
        'UPDATE alerts SET active = ?, condition = ?, price = ?, message = ?, triggered_at = ? WHERE id = ?',
      )
      .run(
        nextActive ? 1 : 0,
        nextCond,
        nextPrice,
        nextMessage,
        nextTriggeredAt,
        id,
      );

    return {
      ...existing,
      active: nextActive,
      condition: nextCond,
      price: nextPrice,
      message: nextMessage,
      triggeredAt: nextTriggeredAt,
    };
  }

  deleteAlert(id: string): boolean {
    const res = this.db.prepare('DELETE FROM alerts WHERE id = ?').run(id);
    return res.changes > 0;
  }

  clearAlerts(options?: { symbol?: string; onlyTriggered?: boolean }): number {
    const clauses: string[] = [];
    const params: unknown[] = [];
    if (options?.symbol) {
      clauses.push('symbol = ?');
      params.push(options.symbol.trim().toUpperCase());
    }
    if (options?.onlyTriggered) {
      clauses.push('active = 0');
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const res = this.db
      .prepare(`DELETE FROM alerts ${where}`)
      .run(...(params as string[]));
    return res.changes;
  }
}
