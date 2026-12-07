import WebSocket from 'ws';
import type {
  Candle,
  SymbolInfo,
  Ticker24h,
  Timeframe,
} from '@view-trade/shared';
import type { MarketDataAdapter, SubscriptionHandlers } from './types.js';

const REST_ENDPOINTS = [
  'https://api.binance.com',
  'https://api1.binance.com',
  'https://api2.binance.com',
  'https://data-api.binance.vision',
];

const WS_ENDPOINTS = [
  'wss://stream.binance.com:9443/ws',
  'wss://stream.binance.com:443/ws',
  'wss://data-stream.binance.vision/ws',
];

interface BinanceExchangeInfoResponse {
  symbols: Array<{
    symbol: string;
    baseAsset: string;
    quoteAsset: string;
    status: string;
    isSpotTradingAllowed?: boolean;
    filters?: Array<{
      filterType: string;
      tickSize?: string;
    }>;
  }>;
}

interface BinanceKlineMessage {
  e?: string;
  s?: string;
  k?: {
    t: number;
    o: string;
    h: string;
    l: string;
    c: string;
    v: string;
    x: boolean;
  };
}

interface BinanceMiniTickerMessage {
  e?: string;
  s: string;
  c: string;
  o: string;
  h: string;
  l: string;
  v: string;
}

type RawKline = [
  number, // open time ms
  string, // open
  string, // high
  string, // low
  string, // close
  string, // volume
  ...unknown[],
];

function parseTickPrecision(tickSize?: string): number {
  if (!tickSize) return 2;
  const trimmed = tickSize.replace(/0+$/, '');
  const dotIdx = trimmed.indexOf('.');
  if (dotIdx === -1) return 0;
  return trimmed.length - dotIdx - 1;
}

function mapRawKline(k: RawKline): Candle {
  return {
    time: Math.floor(k[0] / 1000),
    open: Number(k[1]),
    high: Number(k[2]),
    low: Number(k[3]),
    close: Number(k[4]),
    volume: Number(k[5]),
  };
}

export class BinanceAdapter implements MarketDataAdapter {
  readonly name = 'binance';
  private restIdx = 0;
  private symbolsCache: SymbolInfo[] = [];
  private symbolsFetchedAt = 0;
  private symbolsInFlight: Promise<SymbolInfo[]> | null = null;
  private readonly symbolsCacheTtlMs = 15 * 60 * 1000;

