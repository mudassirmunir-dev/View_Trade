import { BinanceAdapter } from './binance.js';
import { CompositeMarketAdapter } from './composite.js';
import { OandaAdapter } from './oanda.js';
import type { MarketDataAdapter } from './types.js';
import { YahooFinanceAdapter } from './yahoo.js';

export class ProviderRegistry {
  private readonly adapters = new Map<string, MarketDataAdapter>();
  private readonly defaultAdapter: MarketDataAdapter;

  constructor() {
    const binance = new BinanceAdapter();
    const yahoo = new YahooFinanceAdapter();
    const oanda = new OandaAdapter();
    const multi = new CompositeMarketAdapter(binance, yahoo, oanda);

    this.adapters.set(binance.name, binance);
    this.adapters.set(yahoo.name, yahoo);
    this.adapters.set(oanda.name, oanda);
    this.adapters.set(multi.name, multi);
    this.defaultAdapter = multi;
  }

  getAdapter(name?: string): MarketDataAdapter {
    if (!name) return this.defaultAdapter;
    return this.adapters.get(name) ?? this.defaultAdapter;
  }
}
