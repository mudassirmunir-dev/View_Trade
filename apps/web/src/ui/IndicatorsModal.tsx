import React from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { IndicatorConfig, IndicatorType } from '@view-trade/shared';
import { useTerminalStore } from '../store/useTerminalStore.js';

const INDICATOR_CATALOG: Array<{
  type: IndicatorType;
  label: string;
  desc: string;
  defaultLength: number;
  defaultColor: string;
  params?: Record<string, number>;
}> = [
  { type: 'ema', label: 'EMA', desc: 'Exponential Moving Average (Overlay)', defaultLength: 20, defaultColor: '#2962ff' },
  { type: 'sma', label: 'SMA', desc: 'Simple Moving Average (Overlay)', defaultLength: 50, defaultColor: '#06b6d4' },
  { type: 'bb', label: 'Bollinger Bands', desc: 'Volatility Bands (20, 2)', defaultLength: 20, defaultColor: '#ec4899', params: { stdDev: 2 } },
  { type: 'vwap', label: 'VWAP', desc: 'Daily Session Volume-Weighted Avg Price', defaultLength: 1, defaultColor: '#eab308' },
  { type: 'rsi', label: 'RSI', desc: 'Wilder Relative Strength Index (Pane)', defaultLength: 14, defaultColor: '#a855f7' },
  { type: 'macd', label: 'MACD', desc: 'Moving Avg Convergence Divergence (Pane)', defaultLength: 12, defaultColor: '#2962ff', params: { fast: 12, slow: 26, signal: 9 } },
  { type: 'atr', label: 'ATR', desc: 'Average True Range Volatility (Pane)', defaultLength: 14, defaultColor: '#f97316' },
];

export const IndicatorsModal: React.FC = () => {
  const open = useTerminalStore((s) => s.showIndicators);
  const indicators = useTerminalStore((s) => s.settings.indicators);
  const setPanel = useTerminalStore((s) => s.setPanel);
  const updateSettings = useTerminalStore((s) => s.updateSettings);

  if (!open) return null;

  const addIndicator = (entry: (typeof INDICATOR_CATALOG)[number]) => {
    const newInd: IndicatorConfig = {
      id: `${entry.type}-${Date.now()}`,
      type: entry.type,
      enabled: true,
      length: entry.defaultLength,
      color: entry.defaultColor,
      lineWidth: 2,
      params: entry.params ? { ...entry.params } : undefined,
    };
    updateSettings((prev) => ({
      ...prev,
      indicators: [...prev.indicators, newInd],
    }));
  };

  const updateIndicator = (id: string, patch: Partial<IndicatorConfig>) => {
    updateSettings((prev) => ({
      ...prev,
      indicators: prev.indicators.map((ind) =>
        ind.id === id ? { ...ind, ...patch } : ind,
      ),
    }));
  };

  const removeIndicator = (id: string) => {
    updateSettings((prev) => ({
      ...prev,
      indicators: prev.indicators.filter((ind) => ind.id !== id),
    }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
      onClick={() => setPanel('showIndicators', false)}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl vt-glass-floating overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--vt-border)] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--vt-text)]">
            Technical Indicators
          </h2>
          <button
            type="button"
            onClick={() => setPanel('showIndicators', false)}
            className="text-[var(--vt-muted)] hover:text-[var(--vt-text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Active Indicators & Per-Indicator Settings (FR-25) */}
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--vt-muted)]">
              Active on Chart
            </h3>
            {indicators.length === 0 && (
              <div className="p-3 rounded border border-[var(--vt-border)] text-xs text-[var(--vt-muted)]">
                No indicators configured. Add one from the catalog.
              </div>
            )}

            {indicators.map((ind) => (
              <div
                key={ind.id}
                className="p-2.5 rounded border border-[var(--vt-border)] bg-[var(--vt-bg)] flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs font-medium text-[var(--vt-text)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ind.enabled}
                      onChange={(e) =>
                        updateIndicator(ind.id, { enabled: e.target.checked })
                      }
                      className="accent-vt-accent"
                    />
                    <span className="uppercase font-mono">{ind.type}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => removeIndicator(ind.id)}
                    title="Remove Indicator"
                    className="text-[var(--vt-muted)] hover:text-vt-down"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {ind.type !== 'vwap' && ind.type !== 'macd' && (
                    <label className="flex items-center gap-1 text-[var(--vt-muted)]">
                      <span>Len</span>
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={ind.length}
                        onChange={(e) =>
                          updateIndicator(ind.id, {
                            length: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-14 h-6 px-1.5 rounded bg-[var(--vt-panel)] border border-[var(--vt-border)] font-mono text-[var(--vt-text)]"
                      />
                    </label>
                  )}

                  <label className="flex items-center gap-1 text-[var(--vt-muted)]">
                    <span>Width</span>
                    <input
                      type="number"
                      min={1}
                      max={4}
                      value={ind.lineWidth}
                      onChange={(e) =>
                        updateIndicator(ind.id, {
                          lineWidth: Math.min(4, Math.max(1, Number(e.target.value) || 1)),
                        })
                      }
                      className="w-11 h-6 px-1.5 rounded bg-[var(--vt-panel)] border border-[var(--vt-border)] font-mono text-[var(--vt-text)]"
                    />
                  </label>

                  <label className="flex items-center gap-1 text-[var(--vt-muted)]">
                    <span>Color</span>
                    <input
                      type="color"
                      value={ind.color}
                      onChange={(e) =>
                        updateIndicator(ind.id, { color: e.target.value })
                      }
                      className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>

          {/* Add Indicator Catalog */}
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--vt-muted)]">
              Add Indicator
            </h3>
            <div className="flex flex-col gap-1.5">
              {INDICATOR_CATALOG.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => addIndicator(item)}
                  className="p-2.5 rounded border border-[var(--vt-border)] bg-[var(--vt-bg)] hover:border-vt-accent text-left flex items-center justify-between gap-2 transition-colors"
                >
                  <div>
                    <div className="text-xs font-semibold text-[var(--vt-text)]">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-[var(--vt-muted)]">
                      {item.desc}
                    </div>
                  </div>
                  <Plus className="w-4 h-4 text-vt-accent shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
