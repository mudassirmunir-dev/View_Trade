import type { Alert } from '@view-trade/shared';
import type { TerminalRepository } from '../db/repositories.js';
import type { MarketDataAdapter } from '../providers/types.js';

export type AlertTriggeredCallback = (payload: {
  id: string;
  symbol: string;
  price: number;
  condition: Alert['condition'];
  message: string;
  triggeredAt: number;
}) => void;

export function shouldTriggerAlert(
  alert: Pick<Alert, 'condition' | 'price' | 'active'>,
  currentPrice: number,
  previousPrice?: number,
  currentRsi?: number,
): boolean {
  if (!alert.active) return false;
  if (alert.condition === 'above') {
    return currentPrice >= alert.price;
  }
  if (alert.condition === 'below') {
    return currentPrice <= alert.price;
  }
  if (alert.condition === 'rsi_above') {
    return currentRsi !== undefined && currentRsi >= alert.price;
  }
  if (alert.condition === 'rsi_below') {
    return currentRsi !== undefined && currentRsi <= alert.price;
  }
  // 'cross': fires if price crossed from either side, or hits exact target
  if (previousPrice === undefined) {
    return currentPrice === alert.price;
  }
  const crossedUp = previousPrice < alert.price && currentPrice >= alert.price;
  const crossedDown = previousPrice > alert.price && currentPrice <= alert.price;
  return crossedUp || crossedDown;
}

function computeLatestWilderRsi(closes: number[], length = 14): number | undefined {
  if (closes.length <= length) return undefined;
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= length; i++) {
    const diff = closes[i]! - closes[i - 1]!;
    if (diff >= 0) gainSum += diff;
    else lossSum += -diff;
  }
  let avgGain = gainSum / length;
  let avgLoss = lossSum / length;
  for (let i = length + 1; i < closes.length; i++) {
    const diff = closes[i]! - closes[i - 1]!;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (length - 1) + gain) / length;
    avgLoss = (avgLoss * (length - 1) + loss) / length;
  }
  if (avgLoss === 0) return avgGain === 0 ? 50 : 100;
  if (avgGain === 0) return 0;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

export class AlertEngine {
  private readonly lastPrices = new Map<string, number>();
  private readonly lastRsi = new Map<string, { value: number; updatedAt: number }>();
  private readonly symbolUnsubs = new Map<string, () => void>();

  constructor(
    private readonly repo: TerminalRepository,
    private readonly adapter: MarketDataAdapter,
    private readonly onTriggered: AlertTriggeredCallback,
  ) {}

  start(): void {
    this.syncSubscriptions();
  }

  stop(): void {
    for (const unsub of this.symbolUnsubs.values()) {
      unsub();
    }
    this.symbolUnsubs.clear();
  }

  /**
   * Ensures background ticker streams stay open for every symbol with an active alert,
   * so alerts fire server-side even when no browser tab is open (FR-72).
   */
  syncSubscriptions(): void {
    const activeAlerts = this.repo.getAlerts(true);
    const neededSymbols = new Set(activeAlerts.map((a) => a.symbol.toUpperCase()));

    for (const [sym, unsub] of this.symbolUnsubs.entries()) {
      if (!neededSymbols.has(sym)) {
        unsub();
        this.symbolUnsubs.delete(sym);
      }
    }

    for (const sym of neededSymbols) {
      if (!this.symbolUnsubs.has(sym)) {
        const unsub = this.adapter.subscribeTicker(sym, (ticker) => {
          this.evaluatePrice(ticker.symbol, ticker.lastPrice);
        });
        this.symbolUnsubs.set(sym, unsub);
      }
    }
  }

  evaluatePrice(symbol: string, currentPrice: number): void {
    const cleanSymbol = symbol.toUpperCase();
    const prevPrice = this.lastPrices.get(cleanSymbol);
    this.lastPrices.set(cleanSymbol, currentPrice);

    const activeAlerts = this.repo
      .getAlerts(true)
      .filter((a) => a.symbol === cleanSymbol);

    if (activeAlerts.length === 0) return;

    const needsRsi = activeAlerts.some(
      (a) => a.condition === 'rsi_above' || a.condition === 'rsi_below',
    );
    const cachedRsi = this.lastRsi.get(cleanSymbol);
    if (needsRsi && (!cachedRsi || Date.now() - cachedRsi.updatedAt > 15_000)) {
      void this.adapter
        .getCandles(cleanSymbol, '1h', 50)
        .then((candles) => {
          const rsiVal = computeLatestWilderRsi(
            candles.map((c) => c.close),
            14,
          );
          if (rsiVal !== undefined) {
            this.lastRsi.set(cleanSymbol, { value: rsiVal, updatedAt: Date.now() });
          }
        })
        .catch(() => {});
    }

    for (const alert of activeAlerts) {
      if (shouldTriggerAlert(alert, currentPrice, prevPrice, cachedRsi?.value)) {
        const triggeredAt = Date.now();
        this.repo.triggerAlert(alert.id, triggeredAt);
        this.onTriggered({
          id: alert.id,
          symbol: cleanSymbol,
          price: currentPrice,
          condition: alert.condition,
          message: alert.message,
          triggeredAt,
        });
      }
    }

    const remaining = this.repo
      .getAlerts(true)
      .some((a) => a.symbol === cleanSymbol);
    if (!remaining) {
      const unsub = this.symbolUnsubs.get(cleanSymbol);
      if (unsub) {
        unsub();
        this.symbolUnsubs.delete(cleanSymbol);
      }
    }
  }
}
