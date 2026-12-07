import {
  alignTimestampToTimeframe,
  type Candle,
  type SymbolInfo,
  type Ticker24h,
  type Timeframe,
} from '@view-trade/shared';
import type { MarketDataAdapter, SubscriptionHandlers } from './types.js';

export interface MacroInstrument extends SymbolInfo {
  yahooTicker: string;
  swissquotePair?: string;
}

export const MACRO_INSTRUMENTS: MacroInstrument[] = [
  {
    symbol: 'XAUUSD',
    yahooTicker: 'GC=F',
    swissquotePair: 'XAU/USD',
    baseAsset: 'XAU',
    quoteAsset: 'USD',
    displayName: 'Gold Commodity CFD (XAU/USD • OANDA)',
    category: 'commodity',
    status: 'TRADING',
    provider: 'oanda-cfd',
    pricePrecision: 2,
  },
  {
    symbol: 'GOLD_FUT',
    yahooTicker: 'GC=F',
    baseAsset: 'GC=F',
    quoteAsset: 'USD',
    displayName: 'Gold COMEX Futures (GC=F)',
    category: 'commodity',
    status: 'TRADING',
    provider: 'yahoo',
    pricePrecision: 2,
  },
  {
    symbol: 'XAGUSD',
    yahooTicker: 'SI=F',
    swissquotePair: 'XAG/USD',
    baseAsset: 'XAG',
    quoteAsset: 'USD',
    displayName: 'Silver Spot (XAG/USD • Spot Feed)',
    category: 'commodity',
    status: 'TRADING',
    provider: 'spot',
    pricePrecision: 3,
  },
  {
    symbol: 'NAS100',
    yahooTicker: 'NQ=F',
    baseAsset: 'NAS100',
    quoteAsset: 'USD',
    displayName: 'Nasdaq 100 E-Mini Futures',
    category: 'index',
    status: 'TRADING',
    provider: 'yahoo',
    pricePrecision: 2,
  },
  {
    symbol: 'NDX',
    yahooTicker: '^NDX',
    baseAsset: 'NDX',
    quoteAsset: 'USD',
    displayName: 'Nasdaq 100 Index',
    category: 'index',
    status: 'TRADING',
    provider: 'yahoo',
    pricePrecision: 2,
  },
  {
    symbol: 'US500',
    yahooTicker: 'ES=F',
    baseAsset: 'US500',
    quoteAsset: 'USD',
    displayName: 'S&P 500 E-Mini Futures',
    category: 'index',
    status: 'TRADING',
    provider: 'yahoo',
    pricePrecision: 2,
  },
  {
    symbol: 'US30',
    yahooTicker: 'YM=F',
    baseAsset: 'US30',
    quoteAsset: 'USD',
    displayName: 'Dow Jones 30 Futures',
    category: 'index',
    status: 'TRADING',
    provider: 'yahoo',
    pricePrecision: 2,
  },
  {
    symbol: 'USOIL',
    yahooTicker: 'CL=F',
    baseAsset: 'WTI',
    quoteAsset: 'USD',
    displayName: 'WTI Crude Oil Futures',
    category: 'commodity',
    status: 'TRADING',
    provider: 'yahoo',
    pricePrecision: 2,
  },
  {
    symbol: 'EURUSD',
    yahooTicker: 'EURUSD=X',
    baseAsset: 'EUR',
    quoteAsset: 'USD',
    displayName: 'Euro / US Dollar',
    category: 'forex',
    status: 'TRADING',
    provider: 'yahoo',
    pricePrecision: 5,
  },
  {
    symbol: 'GBPUSD',
    yahooTicker: 'GBPUSD=X',
    baseAsset: 'GBP',
    quoteAsset: 'USD',
    displayName: 'British Pound / US Dollar',
    category: 'forex',
    status: 'TRADING',
    provider: 'yahoo',
    pricePrecision: 5,
  },
  {
    symbol: 'USDJPY',
    yahooTicker: 'USDJPY=X',
    baseAsset: 'USD',
    quoteAsset: 'JPY',
    displayName: 'US Dollar / Japanese Yen',
    category: 'forex',
    status: 'TRADING',
    provider: 'yahoo',
    pricePrecision: 3,
  },
  {
    symbol: 'AUDUSD',
    yahooTicker: 'AUDUSD=X',
    baseAsset: 'AUD',
    quoteAsset: 'USD',
    displayName: 'Australian Dollar / US Dollar',
    category: 'forex',
    status: 'TRADING',
    provider: 'yahoo',
    pricePrecision: 5,
  },
  {
    symbol: 'DXY',
    yahooTicker: 'DX-Y.NYB',
    baseAsset: 'DXY',
    quoteAsset: 'USD',
    displayName: 'US Dollar Index',
    category: 'forex',
    status: 'TRADING',
    provider: 'yahoo',
    pricePrecision: 3,
  },
  {
    symbol: 'QQQ',
    yahooTicker: 'QQQ',
    baseAsset: 'QQQ',
    quoteAsset: 'USD',
    displayName: 'Invesco QQQ Trust (Nasdaq 100 ETF)',
    category: 'index',
    status: 'TRADING',
    provider: 'yahoo',
    pricePrecision: 2,
  },
  {
    symbol: 'SPY',
    yahooTicker: 'SPY',
    baseAsset: 'SPY',
    quoteAsset: 'USD',
    displayName: 'SPDR S&P 500 ETF',
    category: 'index',
    status: 'TRADING',
    provider: 'yahoo',
    pricePrecision: 2,
  },
  {
    symbol: 'NVDA',
    yahooTicker: 'NVDA',
    baseAsset: 'NVDA',
    quoteAsset: 'USD',
    displayName: 'NVIDIA Corporation',
    category: 'index',
    status: 'TRADING',
    provider: 'yahoo',
    pricePrecision: 2,
  },
  {
    symbol: 'AAPL',
    yahooTicker: 'AAPL',
    baseAsset: 'AAPL',
    quoteAsset: 'USD',
    displayName: 'Apple Inc.',
    category: 'index',
    status: 'TRADING',
    provider: 'yahoo',
    pricePrecision: 2,
  },
];

