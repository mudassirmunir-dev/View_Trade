import type {
  DrawingType,
  IndicatorConfig,
  SessionConfig,
  Settings,
  Timeframe,
} from './types.js';

export const DEFAULT_SESSIONS: SessionConfig[] = [
  {
    id: 'asia',
    name: 'Asia',
    enabled: true,
    startHourUtc: 0,
    endHourUtc: 7,
    color: 'rgba(41, 98, 255, 0.09)',
    showHighLow: false,
  },
  {
    id: 'london',
    name: 'London',
    enabled: true,
    startHourUtc: 7,
    endHourUtc: 13,
    color: 'rgba(38, 166, 154, 0.09)',
    showHighLow: false,
  },
  {
    id: 'newyork',
    name: 'New York',
    enabled: true,
    startHourUtc: 13,
    endHourUtc: 21,
    color: 'rgba(245, 158, 11, 0.09)',
    showHighLow: false,
  },
];

export const DEFAULT_INDICATORS: IndicatorConfig[] = [
  {
    id: 'ema-20',
    type: 'ema',
    enabled: true,
    length: 20,
    color: '#2962ff',
    lineWidth: 2,
  },
  {
    id: 'ema-50',
    type: 'ema',
    enabled: true,
    length: 50,
    color: '#f59e0b',
    lineWidth: 2,
  },
  {
    id: 'rsi-14',
    type: 'rsi',
    enabled: true,
    length: 14,
    color: '#a855f7',
    lineWidth: 2,
  },
];

export const DEFAULT_FAVORITE_TOOLS: DrawingType[] = [
  'trendline',
  'hline',
  'rectangle',
  'fibonacci',
  'long_position',
  'measure',
];

export const DEFAULT_FAVORITE_TIMEFRAMES: Timeframe[] = [
  '1m',
  '5m',
  '15m',
  '1h',
  '4h',
  '1d',
  '1w',
  '1M',
  '1y',
];

export const DEFAULT_TOOL_DEFAULTS: Partial<Record<string, Record<string, unknown>>> = {
  trendline: { lineStyle: 'solid', extendLeft: false, extendRight: false, showStats: false },
  ray: { lineStyle: 'solid', extendRight: true, showStats: false },
  extended_line: { lineStyle: 'solid', extendLeft: true, extendRight: true, showStats: false },
  hline: { lineStyle: 'solid', showPriceLabel: true, text: '' },
  hray: { lineStyle: 'solid', showPriceLabel: true, text: '' },
  vline: { lineStyle: 'dashed', showPriceLabel: true },
  cross_line: { lineStyle: 'dashed', showPriceLabel: true },
  parallel_channel: { lineStyle: 'solid', fillOpacity: 0.14, showMidline: true, extendLeft: false, extendRight: false },
  rectangle: { lineStyle: 'solid', fillOpacity: 0.16, showMidline: false, showBorder: true, extendRight: false, text: '' },
  ellipse: { lineStyle: 'solid', fillOpacity: 0.14, showBorder: true },
  triangle: { lineStyle: 'solid', fillOpacity: 0.14, showBorder: true },
  arrow: { lineStyle: 'solid' },
  fibonacci: {
    lineStyle: 'dashed',
    fillOpacity: 0.06,
    showPriceLabel: true,
    fibLevels: [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1],
    fibReverse: false,
  },
  long_position: { accountSize: 10000, riskPercent: 1 },
  short_position: { accountSize: 10000, riskPercent: 1 },
  brush: { lineStyle: 'solid' },
  highlighter: { lineStyle: 'solid', lineWidth: 10, fillOpacity: 0.35 },
  text: { fontSize: 13, showBackground: true, text: 'Note' },
  callout: { fontSize: 12, showBackground: true, text: 'Callout' },
  price_label: { fontSize: 11, showBackground: true },
  measure: { lineStyle: 'solid' },
};

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  liquidGlass: true,
  chartType: 'candles',
  priceScaleMode: 'normal',
  upColor: '#26a69a',
  downColor: '#ef5350',
  showGrid: true,
  showVolume: true,
  sessionsEnabled: true,
  showCalendarMarkers: true,
  sessions: DEFAULT_SESSIONS,
  timezone: 'Asia/Karachi',
  timeFormat: '12h',
  magnetMode: false,
  favoriteTools: DEFAULT_FAVORITE_TOOLS,
  favoriteTimeframes: DEFAULT_FAVORITE_TIMEFRAMES,
  toolDefaults: DEFAULT_TOOL_DEFAULTS,
  indicators: DEFAULT_INDICATORS,
};

export const DEFAULT_WATCHLIST_SYMBOLS = [
  'BTCUSDT',
  'ETHUSDT',
  'SOLUSDT',
  'BNBUSDT',
  'XRPUSDT',
  'ADAUSDT',
];

export const MACRO_WATCHLIST_SYMBOLS = [
  'XAUUSD',
  'NAS100',
  'US500',
  'USOIL',
  'EURUSD',
  'GBPUSD',
  'USDJPY',
  'DXY',
];
