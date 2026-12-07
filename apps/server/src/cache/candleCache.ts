import type { Candle, Timeframe } from '@view-trade/shared';

interface CacheEntry {
  candles: Candle[];
  updatedAt: number;
}

export class CandleCache {
  private readonly store = new Map<string, CacheEntry>();
  private readonly ttlMs = 30_000;
  private readonly maxCandlesPerKey = 5000;

  private key(symbol: string, tf: Timeframe): string {
    return `${symbol.toUpperCase()}:${tf}`;
  }

  getLatest(symbol: string, tf: Timeframe, limit: number): Candle[] | null {
    const entry = this.store.get(this.key(symbol, tf));
    if (!entry) return null;
    if (Date.now() - entry.updatedAt > this.ttlMs) return null;
    if (entry.candles.length < limit) return null;
    return entry.candles.slice(-limit);
  }

  setHistory(symbol: string, tf: Timeframe, candles: Candle[]): void {
    const k = this.key(symbol, tf);
    const existing = this.store.get(k);
    const merged = new Map<number, Candle>();
    if (existing) {
      for (const c of existing.candles) merged.set(c.time, c);
    }
    for (const c of candles) merged.set(c.time, c);
    const sorted = Array.from(merged.values())
      .sort((a, b) => a.time - b.time)
      .slice(-this.maxCandlesPerKey);
    this.store.set(k, { candles: sorted, updatedAt: Date.now() });
  }

  upsertCandle(symbol: string, tf: Timeframe, candle: Candle): void {
    const k = this.key(symbol, tf);
    const entry = this.store.get(k);
    if (!entry) {
      this.store.set(k, { candles: [candle], updatedAt: Date.now() });
      return;
    }
    const arr = entry.candles;
    const last = arr[arr.length - 1];
    if (last && last.time === candle.time) {
      arr[arr.length - 1] = candle;
    } else if (!last || candle.time > last.time) {
      arr.push(candle);
      if (arr.length > this.maxCandlesPerKey) {
        arr.shift();
      }
    } else {
      const idx = arr.findIndex((c) => c.time === candle.time);
      if (idx !== -1) {
        arr[idx] = candle;
      }
    }
    entry.updatedAt = Date.now();
  }
}
