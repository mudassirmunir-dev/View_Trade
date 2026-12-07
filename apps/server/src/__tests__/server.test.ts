import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '@view-trade/shared';
import { openDatabase } from '../db/database.js';
import { TerminalRepository } from '../db/repositories.js';
import { shouldTriggerAlert } from '../ws/alerts.js';

describe('TerminalRepository & SQLite schema', () => {
  it('seeds default settings and default watchlist', () => {
    const db = openDatabase(':memory:');
    const repo = new TerminalRepository(db);

    const settings = repo.getSettings();
    expect(settings.theme).toBe('dark');
    expect(settings.upColor).toBe(DEFAULT_SETTINGS.upColor);

    const watchlists = repo.getWatchlists();
    expect(watchlists.length).toBe(2);
    expect(watchlists[0]?.items.length).toBeGreaterThanOrEqual(4);
    expect(watchlists[1]?.items.some((i) => i.symbol === 'XAUUSD')).toBe(true);
    expect(watchlists[1]?.items.some((i) => i.symbol === 'NAS100')).toBe(true);
    db.close();
  });

  it('persists settings, layouts, drawings, and alerts', () => {
    const db = openDatabase(':memory:');
    const repo = new TerminalRepository(db);

    const updated = repo.saveSettings({ ...DEFAULT_SETTINGS, timezone: 'Asia/Karachi' });
    expect(updated.timezone).toBe('Asia/Karachi');
    expect(repo.getSettings().timezone).toBe('Asia/Karachi');

    const drawing = repo.saveDrawing({
      symbol: 'BTCUSDT',
      type: 'trendline',
      points: [
        { time: 1700000000, price: 35000 },
        { time: 1700003600, price: 36000 },
      ],
      style: { color: '#2962ff', lineWidth: 2 },
    });
    expect(repo.getDrawings('BTCUSDT')).toHaveLength(1);
    expect(repo.getDrawings('BTCUSDT')[0]?.id).toBe(drawing.id);

    const layout = repo.saveLayout({
      name: 'BTC Swing',
      symbol: 'BTCUSDT',
      tf: '4h',
      config: {
        chartType: 'candles',
        priceScaleMode: 'normal',
        showGrid: true,
        showVolume: true,
        sessionsEnabled: true,
        timezone: 'UTC',
        indicators: DEFAULT_SETTINGS.indicators,
      },
    });
    expect(repo.getLayouts()[0]?.id).toBe(layout.id);

    const alert = repo.createAlert({
      symbol: 'BTCUSDT',
      condition: 'above',
      price: 100000,
    });
    expect(repo.getAlerts(true)).toHaveLength(1);
    repo.triggerAlert(alert.id, Date.now());
    expect(repo.getAlerts(true)).toHaveLength(0);

    db.close();
  });
});

describe('Alert condition evaluation', () => {
  it('evaluates above, below, and crossing accurately', () => {
    expect(shouldTriggerAlert({ condition: 'above', price: 50, active: true }, 50)).toBe(true);
    expect(shouldTriggerAlert({ condition: 'above', price: 50, active: true }, 49.9)).toBe(false);
    expect(shouldTriggerAlert({ condition: 'below', price: 50, active: true }, 49)).toBe(true);
    expect(shouldTriggerAlert({ condition: 'cross', price: 50, active: true }, 51, 49)).toBe(true);
    expect(shouldTriggerAlert({ condition: 'cross', price: 50, active: true }, 49, 51)).toBe(true);
    expect(shouldTriggerAlert({ condition: 'cross', price: 50, active: true }, 52, 51)).toBe(false);
    expect(shouldTriggerAlert({ condition: 'above', price: 50, active: false }, 100)).toBe(false);
    expect(shouldTriggerAlert({ condition: 'rsi_above', price: 70, active: true }, 100, undefined, 72)).toBe(true);
    expect(shouldTriggerAlert({ condition: 'rsi_below', price: 30, active: true }, 100, undefined, 28)).toBe(true);
  });
});
