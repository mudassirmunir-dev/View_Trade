import { create } from 'zustand';
import {
  DEFAULT_SETTINGS,
  DEFAULT_TOOL_DEFAULTS,
  type Alert,
  type AlertCondition,
  type BacktestTrade,
  type Candle,
  type ConnectionState,
  type Drawing,
  type DrawingStyle,
  type DrawingType,
  type EconomicEvent,
  type Layout,
  type NewsItem,
  type Settings,
  type Ticker24h,
  type Timeframe,
  type Watchlist,
} from '@view-trade/shared';
import { api, TerminalWsClient } from '../api/client.js';
import { playAlertChime, showBrowserNotification } from '../utils/sound.js';

const LOCAL_SETTINGS_KEY = 'view-trade:settings:v3';
const LOCAL_ACTIVE_SYMBOL_KEY = 'view-trade:active-symbol';
const LOCAL_ACTIVE_TF_KEY = 'view-trade:active-tf';
const LOCAL_DRAWING_PREFS_KEY = 'view-trade:drawing-prefs:v1';

interface DrawingPrefs {
  color: string;
  lineWidth: number;
  fillOpacity: number;
}

function loadDrawingPrefs(): DrawingPrefs {
  try {
    const raw = localStorage.getItem(LOCAL_DRAWING_PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<DrawingPrefs>;
      return {
        color: typeof p.color === 'string' && p.color ? p.color : '#2962ff',
        lineWidth: typeof p.lineWidth === 'number' && p.lineWidth >= 1 && p.lineWidth <= 12 ? p.lineWidth : 2,
        fillOpacity: typeof p.fillOpacity === 'number' && p.fillOpacity >= 0 && p.fillOpacity <= 1 ? p.fillOpacity : 0.16,
      };
    }
  } catch {
    // ignore
  }
  return { color: '#2962ff', lineWidth: 2, fillOpacity: 0.16 };
}