  private async fetchWithFallback<T>(pathAndQuery: string): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt < REST_ENDPOINTS.length; attempt++) {
      const idx = (this.restIdx + attempt) % REST_ENDPOINTS.length;
      const base = REST_ENDPOINTS[idx]!;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(`${base}${pathAndQuery}`, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        clearTimeout(timeout);
        if (!res.ok) {
          const text = await res.text().catch(() => '');
          // 400-level invalid symbol errors shouldn't trigger endpoint rotation
          if (res.status >= 400 && res.status < 429) {
            throw new Error(`Binance API error (${res.status}): ${text}`);
          }
          lastError = new Error(`HTTP ${res.status} from ${base}: ${text}`);
          continue;
        }
        this.restIdx = idx;
        return (await res.json()) as T;
      } catch (err) {
        clearTimeout(timeout);
        lastError = err;
        // If it's a 4xx invalid symbol error, rethrow immediately
        if (err instanceof Error && err.message.startsWith('Binance API error (4')) {
          throw err;
        }
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error('All Binance REST endpoints failed');
  }

  private async loadExchangeInfo(): Promise<SymbolInfo[]> {
    const now = Date.now();
    if (
      this.symbolsCache.length > 0 &&
      now - this.symbolsFetchedAt < this.symbolsCacheTtlMs
    ) {
      return this.symbolsCache;
    }
    if (this.symbolsInFlight) {
      return this.symbolsInFlight;
    }

    this.symbolsInFlight = (async () => {
      try {
        const data = await this.fetchWithFallback<BinanceExchangeInfoResponse>(
          '/api/v3/exchangeInfo',
        );
        const list: SymbolInfo[] = data.symbols
          .filter((s) => s.status === 'TRADING')
          .map((s) => {
            const priceFilter = s.filters?.find(
              (f) => f.filterType === 'PRICE_FILTER',
            );
            return {
              symbol: s.symbol,
              baseAsset: s.baseAsset,
              quoteAsset: s.quoteAsset,
              status: s.status,
              provider: this.name,
              pricePrecision: parseTickPrecision(priceFilter?.tickSize),
            };
          });
        this.symbolsCache = list;
        this.symbolsFetchedAt = Date.now();
        return list;
      } finally {
        this.symbolsInFlight = null;
      }
    })();

    return this.symbolsInFlight;
  }

  async searchSymbols(query: string, limit = 30): Promise<SymbolInfo[]> {
    const all = await this.loadExchangeInfo();
    const q = query.trim().toUpperCase();
    if (!q) {
      // Prioritize major USDT pairs first
      const preferred = all.filter((s) => s.quoteAsset === 'USDT');
      return preferred.slice(0, limit);
    }

    const exact: SymbolInfo[] = [];
    const prefix: SymbolInfo[] = [];
    const contains: SymbolInfo[] = [];

    for (const s of all) {
      if (s.symbol === q) {
        exact.push(s);
      } else if (s.symbol.startsWith(q) || s.baseAsset.startsWith(q)) {
        prefix.push(s);
      } else if (s.symbol.includes(q) || s.baseAsset.includes(q)) {
        contains.push(s);
      }
    }

    return [...exact, ...prefix, ...contains].slice(0, limit);
  }

  async validateSymbol(symbol: string): Promise<SymbolInfo | null> {
    const clean = symbol.trim().toUpperCase();
    if (!/^[A-Z0-9]{2,20}$/.test(clean)) return null;
    try {
      const all = await this.loadExchangeInfo();
      return all.find((s) => s.symbol === clean) ?? null;
    } catch {
      return null;
    }
  }

  async getCandles(
    symbol: string,
    tf: Timeframe,
    limit: number,
    before?: number,
  ): Promise<Candle[]> {
    const cleanSymbol = symbol.trim().toUpperCase();
    if (tf === '1y') {
      const monthly = await this.getCandles(cleanSymbol, '1M', Math.min(limit * 12, 1000), before);
      const byYear = new Map<number, Candle>();
      for (const c of monthly) {
        const yearOpenSec = Math.floor(
          Date.UTC(new Date(c.time * 1000).getUTCFullYear(), 0, 1) / 1000,
        );
        const existing = byYear.get(yearOpenSec);
        if (!existing) {
          byYear.set(yearOpenSec, {
            time: yearOpenSec,
            open: c.open,
            high: c.high,
            low: c.low,
            close: c.close,
            volume: c.volume,
          });
        } else {
          existing.high = Math.max(existing.high, c.high);
          existing.low = Math.min(existing.low, c.low);
          existing.close = c.close;
          existing.volume += c.volume;
        }
      }
      return Array.from(byYear.values()).sort((a, b) => a.time - b.time).slice(-limit);
    }

    const targetLimit = Math.min(Math.max(limit, 1), 5000);
    const collected: Candle[] = [];
    let endTimeMs = before !== undefined ? before * 1000 - 1 : undefined;

    while (collected.length < targetLimit) {
      const batchSize = Math.min(1000, targetLimit - collected.length);
      const params = new URLSearchParams({
        symbol: cleanSymbol,
        interval: tf,
        limit: String(batchSize),
      });
      if (endTimeMs !== undefined) {
        params.set('endTime', String(endTimeMs));
      }
      const raw = await this.fetchWithFallback<RawKline[]>(
        `/api/v3/klines?${params.toString()}`,
      );
      if (!raw || raw.length === 0) break;

      const batch = raw.map(mapRawKline);
      collected.unshift(...batch);

      if (raw.length < batchSize) break;
      const earliestMs = raw[0]![0];
      endTimeMs = earliestMs - 1;
    }

    // Deduplicate & ensure ascending order by time
    const seen = new Map<number, Candle>();
    for (const c of collected) {
      seen.set(c.time, c);
    }
    return Array.from(seen.values()).sort((a, b) => a.time - b.time);
  }

  async getTickers(symbols: string[]): Promise<Ticker24h[]> {
    if (symbols.length === 0) return [];
    const clean = symbols.map((s) => s.trim().toUpperCase());
    const param = encodeURIComponent(JSON.stringify(clean));
    interface RawTicker {
      symbol: string;
      lastPrice: string;
      priceChange: string;
      priceChangePercent: string;
      highPrice: string;
      lowPrice: string;
      volume: string;
    }
    try {
      const rows = await this.fetchWithFallback<RawTicker[]>(
        `/api/v3/ticker/24hr?symbols=${param}`,
      );
      return rows.map((r) => ({
        symbol: r.symbol,
        lastPrice: Number(r.lastPrice),
        priceChange: Number(r.priceChange),
        priceChangePercent: Number(r.priceChangePercent),
        highPrice: Number(r.highPrice),
        lowPrice: Number(r.lowPrice),
        volume: Number(r.volume),
      }));
    } catch {
      // Fallback: fetch individually if batch query rejects an invalid symbol
      const results: Ticker24h[] = [];
      for (const sym of clean) {
        try {
          const r = await this.fetchWithFallback<RawTicker>(
            `/api/v3/ticker/24hr?symbol=${encodeURIComponent(sym)}`,
          );
          results.push({
            symbol: r.symbol,
            lastPrice: Number(r.lastPrice),
            priceChange: Number(r.priceChange),
            priceChangePercent: Number(r.priceChangePercent),
            highPrice: Number(r.highPrice),
            lowPrice: Number(r.lowPrice),
            volume: Number(r.volume),
          });
        } catch {
          // Skip unknown symbol
        }
      }
      return results;
    }
  }

  subscribe(
    symbol: string,
    tf: Timeframe,
    handlers: SubscriptionHandlers,
  ): () => void {
    const cleanSymbol = symbol.trim().toLowerCase();
    const upperSymbol = symbol.trim().toUpperCase();
    const isYearly = tf === '1y';
    const upstreamTf = isYearly ? '1M' : tf;
    const streamName = `${cleanSymbol}@kline_${upstreamTf}`;
    let yearBaseCandle: Candle | null = null;

    if (isYearly) {
      void this.getCandles(upperSymbol, '1y', 2)
        .then((list) => {
          yearBaseCandle = list[list.length - 1] ?? null;
        })
        .catch(() => {});
    }

    let closed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let attempt = 0;
    let hasConnectedOnce = false;

    const connect = () => {
      if (closed) return;
      const endpoint = WS_ENDPOINTS[attempt % WS_ENDPOINTS.length]!;
      const url = `${endpoint}/${streamName}`;
      handlers.onStatus?.(
        attempt === 0 ? 'reconnecting' : 'reconnecting',
        endpoint,
      );

      ws = new WebSocket(url);

      ws.on('open', () => {
        if (closed) {
          ws?.close();
          return;
        }
        const wasReconnect = hasConnectedOnce;
        hasConnectedOnce = true;
        attempt = 0;
        handlers.onStatus?.('connected', endpoint);

        if (wasReconnect && handlers.onSync) {
          // NFR-4: re-sync last 2-3 candles after reconnect to ensure zero gaps/duplicates
          void this.getCandles(upperSymbol, tf, 3)
            .then((candles) => {
              if (!closed && candles.length > 0) {
                handlers.onSync?.(candles);
              }
            })
            .catch(() => {
              // Ignore sync errors, live stream will continue
            });
        }

        if (pingTimer) clearInterval(pingTimer);
        pingTimer = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.ping();
          }
        }, 25000);
      });

      ws.on('message', (raw) => {
        if (closed) return;
        try {
          const msg = JSON.parse(raw.toString()) as BinanceKlineMessage;
          if (msg.e === 'kline' && msg.k) {
            const rawCandle: Candle = {
              time: Math.floor(msg.k.t / 1000),
              open: Number(msg.k.o),
              high: Number(msg.k.h),
              low: Number(msg.k.l),
              close: Number(msg.k.c),
              volume: Number(msg.k.v),
            };
            if (!isYearly) {
              handlers.onCandle(rawCandle);
            } else {
              const yearOpenSec = Math.floor(
                Date.UTC(new Date(rawCandle.time * 1000).getUTCFullYear(), 0, 1) / 1000,
              );
              if (!yearBaseCandle || yearBaseCandle.time !== yearOpenSec) {
                yearBaseCandle = { ...rawCandle, time: yearOpenSec };
              } else {
                yearBaseCandle = {
                  time: yearOpenSec,
                  open: yearBaseCandle.open,
                  high: Math.max(yearBaseCandle.high, rawCandle.high),
                  low: Math.min(yearBaseCandle.low, rawCandle.low),
                  close: rawCandle.close,
                  volume: yearBaseCandle.volume,
                };
              }
              handlers.onCandle(yearBaseCandle);
            }
          }
        } catch {
          // Ignore malformed frame
        }
      });

      const scheduleReconnect = () => {
        if (pingTimer) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
        if (closed) return;
        attempt += 1;
        // NFR-4: reconnect within 5s (1s -> 2s -> 4s capped at 4.5s)
        const delayMs = Math.min(1000 * Math.pow(2, attempt - 1), 4500);
        handlers.onStatus?.('reconnecting', endpoint);
        reconnectTimer = setTimeout(connect, delayMs);
      };

      ws.on('close', scheduleReconnect);
      ws.on('error', () => {
        // 'close' event follows 'error' in ws, or we ensure cleanup
        try {
          ws?.terminate();
        } catch {
          // ignore
        }
      });
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pingTimer) clearInterval(pingTimer);
      if (ws) {
        ws.removeAllListeners('open');
        ws.removeAllListeners('message');
        ws.removeAllListeners('close');
        ws.on('error', () => {});
        try {
          if (ws.readyState === WebSocket.OPEN) {
            ws.close();
          } else {
            ws.terminate();
          }
        } catch {
          // ignore
        }
        ws = null;
      }
    };
  }

  subscribeTicker(
    symbol: string,
    onTicker: (ticker: Ticker24h) => void,
  ): () => void {
    const cleanSymbol = symbol.trim().toLowerCase();
    const streamName = `${cleanSymbol}@miniTicker`;

    let closed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const connect = () => {
      if (closed) return;
      const endpoint = WS_ENDPOINTS[attempt % WS_ENDPOINTS.length]!;
      ws = new WebSocket(`${endpoint}/${streamName}`);

      ws.on('open', () => {
        attempt = 0;
      });

      ws.on('message', (raw) => {
        if (closed) return;
        try {
          const msg = JSON.parse(raw.toString()) as BinanceMiniTickerMessage;
          if (msg.e === '24hrMiniTicker') {
            const close = Number(msg.c);
            const open = Number(msg.o);
            const change = close - open;
            const pct = open > 0 ? (change / open) * 100 : 0;
            onTicker({
              symbol: msg.s,
              lastPrice: close,
              priceChange: change,
              priceChangePercent: pct,
              highPrice: Number(msg.h),
              lowPrice: Number(msg.l),
              volume: Number(msg.v),
            });
          }
        } catch {
          // ignore
        }
      });

      const scheduleReconnect = () => {
        if (closed) return;
        attempt += 1;
        const delayMs = Math.min(1000 * Math.pow(2, attempt - 1), 4500);
        reconnectTimer = setTimeout(connect, delayMs);
      };

      ws.on('close', scheduleReconnect);
      ws.on('error', () => {
        try {
          ws?.terminate();
        } catch {
          // ignore
        }
      });
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) {
        ws.removeAllListeners('open');
        ws.removeAllListeners('message');
        ws.removeAllListeners('close');
        ws.on('error', () => {});
        try {
          if (ws.readyState === WebSocket.OPEN) {
            ws.close();
          } else {
            ws.terminate();
          }
        } catch {
          // ignore
        }
        ws = null;
      }
    };
  }
}
