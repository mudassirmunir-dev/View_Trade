import type {
  Candle,
  SymbolInfo,
  Ticker24h,
  Timeframe,
} from '@view-trade/shared';
import type { MarketDataAdapter, SubscriptionHandlers } from './types.js';
import { BinanceAdapter } from './binance.js';
import { OandaAdapter } from './oanda.js';
import { YahooFinanceAdapter } from './yahoo.js';

export class CompositeMarketAdapter implements MarketDataAdapter {
  readonly name = 'multi-market';

  constructor(
    private readonly binance: BinanceAdapter,
    private readonly yahoo: YahooFinanceAdapter,
    private readonly oanda: OandaAdapter,
  ) {}

  private pickAdapter(symbol: string): MarketDataAdapter {
    if (this.oanda.supportsSymbol(symbol)) return this.oanda;
    if (this.yahoo.supportsSymbol(symbol)) return this.yahoo;
    return this.binance;
  }

  getCandles(
    symbol: string,
    tf: Timeframe,
    limit: number,
    before?: number,
  ): Promise<Candle[]> {
    return this.pickAdapter(symbol).getCandles(symbol, tf, limit, before);
  }

  subscribe(
    symbol: string,
    tf: Timeframe,
    handlers: SubscriptionHandlers,
  ): () => void {
    return this.pickAdapter(symbol).subscribe(symbol, tf, handlers);
  }

  async searchSymbols(query: string, limit = 30): Promise<SymbolInfo[]> {
    const [macroMatches, cryptoMatches] = await Promise.allSettled([
      this.yahoo.searchSymbols(query, Math.min(limit, 18)),
      this.binance.searchSymbols(query, limit),
    ]);

    const macro = macroMatches.status === 'fulfilled' ? macroMatches.value : [];
    const crypto =
      cryptoMatches.status === 'fulfilled'
        ? cryptoMatches.value.map((c) => ({ ...c, category: 'crypto' as const }))
        : [];

    if (!query.trim()) {
      return [...macro.slice(0, 8), ...crypto].slice(0, limit);
    }
    return [...macro, ...crypto].slice(0, limit);
  }

  async validateSymbol(symbol: string): Promise<SymbolInfo | null> {
    const oanda = await this.oanda.validateSymbol(symbol);
    if (oanda) return oanda;
    const macro = await this.yahoo.validateSymbol(symbol);
    if (macro) return macro;
    return this.binance.validateSymbol(symbol);
  }

  async getTickers(symbols: string[]): Promise<Ticker24h[]> {
    const oandaSyms: string[] = [];
    const yahooSyms: string[] = [];
    const binanceSyms: string[] = [];

    for (const s of symbols) {
      if (this.oanda.supportsSymbol(s)) oandaSyms.push(s);
      else if (this.yahoo.supportsSymbol(s)) yahooSyms.push(s);
      else binanceSyms.push(s);
    }

    const [oRes, yRes, bRes] = await Promise.allSettled([
      oandaSyms.length > 0 ? this.oanda.getTickers(oandaSyms) : Promise.resolve([]),
      yahooSyms.length > 0 ? this.yahoo.getTickers(yahooSyms) : Promise.resolve([]),
      binanceSyms.length > 0 ? this.binance.getTickers(binanceSyms) : Promise.resolve([]),
    ]);

    const out: Ticker24h[] = [];
    if (oRes.status === 'fulfilled') out.push(...oRes.value);
    if (yRes.status === 'fulfilled') out.push(...yRes.value);
    if (bRes.status === 'fulfilled') out.push(...bRes.value);
    return out;
  }

  subscribeTicker(
    symbol: string,
    onTicker: (ticker: Ticker24h) => void,
  ): () => void {
    return this.pickAdapter(symbol).subscribeTicker(symbol, onTicker);
  }
}