function persistDrawingPrefs(prefs: DrawingPrefs): void {
  try {
    localStorage.setItem(LOCAL_DRAWING_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

const initialDrawingPrefs = loadDrawingPrefs();

let activeSwitchSeq = 0;

export type DrawingTool = 'select' | DrawingType;
export type RightPanelTab = 'watchlist' | 'news' | 'calendar';

export interface ToastItem {
  id: string;
  title: string;
  message: string;
  variant: 'alert' | 'error' | 'info';
}

function loadInitialSettings(): Settings {
  try {
    const raw = localStorage.getItem(LOCAL_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      sessions: parsed.sessions ?? DEFAULT_SETTINGS.sessions,
      indicators: parsed.indicators ?? DEFAULT_SETTINGS.indicators,
      favoriteTools: parsed.favoriteTools ?? DEFAULT_SETTINGS.favoriteTools,
      favoriteTimeframes: parsed.favoriteTimeframes ?? DEFAULT_SETTINGS.favoriteTimeframes,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function persistLocalSettings(settings: Settings): void {
  try {
    localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export type SnapshotMode = 'copy' | 'download';
type SnapshotHandler = (mode: SnapshotMode) => Promise<void>;
let chartSnapshotHandler: SnapshotHandler | null = null;

interface TerminalState {
  symbol: string;
  tf: Timeframe;
  candles: Candle[];
  loadingCandles: boolean;
  loadingOlder: boolean;
  hasMoreHistory: boolean;
  chartError: string | null;

  tickers: Record<string, Ticker24h>;
  connectionState: ConnectionState;
  connectionEndpoint: string | null;
  wsClient: TerminalWsClient | null;

  settings: Settings;
  watchlists: Watchlist[];
  activeWatchlistId: string;
  layouts: Layout[];
  alerts: Alert[];

  // News & Forex Factory Calendar
  calendarEvents: EconomicEvent[];
  newsItems: NewsItem[];
  newsCategory: string;
  loadingIntel: boolean;
  rightPanelTab: RightPanelTab;

  // Drawings & Favorites
  drawings: Drawing[];
  drawingUndoStack: Drawing[][];
  drawingRedoStack: Drawing[][];
  activeTool: DrawingTool;
  selectedDrawingId: string | null;
  editingDrawingId: string | null;
  activeDrawingColor: string;
  activeDrawingLineWidth: number;
  activeDrawingFillOpacity: number;

  // Backtest & Bar Replay (all timeframes)
  replayActive: boolean;
  replaySelectingStart: boolean;
  replayIndex: number;
  replayPlaying: boolean;
  replaySpeed: 1 | 2 | 5 | 10;
  backtestBalance: number;
  backtestTrades: BacktestTrade[];

  // UI panels & modals
  showWatchlist: boolean;
  showDrawingBar: boolean;
  showSettings: boolean;
  showSymbolSearch: boolean;
  showIndicators: boolean;
  showLayouts: boolean;
  showAlerts: boolean;
  prefillAlertPrice: number | null;
  autoScaleRequestNonce: number;

  toasts: ToastItem[];

  // Actions
  init: () => Promise<void>;
  dispose: () => void;
  setSymbolAndTf: (symbol: string, tf?: Timeframe) => Promise<void>;
  loadOlderHistory: () => Promise<void>;
  updateSettings: (updater: Partial<Settings> | ((prev: Settings) => Settings)) => void;
  triggerAutoScale: () => void;
  registerSnapshotHandler: (handler: SnapshotHandler | null) => void;
  captureChartSnapshot: (mode?: SnapshotMode) => Promise<void>;

  // News & Calendar
  setRightPanelTab: (tab: RightPanelTab) => void;
  fetchCalendar: () => Promise<void>;
  fetchNews: (category?: string) => Promise<void>;

  // Replay & Backtest
  startReplay: (startIndex?: number) => void;
  enterReplaySelectMode: () => void;
  setReplayStartByTime: (timeSec: number) => void;
  exitReplay: () => void;
  stepReplay: (delta: number) => void;
  toggleReplayPlay: () => void;
  setReplaySpeed: (speed: 1 | 2 | 5 | 10) => void;
  openBacktestTrade: (side: 'long' | 'short', qty: number, stopLoss?: number, takeProfit?: number) => void;
  closeBacktestTrade: (id: string) => void;
  resetBacktest: () => void;

  // UI toggles
  setPanel: (
    panel:
      | 'showWatchlist'
      | 'showDrawingBar'
      | 'showSettings'
      | 'showSymbolSearch'
      | 'showIndicators'
      | 'showLayouts'
      | 'showAlerts',
    open: boolean,
  ) => void;
  openAlertsAtPrice: (price: number) => void;
  closeAllModals: () => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Watchlist actions
  setActiveWatchlistId: (id: string) => void;
  addSymbolToWatchlist: (symbol: string, watchlistId?: string) => Promise<void>;
  removeWatchlistItem: (itemId: string) => Promise<void>;
  moveWatchlistItem: (watchlistId: string, itemId: string, direction: -1 | 1) => Promise<void>;
  createWatchlist: (name: string) => Promise<void>;
  deleteWatchlist: (id: string) => Promise<void>;

  // Drawing actions
  setActiveTool: (tool: DrawingTool) => void;
  setSelectedDrawingId: (id: string | null) => void;
  setEditingDrawingId: (id: string | null) => void;
  setActiveDrawingColor: (color: string) => void;
  setActiveDrawingLineWidth: (width: number) => void;
  setActiveDrawingFillOpacity: (opacity: number) => void;
  toggleFavoriteTool: (tool: DrawingType) => void;
  toggleFavoriteTimeframe: (tf: Timeframe) => void;
  getToolDefaultStyle: (type: DrawingType) => DrawingStyle;
  saveToolDefault: (type: DrawingType, style: Partial<DrawingStyle>, silent?: boolean) => void;
  duplicateDrawing: (id: string) => void;
  commitDrawings: (next: Drawing[], recordUndo?: boolean, persist?: boolean) => void;
  addDrawing: (drawing: Drawing) => void;
  updateDrawing: (drawing: Drawing, recordUndo?: boolean) => void;
  deleteSelectedDrawing: () => void;
  clearDrawings: () => void;
  undoDrawing: () => void;
  redoDrawing: () => void;

  // Layouts & Alerts
  saveCurrentLayout: (name: string) => Promise<void>;
  loadLayout: (layout: Layout) => Promise<void>;
  deleteLayout: (id: string) => Promise<void>;
  createAlert: (payload: {
    symbol: string;
    condition: AlertCondition;
    price: number;
    message?: string;
  }) => Promise<void>;
  toggleAlert: (id: string, active: boolean) => Promise<void>;
  updateAlert: (
    id: string,
    patch: { active?: boolean; condition?: AlertCondition; price?: number; message?: string },
  ) => Promise<void>;
  deleteAlert: (id: string) => Promise<void>;
  clearAlerts: (options?: { symbol?: string; onlyTriggered?: boolean }) => Promise<void>;
}

function evaluateTradesOnCandle(
  trades: BacktestTrade[],
  candle: Candle,
): { nextTrades: BacktestTrade[]; realizedDelta: number } {
  let realizedDelta = 0;
  const nextTrades = trades.map((t) => {
    if (t.status !== 'open') return t;

    let hitExit: number | null = null;
    let nextStatus: BacktestTrade['status'] = 'open';

    if (t.side === 'long') {
      if (t.stopLoss !== undefined && candle.low <= t.stopLoss) {
        hitExit = t.stopLoss;
        nextStatus = 'stopped';
      } else if (t.takeProfit !== undefined && candle.high >= t.takeProfit) {
        hitExit = t.takeProfit;
        nextStatus = 'target';
      }
    } else {
      if (t.stopLoss !== undefined && candle.high >= t.stopLoss) {
        hitExit = t.stopLoss;
        nextStatus = 'stopped';
      } else if (t.takeProfit !== undefined && candle.low <= t.takeProfit) {
        hitExit = t.takeProfit;
        nextStatus = 'target';
      }
    }

    const markPrice = hitExit ?? candle.close;
    const dir = t.side === 'long' ? 1 : -1;
    const pnl = (markPrice - t.entryPrice) * dir * t.qty;
    const notional = t.entryPrice * t.qty;
    const pnlPct = notional > 0 ? (pnl / notional) * 100 : 0;

    if (hitExit !== null) {
      realizedDelta += pnl;
      return {
        ...t,
        status: nextStatus,
        exitPrice: hitExit,
        exitTime: candle.time,
        pnl,
        pnlPct,
      };
    }

    return { ...t, pnl, pnlPct };
  });

  return { nextTrades, realizedDelta };
}

export const useTerminalStore = create<TerminalState>((set, get) => ({
  symbol: localStorage.getItem(LOCAL_ACTIVE_SYMBOL_KEY) || 'BTCUSDT',
  tf: (localStorage.getItem(LOCAL_ACTIVE_TF_KEY) as Timeframe) || '1h',
  candles: [],
  loadingCandles: false,
  loadingOlder: false,
  hasMoreHistory: true,
  chartError: null,

  tickers: {},
  connectionState: 'disconnected',
  connectionEndpoint: null,
  wsClient: null,

  settings: loadInitialSettings(),
  watchlists: [],
  activeWatchlistId: 'default',
  layouts: [],
  alerts: [],

  calendarEvents: [],
  newsItems: [],
  newsCategory: 'Markets',
  loadingIntel: false,
  rightPanelTab: 'watchlist',

  drawings: [],
  drawingUndoStack: [],
  drawingRedoStack: [],
  activeTool: 'select',
  selectedDrawingId: null,
  editingDrawingId: null,
  activeDrawingColor: initialDrawingPrefs.color,
  activeDrawingLineWidth: initialDrawingPrefs.lineWidth,
  activeDrawingFillOpacity: initialDrawingPrefs.fillOpacity,

  replayActive: false,
  replaySelectingStart: false,
  replayIndex: 0,
  replayPlaying: false,
  replaySpeed: 2,
  backtestBalance: 10000,
  backtestTrades: [],

  showWatchlist: true,
  showDrawingBar: true,
  showSettings: false,
  showSymbolSearch: false,
  showIndicators: false,
  showLayouts: false,
  showAlerts: false,
  prefillAlertPrice: null,
  autoScaleRequestNonce: 0,

  toasts: [],

  init: async () => {
    const existingWs = get().wsClient;
    if (!existingWs) {
      const ws = new TerminalWsClient(
        (msg) => {
          const state = get();
          if (msg.type === 'candle') {
            if (state.loadingCandles || msg.symbol !== state.symbol || msg.tf !== state.tf) return;
            const prev = state.candles;
            const last = prev[prev.length - 1];
            let next: Candle[];
            if (last && last.time === msg.candle.time) {
              next = prev.slice(0, -1).concat(msg.candle);
            } else if (!last || msg.candle.time > last.time) {
              next = prev.concat(msg.candle);
            } else {
              return;
            }
            const curTicker = state.tickers[msg.symbol];
            set({
              candles: next,
              tickers: curTicker
                ? {
                    ...state.tickers,
                    [msg.symbol]: { ...curTicker, lastPrice: msg.candle.close },
                  }
                : state.tickers,
            });
          } else if (msg.type === 'candles_sync') {
            if (msg.symbol !== state.symbol || msg.tf !== state.tf) return;
            const map = new Map<number, Candle>();
            for (const c of state.candles) map.set(c.time, c);
            for (const c of msg.candles) map.set(c.time, c);
            const merged = Array.from(map.values()).sort((a, b) => a.time - b.time);
            set({ candles: merged });
          } else if (msg.type === 'ticker') {
            set((s) => ({
              tickers: { ...s.tickers, [msg.ticker.symbol]: msg.ticker },
            }));
          } else if (msg.type === 'status') {
            set({
              connectionState: msg.state,
              connectionEndpoint: msg.endpoint ?? null,
            });
          } else if (msg.type === 'alert') {
            playAlertChime();
            showBrowserNotification(
              `View Trade Alert: ${msg.symbol}`,
              `${msg.message} (Price: ${msg.price})`,
            );
            state.pushToast({
              title: `Alert Triggered • ${msg.symbol}`,
              message: `${msg.message} @ ${msg.price}`,
              variant: 'alert',
            });
            set((s) => ({
              alerts: s.alerts.map((a) =>
                a.id === msg.id
                  ? { ...a, active: false, triggeredAt: msg.triggeredAt }
                  : a,
              ),
            }));
          }
        },
        (connected) => {
          if (!connected) {
            set({ connectionState: 'reconnecting' });
          }
        },
      );
      ws.connect();
      set({ wsClient: ws });
    }

    const [settingsRes, watchlistsRes, layoutsRes, alertsRes] =
      await Promise.allSettled([
        api.getSettings(),
        api.getWatchlists(),
        api.getLayouts(),
        api.getAlerts(),
      ]);

    if (settingsRes.status === 'fulfilled') {
      const merged: Settings = {
        ...DEFAULT_SETTINGS,
        ...settingsRes.value.settings,
        favoriteTools:
          settingsRes.value.settings.favoriteTools ?? DEFAULT_SETTINGS.favoriteTools,
        favoriteTimeframes:
          settingsRes.value.settings.favoriteTimeframes ?? DEFAULT_SETTINGS.favoriteTimeframes,
      };
      persistLocalSettings(merged);
      set({ settings: merged });
    }

    if (watchlistsRes.status === 'fulfilled') {
      const watchlists = watchlistsRes.value.watchlists;
      const activeId = watchlists[0]?.id ?? 'default';
      set({ watchlists, activeWatchlistId: activeId });

      const allSymbols = Array.from(
        new Set(watchlists.flatMap((wl) => wl.items.map((i) => i.symbol)).concat(get().symbol)),
      );
      if (allSymbols.length > 0) {
        api.getTickers(allSymbols).then(({ tickers }) => {
          const map: Record<string, Ticker24h> = {};
          for (const t of tickers) map[t.symbol] = t;
          set((s) => ({ tickers: { ...s.tickers, ...map } }));
        }).catch(() => {});
        get().wsClient?.subscribeTickers(allSymbols);
      }
    }

    if (layoutsRes.status === 'fulfilled') {
      set({ layouts: layoutsRes.value.layouts });
    }
    if (alertsRes.status === 'fulfilled') {
      set({ alerts: alertsRes.value.alerts });
    }

    void get().fetchCalendar();
    void get().fetchNews();
    await get().setSymbolAndTf(get().symbol, get().tf);
  },

  dispose: () => {
    get().wsClient?.dispose();
    set({ wsClient: null });
  },

  setSymbolAndTf: async (rawSymbol, nextTf) => {
    const symbol = rawSymbol.trim().toUpperCase();
    const tf = nextTf ?? get().tf;
    const seq = ++activeSwitchSeq;

    localStorage.setItem(LOCAL_ACTIVE_SYMBOL_KEY, symbol);
    localStorage.setItem(LOCAL_ACTIVE_TF_KEY, tf);

    set({
      symbol,
      tf,
      candles: [],
      loadingCandles: true,
      hasMoreHistory: true,
      chartError: null,
      selectedDrawingId: null,
      replayActive: false,
      replayPlaying: false,
      replaySelectingStart: false,
    });

    try {
      const [candlesRes, drawingsRes, tickerRes] = await Promise.all([
        api.getCandles(symbol, tf, 1000),
        api.getDrawings(symbol).catch(() => ({ drawings: [] as Drawing[] })),
        api.getTickers([symbol]).catch(() => ({ tickers: [] as Ticker24h[] })),
      ]);

      if (seq !== activeSwitchSeq) return;

      const tickerMap = { ...get().tickers };
      for (const t of tickerRes.tickers) tickerMap[t.symbol] = t;

      set({
        candles: candlesRes.candles,
        drawings: drawingsRes.drawings,
        drawingUndoStack: [],
        drawingRedoStack: [],
        tickers: tickerMap,
        loadingCandles: false,
        hasMoreHistory: candlesRes.candles.length >= 400,
        replayIndex: Math.max(0, Math.floor(candlesRes.candles.length * 0.7)),
      });

      const wlSymbols = get().watchlists.flatMap((w) => w.items.map((i) => i.symbol));
      get().wsClient?.subscribeKline(symbol, tf);
      get().wsClient?.subscribeTickers(Array.from(new Set([...wlSymbols, symbol])));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load symbol';
      set({
        loadingCandles: false,
        chartError: message,
      });
      get().pushToast({
        title: 'Symbol Error',
        message,
        variant: 'error',
      });
    }
  },

  loadOlderHistory: async () => {
    const state = get();
    if (state.loadingOlder || state.loadingCandles || !state.hasMoreHistory || state.replayActive) return;
    const earliest = state.candles[0];
    if (!earliest) return;

    set({ loadingOlder: true });
    try {
      const res = await api.getCandles(state.symbol, state.tf, 500, earliest.time);
      if (res.candles.length === 0) {
        set({ loadingOlder: false, hasMoreHistory: false });
        return;
      }
      const map = new Map<number, Candle>();
      for (const c of res.candles) map.set(c.time, c);
      for (const c of get().candles) map.set(c.time, c);
      const merged = Array.from(map.values()).sort((a, b) => a.time - b.time);
      set({
        candles: merged,
        loadingOlder: false,
        hasMoreHistory: res.candles.length >= 200,
      });
    } catch {
      set({ loadingOlder: false });
    }
  },

  updateSettings: (updater) => {
    const prev = get().settings;
    const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
    persistLocalSettings(next);
    set({ settings: next });
    void api.saveSettings(next).catch(() => {});
  },

  triggerAutoScale: () => {
    set((s) => ({ autoScaleRequestNonce: s.autoScaleRequestNonce + 1 }));
  },

  registerSnapshotHandler: (handler) => {
    chartSnapshotHandler = handler;
  },

  captureChartSnapshot: async (mode = 'copy') => {
    if (!chartSnapshotHandler) {
      get().pushToast({
        title: 'Chart Not Ready',
        message: 'Wait for the chart canvas to finish loading before taking a snapshot.',
        variant: 'info',
      });
      return;
    }
    try {
      await chartSnapshotHandler(mode);
    } catch (err) {
      get().pushToast({
        title: 'Snapshot Failed',
        message: err instanceof Error ? err.message : 'Unable to capture chart image.',
        variant: 'info',
      });
    }
  },

  // News & Calendar
  setRightPanelTab: (tab) => {
    set({ rightPanelTab: tab, showWatchlist: true });
    if (tab === 'calendar' && get().calendarEvents.length === 0) {
      void get().fetchCalendar();
    }
    if (tab === 'news' && get().newsItems.length === 0) {
      void get().fetchNews();
    }
  },

  fetchCalendar: async () => {
    set({ loadingIntel: true });
    try {
      const { events } = await api.getCalendar();
      set({ calendarEvents: events, loadingIntel: false });
    } catch {
      set({ loadingIntel: false });
    }
  },

  fetchNews: async (category) => {
    const targetCat = category ?? get().newsCategory;
    set({ newsCategory: targetCat, loadingIntel: true });
    try {
      const { items } = await api.getNews(targetCat);
      set({ newsItems: items, loadingIntel: false });
    } catch {
      set({ loadingIntel: false });
    }
  },

  // Backtest & Bar Replay
  startReplay: (startIndex) => {
    const len = get().candles.length;
    if (len < 10) return;
    const defaultStart = Math.max(5, Math.min(len - 2, startIndex ?? Math.floor(len * 0.65)));
    set({
      replayActive: true,
      replaySelectingStart: false,
      replayPlaying: false,
      replayIndex: defaultStart,
    });
  },

  enterReplaySelectMode: () => {
    set({
      replayActive: true,
      replaySelectingStart: true,
      replayPlaying: false,
      activeTool: 'select',
    });
    get().pushToast({
      title: 'Bar Replay',
      message: 'Click any historical candle on the chart to jump replay there.',
      variant: 'info',
    });
  },

  setReplayStartByTime: (timeSec) => {
    const candles = get().candles;
    if (candles.length < 5) return;
    let idx = candles.findIndex((c) => c.time >= timeSec);
    if (idx === -1) idx = candles.length - 1;
    idx = Math.max(5, Math.min(candles.length - 1, idx));
    set({
      replayActive: true,
      replaySelectingStart: false,
      replayPlaying: false,
      replayIndex: idx,
    });
  },

  exitReplay: () => {
    set({
      replayActive: false,
      replaySelectingStart: false,
      replayPlaying: false,
    });
  },

  stepReplay: (delta) => {
    const state = get();
    const len = state.candles.length;
    if (len === 0) return;
    const nextIdx = Math.max(5, Math.min(len - 1, state.replayIndex + delta));
    const currentCandle = state.candles[nextIdx];

    if (delta > 0 && currentCandle && state.backtestTrades.length > 0) {
      const { nextTrades, realizedDelta } = evaluateTradesOnCandle(
        state.backtestTrades,
        currentCandle,
      );
      set({
        replayIndex: nextIdx,
        backtestTrades: nextTrades,
        backtestBalance: state.backtestBalance + realizedDelta,
        replayPlaying: nextIdx >= len - 1 ? false : state.replayPlaying,
      });
    } else {
      set({
        replayIndex: nextIdx,
        replayPlaying: nextIdx >= len - 1 ? false : state.replayPlaying,
      });
    }
  },

  toggleReplayPlay: () => {
    set((s) => ({ replayPlaying: !s.replayPlaying }));
  },

  setReplaySpeed: (speed) => set({ replaySpeed: speed }),

  openBacktestTrade: (side, qty, stopLoss, takeProfit) => {
    const state = get();
    const visible = state.replayActive
      ? state.candles.slice(0, state.replayIndex + 1)
      : state.candles;
    const bar = visible[visible.length - 1];
    if (!bar || qty <= 0) return;

    const trade: BacktestTrade = {
      id: `bt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      symbol: state.symbol,
      tf: state.tf,
      side,
      entryTime: bar.time,
      entryPrice: bar.close,
      stopLoss: stopLoss && Number.isFinite(stopLoss) ? stopLoss : undefined,
      takeProfit: takeProfit && Number.isFinite(takeProfit) ? takeProfit : undefined,
      qty,
      status: 'open',
      pnl: 0,
      pnlPct: 0,
    };

    set({ backtestTrades: [trade, ...state.backtestTrades] });
  },

  closeBacktestTrade: (id) => {
    const state = get();
    const visible = state.replayActive
      ? state.candles.slice(0, state.replayIndex + 1)
      : state.candles;
    const bar = visible[visible.length - 1];
    if (!bar) return;

    let realized = 0;
    const nextTrades = state.backtestTrades.map((t) => {
      if (t.id !== id || t.status !== 'open') return t;
      const dir = t.side === 'long' ? 1 : -1;
      const pnl = (bar.close - t.entryPrice) * dir * t.qty;
      const notional = t.entryPrice * t.qty;
      const pnlPct = notional > 0 ? (pnl / notional) * 100 : 0;
      realized += pnl;
      return {
        ...t,
        status: 'closed' as const,
        exitPrice: bar.close,
        exitTime: bar.time,
        pnl,
        pnlPct,
      };
    });

    set({
      backtestTrades: nextTrades,
      backtestBalance: state.backtestBalance + realized,
    });
  },

  resetBacktest: () => {
    set({
      backtestBalance: 10000,
      backtestTrades: [],
    });
  },

  setPanel: (panel, open) => {
    set({
      [panel]: open,
      ...(panel === 'showAlerts' && !open ? { prefillAlertPrice: null } : {}),
    } as Partial<TerminalState>);
  },

  openAlertsAtPrice: (price) => {
    set({ showAlerts: true, prefillAlertPrice: price });
  },

  closeAllModals: () => {
    set({
      showSettings: false,
      showSymbolSearch: false,
      showIndicators: false,
      showLayouts: false,
      showAlerts: false,
      prefillAlertPrice: null,
      editingDrawingId: null,
      activeTool: 'select',
      selectedDrawingId: null,
      replaySelectingStart: false,
    });
  },

  pushToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 6500);
  },

  dismissToast: (id) => {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },

  setActiveWatchlistId: (id) => set({ activeWatchlistId: id }),

  addSymbolToWatchlist: async (symbol, watchlistId) => {
    const clean = symbol.trim().toUpperCase();
    const targetList = watchlistId ?? get().activeWatchlistId;
    await api.addWatchlistSymbol(targetList, clean);
    const { watchlists } = await api.getWatchlists();
    set({ watchlists });

    const allSymbols = Array.from(
      new Set(watchlists.flatMap((w) => w.items.map((i) => i.symbol)).concat(get().symbol)),
    );
    const { tickers } = await api.getTickers(allSymbols).catch(() => ({ tickers: [] }));
    if (tickers.length > 0) {
      const map = { ...get().tickers };
      for (const t of tickers) map[t.symbol] = t;
      set({ tickers: map });
    }
    get().wsClient?.subscribeTickers(allSymbols);
  },

  removeWatchlistItem: async (itemId) => {
    await api.removeWatchlistItem(itemId);
    const { watchlists } = await api.getWatchlists();
    set({ watchlists });
  },

  moveWatchlistItem: async (watchlistId, itemId, direction) => {
    const wl = get().watchlists.find((w) => w.id === watchlistId);
    if (!wl) return;
    const idx = wl.items.findIndex((i) => i.id === itemId);
    const targetIdx = idx + direction;
    if (idx === -1 || targetIdx < 0 || targetIdx >= wl.items.length) return;
    const reordered = [...wl.items];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved!);
    const { watchlists } = await api.reorderWatchlistItems(
      watchlistId,
      reordered.map((i) => i.id),
    );
    set({ watchlists });
  },

  createWatchlist: async (name) => {
    const { watchlist } = await api.createWatchlist(name);
    const { watchlists } = await api.getWatchlists();
    set({ watchlists, activeWatchlistId: watchlist.id });
  },

  deleteWatchlist: async (id) => {
    await api.deleteWatchlist(id);
    const { watchlists } = await api.getWatchlists();
    set({
      watchlists,
      activeWatchlistId: watchlists[0]?.id ?? 'default',
    });
  },

  setActiveTool: (tool) => set({ activeTool: tool, replaySelectingStart: false }),
  setSelectedDrawingId: (id) => set({ selectedDrawingId: id }),
  setEditingDrawingId: (id) => set({ editingDrawingId: id }),
  setActiveDrawingColor: (color) => {
    set({ activeDrawingColor: color });
    const s = get();
    persistDrawingPrefs({
      color,
      lineWidth: s.activeDrawingLineWidth,
      fillOpacity: s.activeDrawingFillOpacity,
    });
  },
  setActiveDrawingLineWidth: (width) => {
    set({ activeDrawingLineWidth: width });
    const s = get();
    persistDrawingPrefs({
      color: s.activeDrawingColor,
      lineWidth: width,
      fillOpacity: s.activeDrawingFillOpacity,
    });
  },
  setActiveDrawingFillOpacity: (opacity) => {
    set({ activeDrawingFillOpacity: opacity });
    const s = get();
    persistDrawingPrefs({
      color: s.activeDrawingColor,
      lineWidth: s.activeDrawingLineWidth,
      fillOpacity: opacity,
    });
  },

  getToolDefaultStyle: (type) => {
    const state = get();
    const base = (DEFAULT_TOOL_DEFAULTS[type] ?? {}) as Partial<DrawingStyle>;
    const custom = (state.settings.toolDefaults?.[type] ?? {}) as Partial<DrawingStyle>;
    return {
      color: state.activeDrawingColor,
      lineWidth: state.activeDrawingLineWidth,
      fillOpacity: state.activeDrawingFillOpacity,
      ...base,
      ...custom,
    };
  },

  saveToolDefault: (type, style, silent = false) => {
    get().updateSettings((prev) => ({
      ...prev,
      toolDefaults: {
        ...(prev.toolDefaults ?? {}),
        [type]: {
          ...((prev.toolDefaults?.[type] ?? {}) as Partial<DrawingStyle>),
          ...style,
        },
      },
    }));
    if (!silent) {
      get().pushToast({
        title: 'Saved Tool Defaults',
        message: `Saved default style for ${type.replace(/_/g, ' ')}`,
        variant: 'info',
      });
    }
  },

  duplicateDrawing: (id) => {
    const target = get().drawings.find((d) => d.id === id);
    if (!target) return;
    const copy: Drawing = {
      ...target,
      id: crypto.randomUUID(),
      points: target.points.map((p) => ({
        time: p.time,
        price: p.price * 1.001,
      })),
      style: { ...target.style, locked: false },
      createdAt: Date.now(),
    };
    get().addDrawing(copy);
  },

  toggleFavoriteTool: (tool) => {
    const cur = get().settings.favoriteTools ?? [];
    const exists = cur.includes(tool);
    const next = exists ? cur.filter((t) => t !== tool) : [...cur, tool];
    get().updateSettings({ favoriteTools: next });
  },

  toggleFavoriteTimeframe: (tf) => {
    const cur = get().settings.favoriteTimeframes ?? [];
    const exists = cur.includes(tf);
    const next = exists ? cur.filter((t) => t !== tf) : [...cur, tf];
    if (next.length === 0) return;
    get().updateSettings({ favoriteTimeframes: next });
  },

  commitDrawings: (next, recordUndo = true, persist = true) => {
    const state = get();
    set({
      drawings: next,
      drawingUndoStack: recordUndo
        ? [...state.drawingUndoStack.slice(-29), state.drawings]
        : state.drawingUndoStack,
      drawingRedoStack: recordUndo ? [] : state.drawingRedoStack,
    });
    if (persist) {
      void api.replaceDrawings(state.symbol, next).catch(() => {});
    }
  },

  addDrawing: (drawing) => {
    const next = [...get().drawings, drawing];
    get().commitDrawings(next, true, true);
    set({ selectedDrawingId: drawing.id, activeTool: 'select' });
  },

  updateDrawing: (drawing, recordUndo = false) => {
    const next = get().drawings.map((d) => (d.id === drawing.id ? drawing : d));
    get().commitDrawings(next, recordUndo, recordUndo);
  },

  deleteSelectedDrawing: () => {
    const id = get().selectedDrawingId;
    if (!id) return;
    const next = get().drawings.filter((d) => d.id !== id);
    get().commitDrawings(next, true);
    set({ selectedDrawingId: null, editingDrawingId: null, activeTool: 'select' });
  },

  clearDrawings: () => {
    if (get().drawings.length === 0) return;
    get().commitDrawings([], true);
    set({ selectedDrawingId: null, editingDrawingId: null, activeTool: 'select' });
  },

  undoDrawing: () => {
    const { drawingUndoStack, drawings, drawingRedoStack, symbol } = get();
    if (drawingUndoStack.length === 0) return;
    const previous = drawingUndoStack[drawingUndoStack.length - 1]!;
    set({
      drawings: previous,
      drawingUndoStack: drawingUndoStack.slice(0, -1),
      drawingRedoStack: [...drawingRedoStack, drawings],
      selectedDrawingId: null,
    });
    void api.replaceDrawings(symbol, previous).catch(() => {});
  },

  redoDrawing: () => {
    const { drawingRedoStack, drawings, drawingUndoStack, symbol } = get();
    if (drawingRedoStack.length === 0) return;
    const next = drawingRedoStack[drawingRedoStack.length - 1]!;
    set({
      drawings: next,
      drawingRedoStack: drawingRedoStack.slice(0, -1),
      drawingUndoStack: [...drawingUndoStack, drawings],
      selectedDrawingId: null,
    });
    void api.replaceDrawings(symbol, next).catch(() => {});
  },

  saveCurrentLayout: async (name) => {
    const { symbol, tf, settings, drawings } = get();
    const { layout } = await api.saveLayout({
      name,
      symbol,
      tf,
      config: {
        chartType: settings.chartType,
        priceScaleMode: settings.priceScaleMode,
        showGrid: settings.showGrid,
        showVolume: settings.showVolume,
        sessionsEnabled: settings.sessionsEnabled,
        timezone: settings.timezone,
        indicators: settings.indicators,
        drawings,
      },
    });
    set((s) => ({ layouts: [layout, ...s.layouts.filter((l) => l.id !== layout.id)] }));
    get().pushToast({
      title: 'Layout Saved',
      message: `Saved "${layout.name}" (${symbol} ${tf})`,
      variant: 'info',
    });
  },

  loadLayout: async (layout) => {
    get().updateSettings((prev) => ({
      ...prev,
      chartType: layout.config.chartType,
      priceScaleMode: layout.config.priceScaleMode,
      showGrid: layout.config.showGrid,
      showVolume: layout.config.showVolume,
      sessionsEnabled: layout.config.sessionsEnabled,
      timezone: layout.config.timezone,
      indicators: layout.config.indicators,
    }));
    await get().setSymbolAndTf(layout.symbol, layout.tf);
    if (layout.config.drawings) {
      get().commitDrawings(layout.config.drawings, false);
    }
    set({ showLayouts: false });
  },

  deleteLayout: async (id) => {
    await api.deleteLayout(id);
    set((s) => ({ layouts: s.layouts.filter((l) => l.id !== id) }));
  },

  createAlert: async (payload) => {
    const { alert } = await api.createAlert(payload);
    set((s) => ({ alerts: [alert, ...s.alerts] }));
    get().pushToast({
      title: 'Alert Created',
      message: `${alert.symbol} ${alert.condition} ${alert.price}`,
      variant: 'info',
    });
  },

  toggleAlert: async (id, active) => {
    try {
      await api.setAlertActive(id, active);
      set((s) => ({
        alerts: s.alerts.map((a) =>
          a.id === id ? { ...a, active, triggeredAt: active ? null : a.triggeredAt } : a,
        ),
      }));
    } catch (err) {
      get().pushToast({
        title: 'Alert Update Failed',
        message: err instanceof Error ? err.message : 'Unable to update alert',
        variant: 'error',
      });
    }
  },

  updateAlert: async (id, patch) => {
    try {
      const { alert } = await api.updateAlert(id, patch);
      set((s) => ({
        alerts: s.alerts.map((a) => (a.id === id ? alert : a)),
      }));
    } catch (err) {
      get().pushToast({
        title: 'Alert Update Failed',
        message: err instanceof Error ? err.message : 'Unable to update alert',
        variant: 'error',
      });
    }
  },

  deleteAlert: async (id) => {
    try {
      await api.deleteAlert(id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.toLowerCase().includes('not found')) {
        get().pushToast({
          title: 'Alert Delete Failed',
          message: msg || 'Unable to delete alert',
          variant: 'error',
        });
        return;
      }
    }
    set((s) => ({ alerts: s.alerts.filter((a) => a.id !== id) }));
    get().pushToast({
      title: 'Alert Deleted',
      message: 'Price alert removed.',
      variant: 'info',
    });
  },

  clearAlerts: async (options) => {
    try {
      await api.clearAlerts(options);
      set((s) => ({
        alerts: s.alerts.filter((a) => {
          if (options?.symbol && a.symbol !== options.symbol.toUpperCase()) return true;
          if (options?.onlyTriggered && a.active) return true;
          return false;
        }),
      }));
      get().pushToast({
        title: 'Alerts Cleared',
        message: options?.onlyTriggered ? 'Triggered alerts removed.' : 'Alerts removed.',
        variant: 'info',
      });
    } catch (err) {
      get().pushToast({
        title: 'Clear Alerts Failed',
        message: err instanceof Error ? err.message : 'Unable to clear alerts',
        variant: 'error',
      });
    }
  },
}));
