import type {
  Candle,
  ConnectionState,
  SymbolInfo,
  Ticker24h,
  Timeframe,
} from '@view-trade/shared';

export interface SubscriptionHandlers {
  onCandle: (candle: Candle) => void;
  onSync?: (candles: Candle[]) => void;
  onStatus?: (state: ConnectionState, endpoint?: string, message?: string) => void;
}

export interface MarketDataAdapter {
  readonly name: string;
  getCandles(
    symbol: string,
    tf: Timeframe,
    limit: number,
    before?: number,
  ): Promise<Candle[]>;
  subscribe(
    symbol: string,
    tf: Timeframe,
    handlers: SubscriptionHandlers,
  ): () => void;
  searchSymbols(query: string, limit?: number): Promise<SymbolInfo[]>;
  validateSymbol(symbol: string): Promise<SymbolInfo | null>;
  getTickers(symbols: string[]): Promise<Ticker24h[]>;
  subscribeTicker(
    symbol: string,
    onTicker: (ticker: Ticker24h) => void,
  ): () => void;
}
