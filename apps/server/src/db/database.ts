import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import {
  DEFAULT_SETTINGS,
  DEFAULT_WATCHLIST_SYMBOLS,
  MACRO_WATCHLIST_SYMBOLS,
} from '@view-trade/shared';

export interface SqlStatement {
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Record<string, unknown>[];
  run(...params: unknown[]): { changes: number; lastInsertRowid: number | bigint };
}

export interface SqlDatabase {
  exec(sql: string): void;
  prepare(sql: string): SqlStatement;
  close(): void;
}

const require = createRequire(import.meta.url);

export function openDatabase(dbPath: string): SqlDatabase {
  if (dbPath !== ':memory:') {
    mkdirSync(dirname(dbPath), { recursive: true });
  }
  const { DatabaseSync } = require('node:sqlite') as {
    DatabaseSync: new (path: string) => SqlDatabase;
  };
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  seedDefaults(db);
  return db;
}

function initSchema(db: SqlDatabase): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS watchlists (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      position INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS watchlist_items (
      id TEXT PRIMARY KEY,
      watchlist_id TEXT NOT NULL,
      symbol TEXT NOT NULL,
      position INTEGER NOT NULL,
      FOREIGN KEY (watchlist_id) REFERENCES watchlists(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_watchlist_items_wl
      ON watchlist_items (watchlist_id, position);

    CREATE TABLE IF NOT EXISTS layouts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      symbol TEXT NOT NULL,
      tf TEXT NOT NULL,
      config TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS drawings (
      id TEXT PRIMARY KEY,
      symbol TEXT NOT NULL,
      type TEXT NOT NULL,
      points TEXT NOT NULL,
      style TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_drawings_symbol
      ON drawings (symbol);

    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY,
      symbol TEXT NOT NULL,
      condition TEXT NOT NULL,
      price REAL NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      triggered_at INTEGER,
      message TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_alerts_active_symbol
      ON alerts (active, symbol);
  `);
}

function seedDefaults(db: SqlDatabase): void {
  const existingSettings = db
    .prepare('SELECT value FROM settings WHERE key = ?')
    .get('user_settings');

  if (!existingSettings) {
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run(
      'user_settings',
      JSON.stringify(DEFAULT_SETTINGS),
    );
  } else {
    const migrated = db
      .prepare('SELECT value FROM settings WHERE key = ?')
      .get('pkt_12h_migrated');
    if (!migrated) {
      try {
        const parsed = JSON.parse((existingSettings as { value: string }).value) as Record<string, unknown>;
        if (!parsed.timezone || parsed.timezone === 'UTC') {
          parsed.timezone = 'Asia/Karachi';
        }
        if (!parsed.timeFormat) {
          parsed.timeFormat = '12h';
        }
        db.prepare('UPDATE settings SET value = ? WHERE key = ?').run(
          JSON.stringify(parsed),
          'user_settings',
        );
      } catch {
        // ignore
      }
      db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run(
        'pkt_12h_migrated',
        '1',
      );
    }
  }

  const existingWatchlists = db
    .prepare('SELECT COUNT(*) as cnt FROM watchlists')
    .get() as { cnt: number } | undefined;

  if (!existingWatchlists || existingWatchlists.cnt === 0) {
    const wlId = 'default';
    db.prepare('INSERT INTO watchlists (id, name, position) VALUES (?, ?, ?)').run(
      wlId,
      'Crypto Spot',
      0,
    );
    const insertItem = db.prepare(
      'INSERT INTO watchlist_items (id, watchlist_id, symbol, position) VALUES (?, ?, ?, ?)',
    );
    DEFAULT_WATCHLIST_SYMBOLS.forEach((symbol, index) => {
      insertItem.run(randomUUID(), wlId, symbol, index);
    });
  }

  const existingMacro = db
    .prepare('SELECT id FROM watchlists WHERE id = ?')
    .get('macro');
  if (!existingMacro) {
    db.prepare('INSERT INTO watchlists (id, name, position) VALUES (?, ?, ?)').run(
      'macro',
      'Gold, Nasdaq & FX',
      1,
    );
    const insertItem = db.prepare(
      'INSERT INTO watchlist_items (id, watchlist_id, symbol, position) VALUES (?, ?, ?, ?)',
    );
    MACRO_WATCHLIST_SYMBOLS.forEach((symbol, index) => {
      insertItem.run(randomUUID(), 'macro', symbol, index);
    });
  }
}
