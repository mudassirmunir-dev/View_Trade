import type {
  Candle,
  SymbolInfo,
  Ticker24h,
  Timeframe,
} from '@view-trade/shared';
import type { MarketDataAdapter, SubscriptionHandlers } from './types.js';

const OANDA_INSTRUMENT_MAP: Record<string, string> = {
  XAUUSD: 'XAU_USD',
  XAGUSD: 'XAG_USD',
  EURUSD: 'EUR_USD',
  GBPUSD: 'GBP_USD',
  USDJPY: 'USD_JPY',
  AUDUSD: 'AUD_USD',
  NAS100: 'NAS100_USD',
  US500: 'SPX500_USD',
  US30: 'US30_USD',
};

function mapTfToOandaGranularity(tf: Timeframe): { granularity: string; aggregateYearly?: boolean } {
  switch (tf) {
    case '1m': return { granularity: 'M1' };
    case '3m': return { granularity: 'M3' };
    case '5m': return { granularity: 'M5' };
    case '15m': return { granularity: 'M15' };
    case '30m': return { granularity: 'M30' };
    case '1h': return { granularity: 'H1' };
    case '2h': return { granularity: 'H2' };
    case '4h': return { granularity: 'H4' };
    case '12h': return { granularity: 'H12' };
    case '1d': return { granularity: 'D' };
    case '1w': return { granularity: 'W' };
    case '1M': return { granularity: 'M' };
    case '1y': return { granularity: 'M', aggregateYearly: true };
  }
}

interface OandaCandlesResponse {
  candles?: Array<{
    complete: boolean;
    volume: number;
    time: string;
    mid?: { o: string; h: string; l: string; c: string };
  }>;
}

export class OandaAdapter implements MarketDataAdapter {
  readonly name = 'oanda';
  private readonly apiKey = process.env.OANDA_API_KEY?.trim() ?? '';
  private readonly baseUrl =
    process.env.OANDA_ENV === 'live'
      ? 'https://api-fxtrade.oanda.com'
      : 'https://api-fxpractice.oanda.com';

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  supportsSymbol(symbol: string): boolean {
    return this.isConfigured() && symbol.trim().toUpperCase() in OANDA_INSTRUMENT_MAP;
  }

  private toInstrument(symbol: string): string {
    return OANDA_INSTRUMENT_MAP[symbol.trim().toUpperCase()] ?? symbol.trim().toUpperCase();
  }

  async getCandles(
    symbol: string,
    tf: Timeframe,
    limit: number,
    before?: number,
  ): Promise<Candle[]> {
    const instrument = this.toInstrument(symbol);
    const { granularity, aggregateYearly } = mapTfToOandaGranularity(tf);
    const count = aggregateYearly
      ? Math.min(limit * 12, 5000)
      : Math.min(Math.max(limit, 1), 5000);

    const params = new URLSearchParams({
      granularity,
      price: 'M',
      count: String(count),
    });
    if (before !== undefined) {
      params.set('to', new Date(before * 1000 - 1000).toISOString());
    }

    const res = await fetch(
      `${this.baseUrl}/v3/instruments/${encodeURIComponent(instrument)}/candles?${params.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Accept-Datetime-Format': 'UNIX',
        },
      },
    );
    if (!res.ok) {
      throw new Error(`OANDA API error (${res.status})`);
    }
    const data = (await res.json()) as OandaCandlesResponse;
    const raw = (data.candles ?? [])
      .filter((c) => c.mid)
      .map((c) => ({
        time: Math.floor(Number(c.time)),
        open: Number(c.mid!.o),
        high: Number(c.mid!.h),
        low: Number(c.mid!.l),
        close: Number(c.mid!.c),
        volume: Number(c.volume ?? 0),
      }));

    if (!aggregateYearly) return raw;

    const byYear = new Map<number, Candle>();
    for (const c of raw) {
      const ySec = Math.floor(Date.UTC(new Date(c.time * 1000).getUTCFullYear(), 0, 1) / 1000);
      const ex = byYear.get(ySec);
      if (!ex) {
        byYear.set(ySec, { ...c, time: ySec });
      } else {
        ex.high = Math.max(ex.high, c.high);
        ex.low = Math.min(ex.low, c.low);
        ex.close = c.close;
        ex.volume += c.volume;
      }
    }
    return Array.from(byYear.values()).sort((a, b) => a.time - b.time).slice(-limit);
  }

  async searchSymbols(query: string, limit = 30): Promise<SymbolInfo[]> {
    if (!this.isConfigured()) return [];
    const q = query.trim().toUpperCase();
    return Object.keys(OANDA_INSTRUMENT_MAP)
      .filter((s) => !q || s.includes(q))
      .slice(0, limit)
      .map((symbol) => ({
        symbol,
        baseAsset: symbol.slice(0, 3),
        quoteAsset: 'USD',
        displayName: `${symbol} (OANDA)`,
        status: 'TRADING',
        provider: 'oanda',
      }));
  }

  async validateSymbol(symbol: string): Promise<SymbolInfo | null> {
    if (!this.supportsSymbol(symbol)) return null;
    const upper = symbol.trim().toUpperCase();
    return {
      symbol: upper,
      baseAsset: upper.slice(0, 3),
      quoteAsset: 'USD',
      displayName: `${upper} (OANDA)`,
      status: 'TRADING',
      provider: 'oanda',
    };
  }

  async getTickers(symbols: string[]): Promise<Ticker24h[]> {
    const out: Ticker24h[] = [];
    for (const sym of symbols) {
      try {
        const candles = await this.getCandles(sym, '1d', 2);
        const latest = candles[candles.length - 1];
        const prev = candles[candles.length - 2] ?? latest;
        if (!latest || !prev) continue;
        const change = latest.close - prev.close;
        out.push({
          symbol: sym.toUpperCase(),
          lastPrice: latest.close,
          priceChange: change,
          priceChangePercent: prev.close > 0 ? (change / prev.close) * 100 : 0,
        });
      } catch {
        // skip
      }
    }
    return out;
  }

  subscribe(
    symbol: string,
    tf: Timeframe,
    handlers: SubscriptionHandlers,
  ): () => void {
    let closed = false;
    handlers.onStatus?.('connected', 'oanda-v20');

    const poll = async () => {
      if (closed) return;
      try {
        const list = await this.getCandles(symbol, tf, 2);
        const latest = list[list.length - 1];
        if (!closed && latest) {
          handlers.onStatus?.('connected', 'oanda-v20');
          handlers.onCandle(latest);
        }
      } catch {
        if (!closed) handlers.onStatus?.('reconnecting', 'oanda-v20');
      }
    };

    const timer = setInterval(() => void poll(), 2000);
    void poll();

    return () => {
      closed = true;
      clearInterval(timer);
    };
  }

  subscribeTicker(symbol: string, onTicker: (ticker: Ticker24h) => void): () => void {
    let closed = false;
    const poll = async () => {
      if (closed) return;
      const list = await this.getTickers([symbol]);
      if (!closed && list[0]) onTicker(list[0]);
    };
    const timer = setInterval(() => void poll(), 3000);
    void poll();
    return () => {
      closed = true;
      clearInterval(timer);
    };
  }
}
