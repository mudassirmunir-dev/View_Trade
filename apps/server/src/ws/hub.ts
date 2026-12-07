import type { Server as HttpServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import {
  TIMEFRAMES,
  type AlertCondition,
  type ClientWsMessage,
  type ConnectionState,
  type ServerWsMessage,
  type Timeframe,
} from '@view-trade/shared';
import type { CandleCache } from '../cache/candleCache.js';
import type { MarketDataAdapter } from '../providers/types.js';
import type { AlertEngine } from './alerts.js';

interface StreamChannel {
  key: string;
  symbol: string;
  tf: Timeframe;
  clients: Set<WebSocket>;
  unsub: () => void;
  cleanupTimer?: ReturnType<typeof setTimeout>;
  lastStatus: ConnectionState;
  lastEndpoint?: string;
}

interface TickerChannel {
  symbol: string;
  clients: Set<WebSocket>;
  unsub: () => void;
  cleanupTimer?: ReturnType<typeof setTimeout>;
}

interface ClientState {
  klineSubs: Set<string>;
  tickerSubs: Set<string>;
}

export class WsHub {
  private readonly wss: WebSocketServer;
  private readonly channels = new Map<string, StreamChannel>();
  private readonly tickerChannels = new Map<string, TickerChannel>();
  private readonly clientStates = new Map<WebSocket, ClientState>();

  constructor(
    server: HttpServer,
    private readonly adapter: MarketDataAdapter,
    private readonly cache: CandleCache,
    private readonly alertEngine: AlertEngine,
  ) {
    this.wss = new WebSocketServer({ server, path: '/ws' });
    this.wss.on('error', (err) => {
      console.error('WebSocketServer error:', err);
    });
    this.wss.on('connection', (ws) => this.handleConnection(ws));
  }

  broadcastAlert(payload: {
    id: string;
    symbol: string;
    price: number;
    condition: AlertCondition;
    message: string;
    triggeredAt: number;
  }): void {
    const msg: ServerWsMessage = { type: 'alert', ...payload };
    const serialized = JSON.stringify(msg);
    for (const ws of this.wss.clients) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(serialized);
      }
    }
  }

  close(): void {
    for (const ch of this.channels.values()) {
      if (ch.cleanupTimer) clearTimeout(ch.cleanupTimer);
      ch.unsub();
    }
    this.channels.clear();

    for (const tch of this.tickerChannels.values()) {
      if (tch.cleanupTimer) clearTimeout(tch.cleanupTimer);
      tch.unsub();
    }
    this.tickerChannels.clear();

    this.wss.close();
  }

  private send(ws: WebSocket, msg: ServerWsMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  private handleConnection(ws: WebSocket): void {
    this.clientStates.set(ws, {
      klineSubs: new Set(),
      tickerSubs: new Set(),
    });

    ws.on('error', () => {
      // Ignore client socket errors (e.g. abrupt tab close / ECONNRESET)
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as ClientWsMessage;
        this.handleMessage(ws, msg);
      } catch {
        // Ignore malformed client message
      }
    });

    ws.on('close', () => {
      const state = this.clientStates.get(ws);
      if (state) {
        for (const key of state.klineSubs) {
          this.removeClientFromKline(ws, key);
        }
        for (const sym of state.tickerSubs) {
          this.removeClientFromTicker(ws, sym);
        }
        this.clientStates.delete(ws);
      }
    });
  }

  private handleMessage(ws: WebSocket, msg: ClientWsMessage): void {
    if (msg.op === 'ping') {
      this.send(ws, { type: 'pong' });
      return;
    }

    if (msg.op === 'sub') {
      const symbol = msg.symbol?.trim().toUpperCase();
      const tf = msg.tf;
      if (!symbol || !TIMEFRAMES.includes(tf)) return;
      this.subscribeKline(ws, symbol, tf);
      return;
    }

    if (msg.op === 'unsub') {
      const symbol = msg.symbol?.trim().toUpperCase();
      const tf = msg.tf;
      if (!symbol || !TIMEFRAMES.includes(tf)) return;
      const key = `${symbol}:${tf}`;
      this.clientStates.get(ws)?.klineSubs.delete(key);
      this.removeClientFromKline(ws, key);
      return;
    }

    if (msg.op === 'sub_ticker' && Array.isArray(msg.symbols)) {
      const desired = new Set(
        msg.symbols
          .map((s) => s.trim().toUpperCase())
          .filter((s) => /^[A-Z0-9_]{2,20}$/.test(s))
          .slice(0, 100),
      );
      const state = this.clientStates.get(ws);
      if (!state) return;

      for (const existing of Array.from(state.tickerSubs)) {
        if (!desired.has(existing)) {
          state.tickerSubs.delete(existing);
          this.removeClientFromTicker(ws, existing);
        }
      }
      for (const sym of desired) {
        if (!state.tickerSubs.has(sym)) {
          state.tickerSubs.add(sym);
          this.subscribeTicker(ws, sym);
        }
      }
    }
  }

  private subscribeKline(ws: WebSocket, symbol: string, tf: Timeframe): void {
    const key = `${symbol}:${tf}`;
    const state = this.clientStates.get(ws);
    state?.klineSubs.add(key);

    let channel = this.channels.get(key);
    if (!channel) {
      const clients = new Set<WebSocket>([ws]);
      const createdChannel: StreamChannel = {
        key,
        symbol,
        tf,
        clients,
        lastStatus: 'reconnecting',
        unsub: () => {},
      };
      createdChannel.unsub = this.adapter.subscribe(symbol, tf, {
        onCandle: (candle) => {
          this.cache.upsertCandle(symbol, tf, candle);
          this.alertEngine.evaluatePrice(symbol, candle.close);
          const payload = JSON.stringify({
            type: 'candle',
            symbol,
            tf,
            candle,
          } satisfies ServerWsMessage);
          for (const client of createdChannel.clients) {
            if (client.readyState === WebSocket.OPEN) {
              client.send(payload);
            }
          }
        },
        onSync: (candles) => {
          this.cache.setHistory(symbol, tf, candles);
          const payload = JSON.stringify({
            type: 'candles_sync',
            symbol,
            tf,
            candles,
          } satisfies ServerWsMessage);
          for (const client of createdChannel.clients) {
            if (client.readyState === WebSocket.OPEN) {
              client.send(payload);
            }
          }
        },
        onStatus: (statusState, endpoint, message) => {
          createdChannel.lastStatus = statusState;
          createdChannel.lastEndpoint = endpoint;
          const payload = JSON.stringify({
            type: 'status',
            state: statusState,
            endpoint,
            message,
          } satisfies ServerWsMessage);
          for (const client of createdChannel.clients) {
            if (client.readyState === WebSocket.OPEN) {
              client.send(payload);
            }
          }
        },
      });
      this.channels.set(key, createdChannel);
      channel = createdChannel;
    } else {
      if (channel.cleanupTimer) {
        clearTimeout(channel.cleanupTimer);
        channel.cleanupTimer = undefined;
      }
      channel.clients.add(ws);
      this.send(ws, {
        type: 'status',
        state: channel.lastStatus,
        endpoint: channel.lastEndpoint,
      });
    }
  }

  private removeClientFromKline(ws: WebSocket, key: string): void {
    const channel = this.channels.get(key);
    if (!channel) return;
    channel.clients.delete(ws);
    if (channel.clients.size === 0 && !channel.cleanupTimer) {
      channel.cleanupTimer = setTimeout(() => {
        if (channel.clients.size === 0) {
          channel.unsub();
          this.channels.delete(key);
        }
      }, 5000);
    }
  }

  private subscribeTicker(ws: WebSocket, symbol: string): void {
    let channel = this.tickerChannels.get(symbol);
    if (!channel) {
      const clients = new Set<WebSocket>([ws]);
      const created: TickerChannel = {
        symbol,
        clients,
        unsub: () => {},
      };
      created.unsub = this.adapter.subscribeTicker(symbol, (ticker) => {
        this.alertEngine.evaluatePrice(ticker.symbol, ticker.lastPrice);
        const payload = JSON.stringify({
          type: 'ticker',
          ticker,
        } satisfies ServerWsMessage);
        for (const client of created.clients) {
          if (client.readyState === WebSocket.OPEN) {
            client.send(payload);
          }
        }
      });
      this.tickerChannels.set(symbol, created);
      channel = created;
    } else {
      if (channel.cleanupTimer) {
        clearTimeout(channel.cleanupTimer);
        channel.cleanupTimer = undefined;
      }
      channel.clients.add(ws);
    }
  }

  private removeClientFromTicker(ws: WebSocket, symbol: string): void {
    const channel = this.tickerChannels.get(symbol);
    if (!channel) return;
    channel.clients.delete(ws);
    if (channel.clients.size === 0 && !channel.cleanupTimer) {
      channel.cleanupTimer = setTimeout(() => {
        if (channel.clients.size === 0) {
          channel.unsub();
          this.tickerChannels.delete(symbol);
        }
      }, 5000);
    }
  }
}
