export type Timeframe =
  | '1m'
  | '3m'
  | '5m'
  | '15m'
  | '30m'
  | '1h'
  | '2h'
  | '4h'
  | '12h'
  | '1d'
  | '1w'
  | '1M'
  | '1y';

export const TIMEFRAMES: readonly Timeframe[] = [
  '1m',
  '3m',
  '5m',
  '15m',
  '30m',
  '1h',
  '2h',
  '4h',
  '12h',
  '1d',
  '1w',
  '1M',
  '1y',
] as const;

export const TIMEFRAME_SECONDS: Record<Timeframe, number> = {
  '1m': 60,
  '3m': 180,
  '5m': 300,
  '15m': 900,
  '30m': 1800,
  '1h': 3600,
  '2h': 7200,
  '4h': 14400,
  '12h': 43200,
  '1d': 86400,
  '1w': 604800,
  '1M': 2592000,
  '1y': 31536000,
};

export type ChartType = 'candles' | 'hollow' | 'line' | 'heikin-ashi' | 'area' | 'bars';

export type PriceScaleMode = 'normal' | 'log' | 'percent';

export type ThemeMode = 'dark' | 'light';

export interface Candle {
  /** UTC seconds at candle open */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SymbolInfo {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  status: string;
  provider: string;
  displayName?: string;
  category?: 'crypto' | 'commodity' | 'index' | 'forex';
  pricePrecision?: number;
}

export interface Ticker24h {
  symbol: string;
  lastPrice: number;
  priceChange: number;
  priceChangePercent: number;
  highPrice?: number;
  lowPrice?: number;
  volume?: number;
}

export type IndicatorType = 'rsi' | 'ema' | 'sma' | 'macd' | 'bb' | 'vwap' | 'atr';

export interface IndicatorConfig {
  id: string;
  type: IndicatorType;
  enabled: boolean;
  length: number;
  color: string;
  lineWidth: number;
  params?: Record<string, number>;
}

export interface SessionConfig {
  id: 'asia' | 'london' | 'newyork';
  name: string;
  enabled: boolean;
  startHourUtc: number;
  endHourUtc: number;
  color: string;
  showHighLow: boolean;
}

export type DrawingType =
  | 'trendline'
  | 'ray'
  | 'extended_line'
  | 'hline'
  | 'hray'
  | 'vline'
  | 'cross_line'
  | 'parallel_channel'
  | 'rectangle'
  | 'ellipse'
  | 'triangle'
  | 'arrow'
  | 'fibonacci'
  | 'long_position'
  | 'short_position'
  | 'brush'
  | 'highlighter'
  | 'text'
  | 'callout'
  | 'price_label'
  | 'measure';

export type LineStrokeStyle = 'solid' | 'dashed' | 'dotted';

export interface DrawingStyle {
  color: string;
  lineWidth: number;
  lineStyle?: LineStrokeStyle;
  fillColor?: string;
  fillOpacity?: number;
  tpColor?: string;
  slColor?: string;
  text?: string;
  fontSize?: number;
  showBackground?: boolean;
  extendLeft?: boolean;
  extendRight?: boolean;
  showMidline?: boolean;
  showBorder?: boolean;
  showPriceLabel?: boolean;
  showStats?: boolean;
  fibLevels?: number[];
  fibReverse?: boolean;
  accountSize?: number;
  riskPercent?: number;
  locked?: boolean;
}

export interface Settings {
  theme: ThemeMode;
  liquidGlass: boolean;
  chartType: ChartType;
  priceScaleMode: PriceScaleMode;
  upColor: string;
  downColor: string;
  showGrid: boolean;
  showVolume: boolean;
  sessionsEnabled: boolean;
  showCalendarMarkers: boolean;
  sessions: SessionConfig[];
  timezone: string;
  timeFormat: '12h' | '24h';
  magnetMode: boolean;
  favoriteTools: DrawingType[];
  favoriteTimeframes: Timeframe[];
  toolDefaults?: Partial<Record<DrawingType, Partial<DrawingStyle>>>;
  indicators: IndicatorConfig[];
}

export interface WatchlistItem {
  id: string;
  watchlistId: string;
  symbol: string;
  position: number;
}

export interface Watchlist {
  id: string;
  name: string;
  position: number;
  items: WatchlistItem[];
}

export interface DrawingPoint {
  time: number;
  price: number;
}

export interface Drawing {
  id: string;
  symbol: string;
  type: DrawingType;
  points: DrawingPoint[];
  style: DrawingStyle;
  createdAt?: number;
}

export interface LayoutConfig {
  chartType: ChartType;
  priceScaleMode: PriceScaleMode;
  showGrid: boolean;
  showVolume: boolean;
  sessionsEnabled: boolean;
  timezone: string;
  indicators: IndicatorConfig[];
  drawings?: Drawing[];
}

export interface Layout {
  id: string;
  name: string;
  symbol: string;
  tf: Timeframe;
  config: LayoutConfig;
  createdAt: number;
}

export type AlertCondition = 'above' | 'below' | 'cross' | 'rsi_above' | 'rsi_below';

export interface Alert {
  id: string;
  symbol: string;
  condition: AlertCondition;
  price: number;
  active: boolean;
  triggeredAt: number | null;
  message: string;
  createdAt?: number;
}

export interface EconomicEvent {
  id: string;
  title: string;
  country: string;
  date: string;
  timestamp: number;
  impact: 'High' | 'Medium' | 'Low' | 'Holiday';
  forecast: string;
  previous: string;
  actual?: string;
}

export interface NewsItem {
  id: string;
  title: string;
  link: string;
  pubDate: string;
  timestamp: number;
  source: string;
  category: string;
}

export interface BacktestTrade {
  id: string;
  symbol: string;
  tf: Timeframe;
  side: 'long' | 'short';
  entryTime: number;
  entryPrice: number;
  exitTime?: number;
  exitPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
  qty: number;
  status: 'open' | 'closed' | 'stopped' | 'target';
  pnl: number;
  pnlPct: number;
}

export type ConnectionState = 'connected' | 'reconnecting' | 'disconnected';

export type ClientWsMessage =
  | { op: 'sub'; symbol: string; tf: Timeframe }
  | { op: 'unsub'; symbol: string; tf: Timeframe }
  | { op: 'sub_ticker'; symbols: string[] }
  | { op: 'ping' };

export type ServerWsMessage =
  | { type: 'candle'; symbol: string; tf: Timeframe; candle: Candle }
  | { type: 'candles_sync'; symbol: string; tf: Timeframe; candles: Candle[] }
  | { type: 'ticker'; ticker: Ticker24h }
  | { type: 'alert'; id: string; symbol: string; price: number; condition: AlertCondition; message: string; triggeredAt: number }
  | { type: 'status'; state: ConnectionState; endpoint?: string; message?: string }
  | { type: 'pong' };
