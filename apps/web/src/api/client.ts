import type {
  Alert,
  AlertCondition,
  Candle,
  ClientWsMessage,
  Drawing,
  EconomicEvent,
  Layout,
  LayoutConfig,
  NewsItem,
  ServerWsMessage,
  Settings,
  SymbolInfo,
  Ticker24h,
  Timeframe,
  Watchlist,
} from '@view-trade/shared';

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, {
    ...init,
    headers,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getCandles(symbol: string, tf: Timeframe, limit = 1000, before?: number) {
    const params = new URLSearchParams({
      symbol,
      tf,
      limit: String(limit),
    });
    if (before !== undefined) params.set('before', String(before));
    return apiJson<{ symbol: string; tf: Timeframe; candles: Candle[] }>(
      `/api/candles?${params.toString()}`,
    );
  },

  searchSymbols(q: string, limit = 30) {
    const params = new URLSearchParams({ q, limit: String(limit) });
    return apiJson<{ symbols: SymbolInfo[] }>(`/api/symbols?${params.toString()}`);
  },

  getTickers(symbols: string[]) {
    if (symbols.length === 0) return Promise.resolve({ tickers: [] as Ticker24h[] });
    const params = new URLSearchParams({ symbols: symbols.join(',') });
    return apiJson<{ tickers: Ticker24h[] }>(`/api/ticker?${params.toString()}`);
  },

  getSettings() {
    return apiJson<{ settings: Settings }>('/api/settings');
  },

  saveSettings(settings: Settings) {
    return apiJson<{ settings: Settings }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  },

  getWatchlists() {
    return apiJson<{ watchlists: Watchlist[] }>('/api/watchlist');
  },

  addWatchlistSymbol(watchlistId: string, symbol: string) {
    return apiJson('/api/watchlist', {
      method: 'POST',
      body: JSON.stringify({ action: 'add_item', watchlistId, symbol }),
    });
  },

  createWatchlist(name: string) {
    return apiJson<{ watchlist: Watchlist }>('/api/watchlist', {
      method: 'POST',
      body: JSON.stringify({ action: 'create_list', name }),
    });
  },

  deleteWatchlist(watchlistId: string) {
    return apiJson<{ ok: boolean }>(
      `/api/watchlist?watchlistId=${encodeURIComponent(watchlistId)}`,
      { method: 'DELETE' },
    );
  },

  removeWatchlistItem(itemId: string) {
    return apiJson<{ ok: boolean }>(`/api/watchlist/${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
    });
  },

  reorderWatchlistItems(watchlistId: string, itemIds: string[]) {
    return apiJson<{ watchlists: Watchlist[] }>('/api/watchlist/reorder', {
      method: 'PUT',
      body: JSON.stringify({ watchlistId, itemIds }),
    });
  },

  getLayouts() {
    return apiJson<{ layouts: Layout[] }>('/api/layouts');
  },

  saveLayout(payload: {
    id?: string;
    name: string;
    symbol: string;
    tf: Timeframe;
    config: LayoutConfig;
  }) {
    return apiJson<{ layout: Layout }>('/api/layouts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteLayout(id: string) {
    return apiJson<{ ok: boolean }>(`/api/layouts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  getDrawings(symbol: string) {
    return apiJson<{ drawings: Drawing[] }>(
      `/api/drawings?symbol=${encodeURIComponent(symbol)}`,
    );
  },

  saveDrawing(drawing: Drawing) {
    return apiJson<{ drawing: Drawing }>('/api/drawings', {
      method: 'POST',
      body: JSON.stringify(drawing),
    });
  },

  replaceDrawings(symbol: string, drawings: Drawing[]) {
    return apiJson<{ drawings: Drawing[] }>('/api/drawings/batch', {
      method: 'PUT',
      body: JSON.stringify({ symbol, drawings }),
    });
  },

  deleteDrawing(id: string) {
    return apiJson<{ ok: boolean }>(`/api/drawings/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  getAlerts() {
    return apiJson<{ alerts: Alert[] }>('/api/alerts');
  },

  createAlert(payload: {
    symbol: string;
    condition: AlertCondition;
    price: number;
    message?: string;
  }) {
    return apiJson<{ alert: Alert }>('/api/alerts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  setAlertActive(id: string, active: boolean) {
    return apiJson<{ ok: boolean; alert?: Alert }>(`/api/alerts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    });
  },

  updateAlert(
    id: string,
    patch: {
      active?: boolean;
      condition?: AlertCondition;
      price?: number;
      message?: string;
    },
  ) {
    return apiJson<{ ok: boolean; alert: Alert }>(`/api/alerts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  deleteAlert(id: string) {
    return apiJson<{ ok: boolean }>(`/api/alerts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  clearAlerts(options?: { symbol?: string; onlyTriggered?: boolean }) {
    const params = new URLSearchParams();
    if (options?.symbol) params.set('symbol', options.symbol);
    if (options?.onlyTriggered) params.set('onlyTriggered', 'true');
    const qs = params.toString();
    return apiJson<{ ok: boolean; deleted: number }>(
      `/api/alerts/clear${qs ? `?${qs}` : ''}`,
      { method: 'DELETE' },
    );
  },

  getCalendar() {
    return apiJson<{ events: EconomicEvent[] }>('/api/calendar');
  },

  getNews(category = 'Markets') {
    return apiJson<{ items: NewsItem[] }>(
      `/api/news?category=${encodeURIComponent(category)}`,
    );
  },
};

export class TerminalWsClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private attempt = 0;
  private closed = false;
  private currentSub: { symbol: string; tf: Timeframe } | null = null;
  private currentTickerSymbols: string[] = [];

  constructor(
    private readonly onMessage: (msg: ServerWsMessage) => void,
    private readonly onSocketState: (connected: boolean) => void,
  ) {}

  connect(): void {
    if (this.closed) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.attempt = 0;
      this.onSocketState(true);
      if (this.currentSub) {
        this.send({ op: 'sub', ...this.currentSub });
      }
      if (this.currentTickerSymbols.length > 0) {
        this.send({ op: 'sub_ticker', symbols: this.currentTickerSymbols });
      }
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        this.send({ op: 'ping' });
      }, 20000);
    };

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(String(event.data)) as ServerWsMessage;
        this.onMessage(parsed);
      } catch {
        // ignore
      }
    };

    ws.onclose = () => {
      if (this.pingTimer) {
        clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      this.onSocketState(false);
      if (this.closed) return;
      this.attempt += 1;
      const delay = Math.min(1000 * Math.pow(2, this.attempt - 1), 4500);
      this.reconnectTimer = setTimeout(() => this.connect(), delay);
    };

    ws.onerror = () => {
      try {
        ws.close();
      } catch {
        // ignore
      }
    };
  }

  subscribeKline(symbol: string, tf: Timeframe): void {
    if (
      this.currentSub &&
      (this.currentSub.symbol !== symbol || this.currentSub.tf !== tf)
    ) {
      this.send({ op: 'unsub', ...this.currentSub });
    }
    this.currentSub = { symbol, tf };
    this.send({ op: 'sub', symbol, tf });
  }

  subscribeTickers(symbols: string[]): void {
    this.currentTickerSymbols = Array.from(new Set(symbols));
    this.send({ op: 'sub_ticker', symbols: this.currentTickerSymbols });
  }

  private send(msg: ClientWsMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  dispose(): void {
    this.closed = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.ws?.close();
    this.ws = null;
  }
}
