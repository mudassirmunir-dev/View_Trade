import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  Pause,
  Play,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { formatDateTimeInZone, type AlertCondition } from '@view-trade/shared';
import { useTerminalStore } from '../store/useTerminalStore.js';
import {
  playAlertChime,
  requestBrowserNotificationPermission,
} from '../utils/sound.js';

export const AlertsModal: React.FC = () => {
  const open = useTerminalStore((s) => s.showAlerts);
  const prefillAlertPrice = useTerminalStore((s) => s.prefillAlertPrice);
  const alerts = useTerminalStore((s) => s.alerts);
  const symbol = useTerminalStore((s) => s.symbol);
  const candles = useTerminalStore((s) => s.candles);
  const tickers = useTerminalStore((s) => s.tickers);
  const timezone = useTerminalStore((s) => s.settings.timezone || 'Asia/Karachi');
  const hour12 = useTerminalStore((s) => s.settings.timeFormat !== '24h');

  const setPanel = useTerminalStore((s) => s.setPanel);
  const setSymbolAndTf = useTerminalStore((s) => s.setSymbolAndTf);
  const tf = useTerminalStore((s) => s.tf);
  const createAlert = useTerminalStore((s) => s.createAlert);
  const toggleAlert = useTerminalStore((s) => s.toggleAlert);
  const deleteAlert = useTerminalStore((s) => s.deleteAlert);
  const clearAlerts = useTerminalStore((s) => s.clearAlerts);
  const pushToast = useTerminalStore((s) => s.pushToast);

  const currentPrice =
    tickers[symbol]?.lastPrice ?? candles[candles.length - 1]?.close ?? 0;
  const latestPriceRef = useRef(currentPrice);
  latestPriceRef.current = currentPrice;

  const [alertSymbol, setAlertSymbol] = useState(symbol);
  const [condition, setCondition] = useState<AlertCondition>('cross');
  const [priceStr, setPriceStr] = useState('');
  const [message, setMessage] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'active' | 'triggered' | 'symbol'>('all');
  const [notifPerm, setNotifPerm] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'denied',
  );

  // Initialize inputs ONLY when opening modal or changing symbol/prefill — NEVER overwrite while live price ticks
  useEffect(() => {
    if (!open) return;
    setAlertSymbol(symbol);
    if (prefillAlertPrice !== null && Number.isFinite(prefillAlertPrice)) {
      setPriceStr(String(prefillAlertPrice));
    } else if (latestPriceRef.current > 0) {
      setPriceStr(String(latestPriceRef.current));
    }
  }, [open, symbol, prefillAlertPrice]);

  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      if (filterMode === 'active') return a.active;
      if (filterMode === 'triggered') return !a.active;
      if (filterMode === 'symbol') return a.symbol === symbol;
      return true;
    });
  }, [alerts, filterMode, symbol]);

  const triggeredCount = useMemo(
    () => alerts.filter((a) => !a.active).length,
    [alerts],
  );

  if (!open) return null;

  const handleConditionChange = (nextCond: AlertCondition) => {
    setCondition(nextCond);
    if (nextCond === 'rsi_above') {
      setPriceStr('70');
    } else if (nextCond === 'rsi_below') {
      setPriceStr('30');
    } else if (condition === 'rsi_above' || condition === 'rsi_below') {
      if (prefillAlertPrice !== null && Number.isFinite(prefillAlertPrice)) {
        setPriceStr(String(prefillAlertPrice));
      } else if (latestPriceRef.current > 0) {
        setPriceStr(String(latestPriceRef.current));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(priceStr);
    if (!Number.isFinite(price) || price <= 0) {
      pushToast({
        title: 'Invalid Price',
        message: 'Enter a valid positive target value.',
        variant: 'error',
      });
      return;
    }
    try {
      await createAlert({
        symbol: alertSymbol.trim().toUpperCase(),
        condition,
        price,
        message: message.trim() || undefined,
      });
      setMessage('');
    } catch (err) {
      pushToast({
        title: 'Alert Error',
        message: err instanceof Error ? err.message : 'Failed to create alert',
        variant: 'error',
      });
    }
  };

  const enableNotifications = async () => {
    const res = await requestBrowserNotificationPermission();
    setNotifPerm(res);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/[0.65] p-3"
      onClick={() => setPanel('showAlerts', false)}
    >
      <div
        className="w-full max-w-xl rounded-2xl vt-glass-floating overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--vt-border)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 shrink-0 text-vt-accent" />
            <h2 className="text-sm font-semibold text-[var(--vt-text)]">
              Price & Indicator Alerts ({alerts.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setPanel('showAlerts', false)}
            className="text-[var(--vt-muted)] hover:text-[var(--vt-text)]"
          >
            <X className="w-4 h-4 shrink-0" />
          </button>
        </div>

        <div className="p-4 flex flex-col gap-3.5">
          {/* Notification & Sound Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--vt-bg)]/60 border border-[var(--vt-border)] text-xs">
            <span className="text-[var(--vt-muted)]">
              Evaluated server-side even when tab is closed.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={playAlertChime}
                className="flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--vt-border)] bg-[var(--vt-elevated)] hover:border-vt-accent"
              >
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                Test Sound
              </button>
              {notifPerm !== 'granted' && (
                <button
                  type="button"
                  onClick={() => void enableNotifications()}
                  className="px-2 py-1 rounded-lg bg-vt-accent text-white"
                >
                  Enable Notifications
                </button>
              )}
            </div>
          </div>

          {/* Create Alert Form */}
          <form onSubmit={handleSubmit} className="grid grid-cols-12 gap-2 text-xs">
            <input
              type="text"
              value={alertSymbol}
              onChange={(e) => setAlertSymbol(e.target.value.toUpperCase())}
              placeholder="Symbol"
              className="col-span-4 h-8 px-2 rounded-lg bg-[var(--vt-bg)]/70 border border-[var(--vt-border)] font-mono text-[var(--vt-text)]"
            />
            <select
              value={condition}
              onChange={(e) => handleConditionChange(e.target.value as AlertCondition)}
              className="col-span-4 h-8 px-2 rounded-lg bg-[var(--vt-bg)]/70 border border-[var(--vt-border)] text-[var(--vt-text)]"
            >
              <option value="cross">Price Crossing</option>
              <option value="above">Price Above</option>
              <option value="below">Price Below</option>
              <option value="rsi_above">RSI(14) Above</option>
              <option value="rsi_below">RSI(14) Below</option>
            </select>
            <input
              type="number"
              step="any"
              value={priceStr}
              onChange={(e) => setPriceStr(e.target.value)}
              placeholder="Target price"
              className="col-span-4 h-8 px-2 rounded-lg bg-[var(--vt-bg)]/70 border border-[var(--vt-border)] font-mono text-[var(--vt-text)]"
            />
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Optional note (e.g. Breakout level)"
              className="col-span-9 h-8 px-2 rounded-lg bg-[var(--vt-bg)]/70 border border-[var(--vt-border)] text-[var(--vt-text)]"
            />
            <button
              type="submit"
              className="col-span-3 h-8 rounded-lg bg-vt-accent text-white font-medium hover:opacity-90"
            >
              Create
            </button>
          </form>

          {/* Filter & Bulk Delete Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'all', label: `All (${alerts.length})` },
                  { id: 'active', label: `Active (${alerts.filter((a) => a.active).length})` },
                  { id: 'triggered', label: `Triggered (${triggeredCount})` },
                  { id: 'symbol', label: symbol },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={`px-2 py-1 rounded-md font-medium transition-colors ${
                    filterMode === tab.id
                      ? 'bg-vt-accent text-white'
                      : 'bg-[var(--vt-elevated)] text-[var(--vt-muted)] hover:text-[var(--vt-text)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {alerts.length > 0 && (
              <div className="flex items-center gap-1.5">
                {triggeredCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void clearAlerts({ onlyTriggered: true })}
                    className="px-2 py-1 rounded-md border border-[var(--vt-border)] text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:border-vt-accent"
                  >
                    Clear Triggered
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void clearAlerts()}
                  className="px-2 py-1 rounded-md border border-vt-down/30 text-vt-down hover:bg-vt-down/15 flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3 shrink-0" />
                  Delete All
                </button>
              </div>
            )}
          </div>

          {/* Alert List */}
          <div className="max-h-64 overflow-y-auto flex flex-col gap-1.5">
            {filteredAlerts.length === 0 && (
              <div className="p-4 text-center text-xs text-[var(--vt-muted)] border border-[var(--vt-border)] rounded-xl">
                {alerts.length === 0
                  ? 'No alerts created yet.'
                  : 'No alerts match the selected filter.'}
              </div>
            )}

            {filteredAlerts.map((a) => (
              <div
                key={a.id}
                className="p-2.5 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)]/60 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono">
                    {a.active ? (
                      <BellRing className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                    ) : (
                      <BellOff className="w-3.5 h-3.5 shrink-0 text-[var(--vt-muted)]" />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPanel('showAlerts', false);
                        void setSymbolAndTf(a.symbol, tf);
                      }}
                      title={`Jump to ${a.symbol}`}
                      className="font-semibold text-[var(--vt-text)] hover:text-vt-accent underline-offset-2 hover:underline"
                    >
                      {a.symbol}
                    </button>
                    <span className="text-[var(--vt-muted)]">{a.condition}</span>
                    <span className="text-vt-accent font-semibold">{a.price}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] ${
                        a.active
                          ? 'bg-vt-up/15 text-vt-up'
                          : 'bg-[var(--vt-elevated)] text-[var(--vt-muted)]'
                      }`}
                    >
                      {a.active ? 'Active' : 'Triggered / Paused'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--vt-muted)] truncate mt-0.5">
                    {a.message}
                    {a.triggeredAt && (
                      <span className="ml-2 font-mono text-[10px]">
                        • {formatDateTimeInZone(Math.floor(a.triggeredAt / 1000), timezone, hour12)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => void toggleAlert(a.id, !a.active)}
                    title={a.active ? 'Pause Alert' : 'Re-arm / Activate Alert'}
                    className="px-2 py-1 rounded-lg border border-[var(--vt-border)] bg-[var(--vt-elevated)] text-[11px] hover:border-vt-accent flex items-center gap-1"
                  >
                    {a.active ? (
                      <>
                        <Pause className="w-3 h-3 shrink-0" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 shrink-0 text-vt-up" />
                        <span>Re-arm</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteAlert(a.id)}
                    className="p-1.5 rounded-lg text-[var(--vt-muted)] hover:text-vt-down hover:bg-vt-down/10"
                    title="Delete Alert"
                    aria-label="Delete Alert"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