const INSTRUMENT_MAP = new Map<string, MacroInstrument>(
  MACRO_INSTRUMENTS.map((m) => [m.symbol, m]),
);

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      meta?: {
        symbol?: string;
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        previousClose?: number;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          close?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
      };
    }>;
    error?: { description?: string };
  };
}

function normalizeCandlesToTimeframe(candles: Candle[], tf: Timeframe): Candle[] {
  if (candles.length === 0) return [];
  const buckets = new Map<number, Candle>();

  for (const c of candles) {
    const key = alignTimestampToTimeframe(c.time, tf);
    const existing = buckets.get(key);
    if (!existing) {
      buckets.set(key, {
        time: key,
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

  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

function mapTimeframeToYahoo(tf: Timeframe): {
  interval: string;
  range: string;
  aggregateSec?: number;
  yearly?: boolean;
} {
  switch (tf) {
    case '1m':
      return { interval: '1m', range: '7d' };
    case '3m':
      return { interval: '1m', range: '7d', aggregateSec: 180 };
    case '5m':
      return { interval: '5m', range: '60d' };
    case '15m':
      return { interval: '15m', range: '60d' };
    case '30m':
      return { interval: '30m', range: '60d' };
    case '1h':
      return { interval: '1h', range: '730d' };
    case '2h':
      return { interval: '1h', range: '730d', aggregateSec: 7200 };
    case '4h':
      return { interval: '1h', range: '730d', aggregateSec: 14400 };
    case '12h':
      return { interval: '1h', range: '730d', aggregateSec: 43200 };
    case '1d':
      return { interval: '1d', range: '10y' };
    case '1w':
      return { interval: '1wk', range: 'max' };
    case '1M':
      return { interval: '1mo', range: 'max' };
    case '1y':
      return { interval: '1mo', range: 'max', yearly: true };
  }
}

export class YahooFinanceAdapter implements MarketDataAdapter {
  readonly name = 'yahoo';

  supportsSymbol(symbol: string): boolean {
    return INSTRUMENT_MAP.has(symbol.trim().toUpperCase());
  }

  private resolveInstrument(symbol: string): MacroInstrument | undefined {
    return INSTRUMENT_MAP.get(symbol.trim().toUpperCase());
  }

  private resolveTicker(symbol: string): string {
    const upper = symbol.trim().toUpperCase();
    return INSTRUMENT_MAP.get(upper)?.yahooTicker ?? upper;
  }

  private async fetchOandaCfdQuote(): Promise<{
    close: number;
    open?: number;
    high?: number;
    low?: number;
    change?: number;
    changeAbs?: number;
  } | null> {
    try {
      const res = await fetch(
        'https://scanner.tradingview.com/symbol?symbol=OANDA%3AXAUUSD&fields=close,open,high,low,volume,change,change_abs,description,exchange',
        { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' } },
      );
      if (!res.ok) return null;
      const q = (await res.json()) as {
        close?: number;
        open?: number;
        high?: number;
        low?: number;
        change?: number;
        change_abs?: number;
      };
      if (typeof q?.close === 'number' && Number.isFinite(q.close)) {
        return {
          close: q.close,
          open: typeof q.open === 'number' ? q.open : undefined,
          high: typeof q.high === 'number' ? q.high : undefined,
          low: typeof q.low === 'number' ? q.low : undefined,
          change: typeof q.change === 'number' ? q.change : undefined,
          changeAbs: typeof q.change_abs === 'number' ? q.change_abs : undefined,
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  private async fetchSwissquoteSpotMid(pair: string): Promise<number | null> {
    try {
      const res = await fetch(
        `https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/${pair}`,
        { headers: { Accept: 'application/json' } },
      );
      if (!res.ok) return null;
      const json = (await res.json()) as Array<{
        spreadProfilePrices?: Array<{ bid?: number; ask?: number }>;
      }>;
      const quote = json?.[0]?.spreadProfilePrices?.[0];
      if (typeof quote?.bid === 'number' && typeof quote?.ask === 'number') {
        return Number(((quote.bid + quote.ask) / 2).toFixed(3));
      }
      return null;
    } catch {
      return null;
    }
  }

  private async fetchBybitGoldCandles(
    tf: Timeframe,
    limit: number,
    before?: number,
  ): Promise<Candle[]> {
    const mapTf: Record<Timeframe, { iv: string; aggregate?: Timeframe }> = {
      '1m': { iv: '1' },
      '3m': { iv: '3' },
      '5m': { iv: '5' },
      '15m': { iv: '15' },
      '30m': { iv: '30' },
      '1h': { iv: '60' },
      '2h': { iv: '120' },
      '4h': { iv: '240' },
      '12h': { iv: '720' },
      '1d': { iv: 'D' },
      '1w': { iv: 'W' },
      '1M': { iv: 'M' },
      '1y': { iv: 'M', aggregate: '1y' },
    };
    const spec = mapTf[tf];
    const params = new URLSearchParams({
      category: 'spot',
      symbol: 'XAUTUSDT',
      interval: spec.iv,
      limit: String(Math.min(1000, Math.max(limit, 10))),
    });
    if (before !== undefined) {
      params.set('end', String(before * 1000 - 1));
    }
    const res = await fetch(
      `https://api.bybit.com/v5/market/kline?${params.toString()}`,
      { headers: { Accept: 'application/json' } },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      retCode?: number;
      result?: { list?: string[][] };
    };
    const list = json?.result?.list ?? [];
    const parsed: Candle[] = list
      .map((row) => ({
        time: Math.floor(Number(row[0]) / 1000),
        open: Number(row[1]),
        high: Number(row[2]),
        low: Number(row[3]),
        close: Number(row[4]),
        volume: Number(row[5] ?? 0),
      }))
      .filter((c) => Number.isFinite(c.time) && Number.isFinite(c.close));

    const normalized = normalizeCandlesToTimeframe(parsed, tf);
    return normalized.slice(-limit);
  }

  private async fetchChart(
    yahooTicker: string,
    params: Record<string, string>,
  ): Promise<YahooChartResponse> {
    const qs = new URLSearchParams(params).toString();
    const urls = [
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooTicker)}?${qs}`,
      `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooTicker)}?${qs}`,
    ];
    let lastErr: unknown;
    for (const url of urls) {
      try {
        const res = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
            Accept: 'application/json',
          },
        });
        if (!res.ok) {
          lastErr = new Error(`Yahoo HTTP ${res.status}`);
          continue;
        }
        return (await res.json()) as YahooChartResponse;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error('Yahoo Finance unavailable');
  }

  async getCandles(
    symbol: string,
    tf: Timeframe,
    limit: number,
    before?: number,
  ): Promise<Candle[]> {
    const inst = this.resolveInstrument(symbol);

    const upper = symbol.trim().toUpperCase();
    const ticker = this.resolveTicker(symbol);
    const spec = mapTimeframeToYahoo(tf);
    const data = await this.fetchChart(ticker, {
      interval: spec.interval,
      range: spec.range,
      includePrePost: 'true',
    });

    const result = data.chart?.result?.[0];
    if (!result || !result.timestamp || !result.indicators?.quote?.[0]) {
      return [];
    }

    const ts = result.timestamp;
    const q = result.indicators.quote[0];
    const candles: Candle[] = [];

    for (let i = 0; i < ts.length; i++) {
      const t = ts[i];
      const o = q.open?.[i];
      const h = q.high?.[i];
      const l = q.low?.[i];
      const c = q.close?.[i];
      const v = q.volume?.[i] ?? 0;
      if (
        t === undefined ||
        o === null ||
        o === undefined ||
        h === null ||
        h === undefined ||
        l === null ||
        l === undefined ||
        c === null ||
        c === undefined
      ) {
        continue;
      }
      // Drop synthetic flat regularMarketTime quote dot on intraday Yahoo frames
      if (i === ts.length - 1 && t % 60 !== 0 && o === h && h === l && l === c) {
        continue;
      }
      candles.push({
        time: t,
        open: Number(o),
        high: Number(h),
        low: Number(l),
        close: Number(c),
        volume: Number(v ?? 0),
      });
    }

    let processed = normalizeCandlesToTimeframe(candles, tf);

    if (before !== undefined) {
      processed = processed.filter((c) => c.time < before);
    }

    if (inst?.swissquotePair && processed.length > 0 && before === undefined) {
      const [oandaQ, sqMid] = await Promise.all([
        upper === 'XAUUSD' ? this.fetchOandaCfdQuote() : Promise.resolve(null),
        this.fetchSwissquoteSpotMid(inst.swissquotePair),
      ]);
      const liveCfdPrice = oandaQ?.close ?? sqMid;
      const lastBar = processed[processed.length - 1]!;
      if (liveCfdPrice !== null && lastBar.close > 0) {
        const basis = liveCfdPrice - lastBar.close;
        const precision = inst.pricePrecision ?? 2;
        const round = (n: number) => Number(n.toFixed(precision));
        processed = processed.map((c) => ({
          ...c,
          open: round(c.open + basis),
          high: round(c.high + basis),
          low: round(c.low + basis),
          close: round(c.close + basis),
        }));

        // Bridge only Yahoo's ~10m delayed tail on active commodity market sessions using OANDA live close
        const nowSec = Math.floor(Date.now() / 1000);
        const lastTime = processed[processed.length - 1]!.time;
        if (upper === 'XAUUSD' && tf !== '1y' && nowSec - lastTime > 60 && nowSec - lastTime <= 1800) {
          try {
            const tailCandles = await this.fetchBybitGoldCandles(tf, 24);
            const anchor =
              tailCandles.find((b) => b.time === lastTime) ??
              tailCandles.filter((b) => b.time <= lastTime).pop();
            if (anchor) {
              const tailBasis = processed[processed.length - 1]!.close - anchor.close;
              const newerBars = tailCandles.filter((b) => b.time > lastTime);
              for (const nb of newerBars) {
                const prevClose = processed[processed.length - 1]!.close;
                const open = round(prevClose);
                const high = round(Math.max(open, nb.high + tailBasis));
                const low = round(Math.min(open, nb.low + tailBasis));
                const close = round(nb.close + tailBasis);
                processed.push({
                  time: nb.time,
                  open,
                  high,
                  low,
                  close,
                  volume: nb.volume,
                });
              }
            }
          } catch {
            // keep shifted GC=F candles
          }
          // Pin the active live bar's close cleanly to OANDA CFD quote
          const active = processed[processed.length - 1]!;
          const pinnedClose = round(liveCfdPrice);
          processed[processed.length - 1] = {
            ...active,
            high: Math.max(active.high, pinnedClose),
            low: Math.min(active.low, pinnedClose),
            close: pinnedClose,
          };
        }
      }
    }

    return processed.slice(-Math.min(limit, 5000));
  }

  async searchSymbols(query: string, limit = 30): Promise<SymbolInfo[]> {
    const q = query.trim().toUpperCase();
    if (!q) return MACRO_INSTRUMENTS.slice(0, limit);
    return MACRO_INSTRUMENTS.filter(
      (m) =>
        m.symbol.includes(q) ||
        m.baseAsset.includes(q) ||
        (m.displayName?.toUpperCase().includes(q) ?? false),
    ).slice(0, limit);
  }

  async validateSymbol(symbol: string): Promise<SymbolInfo | null> {
    const clean = symbol.trim().toUpperCase();
    return INSTRUMENT_MAP.get(clean) ?? null;
  }

  async getTickers(symbols: string[]): Promise<Ticker24h[]> {
    const results = await Promise.allSettled(
      symbols.map(async (sym) => {
        const upper = sym.trim().toUpperCase();
        if (upper === 'XAUUSD') {
          const oq = await this.fetchOandaCfdQuote();
          if (oq) {
            const pct = oq.change ?? 0;
            const chg = oq.changeAbs ?? (oq.open ? oq.close - oq.open : 0);
            return {
              symbol: 'XAUUSD',
              lastPrice: Number(oq.close.toFixed(2)),
              priceChange: Number(chg.toFixed(2)),
              priceChangePercent: Number(pct.toFixed(2)),
            } satisfies Ticker24h;
          }
        }
        const inst = this.resolveInstrument(sym);
        const ticker = this.resolveTicker(sym);
        const [data, spotMid] = await Promise.all([
          this.fetchChart(ticker, { interval: '1d', range: '5d' }),
          inst?.swissquotePair
            ? this.fetchSwissquoteSpotMid(inst.swissquotePair)
            : Promise.resolve(null),
        ]);
        const meta = data.chart?.result?.[0]?.meta;
        const quote = data.chart?.result?.[0]?.indicators?.quote?.[0];
        const closes = (quote?.close ?? []).filter((x): x is number => typeof x === 'number');
        const futLast = meta?.regularMarketPrice ?? closes[closes.length - 1];
        const futPrev =
          meta?.chartPreviousClose ??
          meta?.previousClose ??
          closes[Math.max(0, closes.length - 2)] ??
          futLast;
        if (futLast === undefined || futPrev === undefined) return null;
        const basis = spotMid !== null ? spotMid - futLast : 0;
        const lastPrice = spotMid ?? futLast;
        const prevClose = futPrev + basis;
        const change = lastPrice - prevClose;
        const pct = prevClose > 0 ? (change / prevClose) * 100 : 0;
        return {
          symbol: sym.toUpperCase(),
          lastPrice,
          priceChange: change,
          priceChangePercent: pct,
        } satisfies Ticker24h;
      }),
    );

    const out: Ticker24h[] = [];
    for (const r of results) {
      if (r.status === 'fulfilled' && r.value) out.push(r.value);
    }
    return out;
  }

  subscribe(
    symbol: string,
    tf: Timeframe,
    handlers: SubscriptionHandlers,
  ): () => void {
    const inst = this.resolveInstrument(symbol);
    if (inst?.swissquotePair) {
      const pair = inst.swissquotePair;
      const precision = inst.pricePrecision ?? 2;
      let closed = false;
      let activeCandle: Candle | null = null;
      let initialBarTime = alignTimestampToTimeframe(Math.floor(Date.now() / 1000), tf);
      let timer: ReturnType<typeof setInterval> | null = null;
      handlers.onStatus?.('connected', symbol.trim().toUpperCase() === 'XAUUSD' ? 'oanda-cfd' : 'swissquote-spot-bbo');

      const pollSpot = async () => {
        if (closed) return;
        const isGold = symbol.trim().toUpperCase() === 'XAUUSD';
        const oandaQuote = isGold ? await this.fetchOandaCfdQuote() : null;
        const mid = oandaQuote?.close ?? (await this.fetchSwissquoteSpotMid(pair));
        if (closed || mid === null) return;
        const price = Number(mid.toFixed(precision));
        const nowSec = Math.floor(Date.now() / 1000);
        const barTime = alignTimestampToTimeframe(nowSec, tf);

        if (!activeCandle) {
          activeCandle = {
            time: barTime,
            open: price,
            high: price,
            low: price,
            close: price,
            volume: 0,
          };
        } else if (barTime > initialBarTime && barTime > activeCandle.time) {
          // Only open a new candle when a genuinely new timeframe period begins while watching
          initialBarTime = barTime;
          activeCandle = {
            time: barTime,
            open: price,
            high: price,
            low: price,
            close: price,
            volume: 0,
          };
        } else {
          // Update the existing shown candle in place without spawning a phantom candle on TF switch
          activeCandle = {
            ...activeCandle,
            high: Math.max(activeCandle.high, price),
            low: Math.min(activeCandle.low, price),
            close: price,
          };
        }
        handlers.onStatus?.('connected', symbol.trim().toUpperCase() === 'XAUUSD' ? 'oanda-cfd' : 'swissquote-spot-bbo');
        handlers.onCandle(activeCandle);
      };

      // Seed activeCandle from aligned history BEFORE emitting live spot ticks
      void this.getCandles(symbol, tf, 2)
        .then((list) => {
          if (!closed && list.length > 0) {
            activeCandle = { ...list[list.length - 1]! };
            initialBarTime = Math.max(
              initialBarTime,
              alignTimestampToTimeframe(Math.floor(Date.now() / 1000), tf),
            );
          }
        })
        .catch(() => {})
        .finally(() => {
          if (closed) return;
          void pollSpot();
          timer = setInterval(() => void pollSpot(), 1500);
        });

      return () => {
        closed = true;
        if (timer) clearInterval(timer);
      };
    }

    let closed = false;
    handlers.onStatus?.('connected', 'yahoo-finance');

    const poll = async () => {
      if (closed) return;
      try {
        const candles = await this.getCandles(symbol, tf, 3);
        if (closed || candles.length === 0) return;
        const latest = candles[candles.length - 1]!;
        handlers.onStatus?.('connected', 'yahoo-finance');
        handlers.onCandle(latest);
      } catch {
        if (!closed) handlers.onStatus?.('reconnecting', 'yahoo-finance');
      }
    };

    const timer = setInterval(() => void poll(), 5000);
    void poll();

    return () => {
      closed = true;
      clearInterval(timer);
    };
  }

  subscribeTicker(
    symbol: string,
    onTicker: (ticker: Ticker24h) => void,
  ): () => void {
    let closed = false;
    const poll = async () => {
      if (closed) return;
      try {
        const list = await this.getTickers([symbol]);
        if (!closed && list[0]) onTicker(list[0]);
      } catch {
        // ignore transient poll error
      }
    };

    const inst = this.resolveInstrument(symbol);
    const intervalMs = inst?.swissquotePair ? 2500 : 6000;
    const timer = setInterval(() => void poll(), intervalMs);
    void poll();

    return () => {
      closed = true;
      clearInterval(timer);
    };
  }
}
