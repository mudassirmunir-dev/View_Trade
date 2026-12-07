import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  type ChartType,
  type SessionConfig,
} from '@view-trade/shared';
import { useTerminalStore } from '../store/useTerminalStore.js';

const TIMEZONES = [
  { value: 'Asia/Karachi', label: 'Pakistan Standard Time (PKT)' },
  { value: 'UTC', label: 'UTC' },
  { value: 'local', label: 'Browser Local Time' },
  { value: 'America/New_York', label: 'New York (ET)' },
  { value: 'Europe/London', label: 'London (GMT/BST)' },
  { value: 'Asia/Dubai', label: 'Dubai (GST)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
  { value: 'Asia/Singapore', label: 'Singapore (SGT)' },
];

export const SettingsDrawer: React.FC = () => {
  const open = useTerminalStore((s) => s.showSettings);
  const settings = useTerminalStore((s) => s.settings);
  const setPanel = useTerminalStore((s) => s.setPanel);
  const updateSettings = useTerminalStore((s) => s.updateSettings);

  if (!open) return null;

  const updateSession = (id: SessionConfig['id'], patch: Partial<SessionConfig>) => {
    updateSettings((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const toggleEmaQuick = (length: number, defaultColor: string) => {
    updateSettings((prev) => {
      const existing = prev.indicators.find(
        (i) => i.type === 'ema' && i.length === length,
      );
      if (existing) {
        return {
          ...prev,
          indicators: prev.indicators.map((i) =>
            i.id === existing.id ? { ...i, enabled: !i.enabled } : i,
          ),
        };
      }
      return {
        ...prev,
        indicators: [
          ...prev.indicators,
          {
            id: `ema-${length}`,
            type: 'ema',
            enabled: true,
            length,
            color: defaultColor,
            lineWidth: 2,
          },
        ],
      };
    });
  };

  const toggleRsiQuick = () => {
    updateSettings((prev) => {
      const existing = prev.indicators.find((i) => i.type === 'rsi');
      if (existing) {
        return {
          ...prev,
          indicators: prev.indicators.map((i) =>
            i.id === existing.id ? { ...i, enabled: !i.enabled } : i,
          ),
        };
      }
      return {
        ...prev,
        indicators: [
          ...prev.indicators,
          {
            id: 'rsi-14',
            type: 'rsi',
            enabled: true,
            length: 14,
            color: '#a855f7',
            lineWidth: 2,
          },
        ],
      };
    });
  };

  const ema20On = settings.indicators.some((i) => i.type === 'ema' && i.length === 20 && i.enabled);
  const ema50On = settings.indicators.some((i) => i.type === 'ema' && i.length === 50 && i.enabled);
  const rsiOn = settings.indicators.some((i) => i.type === 'rsi' && i.enabled);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={() => setPanel('showSettings', false)}>
      <div
        className="w-full max-w-sm h-full vt-glass-floating border-l border-[var(--vt-border)] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--vt-border)] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--vt-text)]">
            Terminal Settings
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => updateSettings(DEFAULT_SETTINGS)}
              title="Reset to Defaults"
              className="p-1 text-[var(--vt-muted)] hover:text-[var(--vt-text)]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPanel('showSettings', false)}
              className="p-1 text-[var(--vt-muted)] hover:text-[var(--vt-text)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-5 text-xs">
          {/* Theme & Appearance */}
          <section className="flex flex-col gap-2.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vt-muted)]">
              Appearance & Chart
            </h3>

            <div className="flex items-center justify-between">
              <span>Theme</span>
              <div className="flex rounded border border-[var(--vt-border)] overflow-hidden">
                {(['dark', 'light'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => updateSettings({ theme: t })}
                    className={`px-2.5 py-1 capitalize ${
                      settings.theme === t
                        ? 'bg-vt-accent text-white'
                        : 'bg-[var(--vt-bg)] text-[var(--vt-muted)]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span>Candle Style</span>
              <select
                value={settings.chartType}
                onChange={(e) =>
                  updateSettings({ chartType: e.target.value as ChartType })
                }
                className="h-7 px-2 rounded bg-[var(--vt-bg)] border border-[var(--vt-border)] text-[var(--vt-text)]"
              >
                <option value="candles">Candles</option>
                <option value="hollow">Hollow Candles</option>
                <option value="bars">Bars</option>
                <option value="line">Line</option>
                <option value="area">Area</option>
                <option value="heikin-ashi">Heikin Ashi</option>
              </select>
            </div>

            <div className="flex items-center justify-between">
              <span>Up / Down Colors</span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Up Color"
                  value={settings.upColor}
                  onChange={(e) => updateSettings({ upColor: e.target.value })}
                  className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer"
                />
                <input
                  type="color"
                  aria-label="Down Color"
                  value={settings.downColor}
                  onChange={(e) => updateSettings({ downColor: e.target.value })}
                  className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer"
                />
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span>Timezone</span>
              <select
                value={settings.timezone}
                onChange={(e) => updateSettings({ timezone: e.target.value })}
                className="h-7 px-2 rounded bg-[var(--vt-bg)] border border-[var(--vt-border)] text-[var(--vt-text)]"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz.value} value={tz.value}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between">
              <span>Clock Format</span>
              <div className="flex rounded border border-[var(--vt-border)] overflow-hidden">
                {(['12h', '24h'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => updateSettings({ timeFormat: fmt })}
                    className={`px-2.5 py-1 uppercase ${
                      (settings.timeFormat ?? '12h') === fmt
                        ? 'bg-vt-accent text-white'
                        : 'bg-[var(--vt-bg)] text-[var(--vt-muted)]'
                    }`}
                  >
                    {fmt === '12h' ? '12h AM/PM' : '24h'}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between cursor-pointer">
              <span>Liquid Glass Panels</span>
              <input
                type="checkbox"
                checked={settings.liquidGlass}
                onChange={(e) => updateSettings({ liquidGlass: e.target.checked })}
                className="accent-vt-accent"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer">
              <span>Show Grid Lines</span>
              <input
                type="checkbox"
                checked={settings.showGrid}
                onChange={(e) => updateSettings({ showGrid: e.target.checked })}
                className="accent-vt-accent"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer">
              <span>Show Volume Histogram</span>
              <input
                type="checkbox"
                checked={settings.showVolume}
                onChange={(e) => updateSettings({ showVolume: e.target.checked })}
                className="accent-vt-accent"
              />
            </label>
          </section>

          {/* Quick Indicator Toggles (FR-41) */}
          <section className="flex flex-col gap-2 pt-3 border-t border-[var(--vt-border)]">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vt-muted)]">
              Quick Overlays & RSI
            </h3>
            <label className="flex items-center justify-between cursor-pointer">
              <span>EMA 20</span>
              <input
                type="checkbox"
                checked={ema20On}
                onChange={() => toggleEmaQuick(20, '#2962ff')}
                className="accent-vt-accent"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>EMA 50</span>
              <input
                type="checkbox"
                checked={ema50On}
                onChange={() => toggleEmaQuick(50, '#f59e0b')}
                className="accent-vt-accent"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>RSI (14) Pane</span>
              <input
                type="checkbox"
                checked={rsiOn}
                onChange={toggleRsiQuick}
                className="accent-vt-accent"
              />
            </label>
          </section>

          {/* Trading Sessions (FR-30 to FR-33) */}
          <section className="flex flex-col gap-2.5 pt-3 border-t border-[var(--vt-border)]">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vt-muted)]">
                Trading Sessions (Intraday UTC)
              </h3>
              <input
                type="checkbox"
                checked={settings.sessionsEnabled}
                onChange={(e) =>
                  updateSettings({ sessionsEnabled: e.target.checked })
                }
                className="accent-vt-accent"
              />
            </div>

            {settings.sessions.map((sess) => (
              <div
                key={sess.id}
                className="p-2.5 rounded border border-[var(--vt-border)] bg-[var(--vt-bg)] flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sess.enabled}
                      onChange={(e) =>
                        updateSession(sess.id, { enabled: e.target.checked })
                      }
                      className="accent-vt-accent"
                    />
                    <span>{sess.name}</span>
                  </label>

                  <label className="flex items-center gap-1.5 text-[11px] text-[var(--vt-muted)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sess.showHighLow}
                      onChange={(e) =>
                        updateSession(sess.id, { showHighLow: e.target.checked })
                      }
                      className="accent-vt-accent"
                    />
                    <span>H/L Lines</span>
                  </label>
                </div>

                <div className="flex items-center gap-2 text-[11px]">
                  <label className="flex items-center gap-1 text-[var(--vt-muted)]">
                    <span>Start</span>
                    <input
                      type="number"
                      min={0}
                      max={23}
                      value={sess.startHourUtc}
                      onChange={(e) =>
                        updateSession(sess.id, {
                          startHourUtc: Math.min(23, Math.max(0, Number(e.target.value) || 0)),
                        })
                      }
                      className="w-11 h-6 px-1 rounded bg-[var(--vt-panel)] border border-[var(--vt-border)] font-mono text-[var(--vt-text)]"
                    />
                  </label>
                  <label className="flex items-center gap-1 text-[var(--vt-muted)]">
                    <span>End</span>
                    <input
                      type="number"
                      min={0}
                      max={23}
                      value={sess.endHourUtc}
                      onChange={(e) =>
                        updateSession(sess.id, {
                          endHourUtc: Math.min(23, Math.max(0, Number(e.target.value) || 0)),
                        })
                      }
                      className="w-11 h-6 px-1 rounded bg-[var(--vt-panel)] border border-[var(--vt-border)] font-mono text-[var(--vt-text)]"
                    />
                  </label>
                </div>
              </div>
            ))}
          </section>

          {/* Keyboard Shortcuts Reference (FR-45) */}
          <section className="flex flex-col gap-1.5 pt-3 border-t border-[var(--vt-border)] text-[11px] text-[var(--vt-muted)]">
            <h3 className="font-semibold uppercase tracking-wider mb-1">
              Keyboard Shortcuts
            </h3>
            <div className="flex justify-between"><span>Symbol Search</span><kbd className="font-mono text-[var(--vt-text)]">/ or Ctrl+K</kbd></div>
            <div className="flex justify-between"><span>Timeframes (1m–1d)</span><kbd className="font-mono text-[var(--vt-text)]">1 – 6</kbd></div>
            <div className="flex justify-between"><span>Measure Tool</span><kbd className="font-mono text-[var(--vt-text)]">Alt + Drag</kbd></div>
            <div className="flex justify-between"><span>Undo / Redo Drawing</span><kbd className="font-mono text-[var(--vt-text)]">Ctrl+Z / Ctrl+Y</kbd></div>
            <div className="flex justify-between"><span>Delete Selected Drawing</span><kbd className="font-mono text-[var(--vt-text)]">Del / Backspace</kbd></div>
            <div className="flex justify-between"><span>Close Panels / Cancel Tool</span><kbd className="font-mono text-[var(--vt-text)]">Esc</kbd></div>
          </section>
        </div>
      </div>
    </div>
  );
};
