import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { formatDateTimeInZone } from '@view-trade/shared';
import { useTerminalStore } from '../store/useTerminalStore.js';

function formatPrice(val: number): string {
  if (!Number.isFinite(val)) return '--';
  if (Math.abs(val) >= 1000) return val.toFixed(2);
  if (Math.abs(val) >= 1) return val.toFixed(4);
  return val.toFixed(6);
}

export const ReplayBar: React.FC = () => {
  const replayActive = useTerminalStore((s) => s.replayActive);
  const replaySelectingStart = useTerminalStore((s) => s.replaySelectingStart);
  const replayIndex = useTerminalStore((s) => s.replayIndex);
  const replayPlaying = useTerminalStore((s) => s.replayPlaying);
  const replaySpeed = useTerminalStore((s) => s.replaySpeed);
  const candles = useTerminalStore((s) => s.candles);
  const tf = useTerminalStore((s) => s.tf);
  const symbol = useTerminalStore((s) => s.symbol);
  const backtestBalance = useTerminalStore((s) => s.backtestBalance);
  const backtestTrades = useTerminalStore((s) => s.backtestTrades);
  const timezone = useTerminalStore((s) => s.settings.timezone || 'Asia/Karachi');
  const hour12 = useTerminalStore((s) => s.settings.timeFormat !== '24h');

  const enterReplaySelectMode = useTerminalStore((s) => s.enterReplaySelectMode);
  const exitReplay = useTerminalStore((s) => s.exitReplay);
  const stepReplay = useTerminalStore((s) => s.stepReplay);
  const toggleReplayPlay = useTerminalStore((s) => s.toggleReplayPlay);
  const setReplaySpeed = useTerminalStore((s) => s.setReplaySpeed);
  const startReplay = useTerminalStore((s) => s.startReplay);
  const openBacktestTrade = useTerminalStore((s) => s.openBacktestTrade);
  const closeBacktestTrade = useTerminalStore((s) => s.closeBacktestTrade);
  const resetBacktest = useTerminalStore((s) => s.resetBacktest);

  const [qtyStr, setQtyStr] = useState('1');
  const [slStr, setSlStr] = useState('');
  const [tpStr, setTpStr] = useState('');
  const [showTrades, setShowTrades] = useState(false);

  // Playback timer loop
  useEffect(() => {
    if (!replayActive || !replayPlaying) return;
    const intervalMs = Math.max(80, Math.round(1000 / replaySpeed));
    const timer = setInterval(() => {
      stepReplay(1);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [replayActive, replayPlaying, replaySpeed, stepReplay]);

  if (!replayActive || candles.length === 0) return null;

  const currentBar = candles[Math.min(replayIndex, candles.length - 1)];
  const currentPrice = currentBar?.close ?? 0;

  const openTrades = backtestTrades.filter((t) => t.status === 'open');
  const closedTrades = backtestTrades.filter((t) => t.status !== 'open');
  const unrealizedPnl = openTrades.reduce((acc, t) => {
    const dir = t.side === 'long' ? 1 : -1;
    return acc + (currentPrice - t.entryPrice) * dir * t.qty;
  }, 0);
  const equity = backtestBalance + unrealizedPnl;
  const totalPnl = equity - 10000;
  const wins = closedTrades.filter((t) => t.pnl > 0).length;
  const winRate = closedTrades.length > 0 ? (wins / closedTrades.length) * 100 : 0;

  const barDate = currentBar
    ? formatDateTimeInZone(currentBar.time, timezone, hour12)
    : '--';

  const handleOrder = (side: 'long' | 'short') => {
    const qty = Number(qtyStr) || 1;
    const sl = slStr.trim() ? Number(slStr) : undefined;
    const tp = tpStr.trim() ? Number(tpStr) : undefined;
    openBacktestTrade(side, qty, sl, tp);
  };

  return (
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 w-[min(96%,860px)] rounded-2xl vt-glass-floating p-2.5 flex flex-col gap-2 text-xs">
      {/* Expandable Backtest Trade Log */}
      {showTrades && (
        <div className="max-h-44 overflow-y-auto rounded-lg border border-[var(--vt-border)] bg-[var(--vt-bg)]/80 p-2 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--vt-muted)] pb-1 border-b border-[var(--vt-border)]">
            <span>
              Backtest Log ({symbol} • {tf}) — Closed: {closedTrades.length} | Win Rate:{' '}
              {winRate.toFixed(0)}%
            </span>
            <button
              type="button"
              onClick={resetBacktest}
              className="flex items-center gap-1 text-[var(--vt-muted)] hover:text-vt-down"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Account
            </button>
          </div>

          {backtestTrades.length === 0 && (
            <div className="py-3 text-center text-[11px] text-[var(--vt-muted)]">
              Place a Long or Short paper trade below and step bars forward to backtest.
            </div>
          )}

          {backtestTrades.map((t) => {
            const dir = t.side === 'long' ? 1 : -1;
            const livePnl =
              t.status === 'open'
                ? (currentPrice - t.entryPrice) * dir * t.qty
                : t.pnl;
            return (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 py-1 px-2 rounded bg-[var(--vt-elevated)]/60 font-mono text-[11px]"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`uppercase font-semibold ${
                      t.side === 'long' ? 'text-vt-up' : 'text-vt-down'
                    }`}
                  >
                    {t.side}
                  </span>
                  <span>
                    {t.qty} @ {formatPrice(t.entryPrice)}
                  </span>
                  {t.stopLoss && (
                    <span className="text-[var(--vt-muted)]">SL:{formatPrice(t.stopLoss)}</span>
                  )}
                  {t.takeProfit && (
                    <span className="text-[var(--vt-muted)]">TP:{formatPrice(t.takeProfit)}</span>
                  )}
                  <span className="text-[10px] px-1 rounded bg-[var(--vt-bg)] text-[var(--vt-muted)] uppercase">
                    {t.status}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className={livePnl >= 0 ? 'text-vt-up' : 'text-vt-down'}>
                    {livePnl >= 0 ? '+' : ''}
                    ${livePnl.toFixed(2)}
                  </span>
                  {t.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => closeBacktestTrade(t.id)}
                      className="px-1.5 py-0.5 rounded bg-[var(--vt-bg)] border border-[var(--vt-border)] hover:border-vt-accent text-[10px]"
                    >
                      Close
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Main Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Replay Transport */}
        <div className="flex items-center gap-1">
          <span className="px-2 py-0.5 rounded bg-vt-accent/20 text-vt-accent font-mono text-[11px] font-semibold">
            REPLAY • {tf}
          </span>

          <button
            type="button"
            onClick={enterReplaySelectMode}
            title="Click a candle on the chart to jump replay there"
            className={`h-7 px-2 rounded-lg border flex items-center gap-1 text-[11px] ${
              replaySelectingStart
                ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                : 'border-[var(--vt-border)] bg-[var(--vt-elevated)] hover:border-vt-accent'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {replaySelectingStart ? 'Click Candle...' : 'Jump'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => stepReplay(-1)}
            title="Step Back 1 Bar"
            className="w-7 h-7 rounded-lg border border-[var(--vt-border)] bg-[var(--vt-elevated)] flex items-center justify-center hover:border-vt-accent"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleReplayPlay}
            title={replayPlaying ? 'Pause' : 'Play'}
            className="w-8 h-7 rounded-lg bg-vt-accent text-white flex items-center justify-center hover:opacity-90"
          >
            {replayPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => stepReplay(1)}
            title="Step Forward 1 Bar"
            className="w-7 h-7 rounded-lg border border-[var(--vt-border)] bg-[var(--vt-elevated)] flex items-center justify-center hover:border-vt-accent"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <select
            aria-label="Replay speed"
            value={replaySpeed}
            onChange={(e) => setReplaySpeed(Number(e.target.value) as 1 | 2 | 5 | 10)}
            className="h-7 px-1.5 rounded-lg bg-[var(--vt-elevated)] border border-[var(--vt-border)] font-mono text-[11px]"
          >
            <option value={1}>1x</option>
            <option value={2}>2x</option>
            <option value={5}>5x</option>
            <option value={10}>10x</option>
          </select>
        </div>

        {/* Scrubber & Bar Time */}
        <div className="flex items-center gap-2 flex-1 min-w-[160px]">
          <input
            type="range"
            min={5}
            max={Math.max(5, candles.length - 1)}
            value={replayIndex}
            onChange={(e) => startReplay(Number(e.target.value))}
            className="flex-1 accent-vt-accent"
          />
          <span className="font-mono text-[10px] text-[var(--vt-muted)] shrink-0">
            {barDate} ({replayIndex + 1}/{candles.length})
          </span>
        </div>

        {/* Exit Replay */}
        <button
          type="button"
          onClick={exitReplay}
          title="Exit Backtest / Replay"
          className="h-7 px-2 rounded-lg border border-[var(--vt-border)] hover:border-vt-down text-[var(--vt-muted)] hover:text-vt-down flex items-center gap-1"
        >
          <X className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Exit</span>
        </button>
      </div>

      {/* Paper Backtest Simulator Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--vt-border)]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleOrder('long')}
            className="h-7 px-2.5 rounded-lg bg-vt-up/90 hover:bg-vt-up text-white font-semibold flex items-center gap-1"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            Buy / Long
          </button>
          <button
            type="button"
            onClick={() => handleOrder('short')}
            className="h-7 px-2.5 rounded-lg bg-vt-down/90 hover:bg-vt-down text-white font-semibold flex items-center gap-1"
          >
            <TrendingDown className="w-3.5 h-3.5" />
            Sell / Short
          </button>

          <label className="flex items-center gap-1 text-[11px] text-[var(--vt-muted)]">
            <span>Qty</span>
            <input
              type="number"
              step="any"
              min="0.001"
              value={qtyStr}
              onChange={(e) => setQtyStr(e.target.value)}
              className="w-14 h-7 px-1.5 rounded-lg bg-[var(--vt-bg)] border border-[var(--vt-border)] font-mono text-[var(--vt-text)]"
            />
          </label>

          <input
            type="number"
            step="any"
            value={slStr}
            onChange={(e) => setSlStr(e.target.value)}
            placeholder="SL price"
            className="w-20 h-7 px-1.5 rounded-lg bg-[var(--vt-bg)] border border-[var(--vt-border)] font-mono text-[11px] text-[var(--vt-text)]"
          />
          <input
            type="number"
            step="any"
            value={tpStr}
            onChange={(e) => setTpStr(e.target.value)}
            placeholder="TP price"
            className="w-20 h-7 px-1.5 rounded-lg bg-[var(--vt-bg)] border border-[var(--vt-border)] font-mono text-[11px] text-[var(--vt-text)]"
          />
        </div>

        <div className="flex items-center gap-3 font-mono text-[11px]">
          <div>
            <span className="text-[var(--vt-muted)]">Equity: </span>
            <span className="font-semibold text-[var(--vt-text)]">
              ${equity.toFixed(2)}
            </span>
          </div>
          <div>
            <span className="text-[var(--vt-muted)]">PnL: </span>
            <span className={totalPnl >= 0 ? 'text-vt-up' : 'text-vt-down'}>
              {totalPnl >= 0 ? '+' : ''}${totalPnl.toFixed(2)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowTrades((v) => !v)}
            className="h-7 px-2 rounded-lg border border-[var(--vt-border)] bg-[var(--vt-elevated)] flex items-center gap-1 hover:border-vt-accent"
          >
            <span>Trades ({backtestTrades.length})</span>
            {showTrades ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
