import React, { useState } from 'react';
import {
  Activity,
  Clock,
  Globe2,
  Keyboard,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  type ChartType,
  type PriceScaleMode,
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

type SettingsSection = 'appearance' | 'scale' | 'sessions' | 'overlays';

const SECTIONS: Array<{
  id: SettingsSection;
  label: string;
  description: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'appearance',
    label: 'Appearance',
    description: 'Theme, candles & grid',
    Icon: Palette,
  },
  {
    id: 'scale',
    label: 'Time & Scale',
    description: 'Timezone, clock & axis',
    Icon: Clock,
  },
  {
    id: 'sessions',
    label: 'Sessions',
    description: 'Asia, London & NY boxes',
    Icon: Globe2,
  },
  {
    id: 'overlays',
    label: 'Overlays & Keys',
    description: 'Quick indicators & shortcuts',
    Icon: SlidersHorizontal,
  },
];

export const SettingsDrawer: React.FC = () => {
  const open = useTerminalStore((s) => s.showSettings);
  const settings = useTerminalStore((s) => s.settings);
  const setPanel = useTerminalStore((s) => s.setPanel);
  const updateSettings = useTerminalStore((s) => s.updateSettings);

  const [activeSection, setActiveSection] = useState<SettingsSection>('appearance');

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

  const ema20On = settings.indicators.some(
    (i) => i.type === 'ema' && i.length === 20 && i.enabled,
  );
  const ema50On = settings.indicators.some(
    (i) => i.type === 'ema' && i.length === 50 && i.enabled,
  );
  const rsiOn = settings.indicators.some((i) => i.type === 'rsi' && i.enabled);
  const activeMeta = SECTIONS.find((s) => s.id === activeSection) ?? SECTIONS[0]!;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/[0.55] backdrop-blur-[2px] p-4"
      onClick={() => setPanel('showSettings', false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Terminal Settings"
        className="w-full max-w-2xl h-[min(560px,84vh)] rounded-2xl vt-glass-floating border border-[var(--vt-border)] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--vt-border)] flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-sm font-semibold text-[var(--vt-text)]">
              Terminal Settings
            </h2>
            <p className="text-[11px] text-[var(--vt-muted)]">
              {activeMeta.label} — {activeMeta.description}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPanel('showSettings', false)}
            aria-label="Close Settings"
            className="p-1.5 rounded-lg text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Left Section Navigation + Right Section Content */}
        <div className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden">
          {/* Mobile Section Pills */}
          <div className="sm:hidden flex items-center gap-1.5 px-3 py-2 border-b border-[var(--vt-border)] overflow-x-auto shrink-0">
            {SECTIONS.map(({ id, label, Icon }) => {
              const active = activeSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveSection(id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-vt-accent text-white font-medium'
                      : 'bg-[var(--vt-bg)] text-[var(--vt-muted)] hover:text-[var(--vt-text)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Desktop Left Section Rail */}
          <nav
            aria-label="Settings Sections"
            className="hidden sm:flex flex-col gap-1 w-48 shrink-0 p-3 border-r border-[var(--vt-border)] bg-[var(--vt-panel)]"
          >
            {SECTIONS.map(({ id, label, description, Icon }) => {
              const active = activeSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveSection(id)}
                  className={`w-full px-3 py-2 rounded-xl text-left flex items-start gap-2.5 transition-colors ${
                    active
                      ? 'bg-vt-accent/15 text-vt-accent border border-vt-accent/40'
                      : 'text-[var(--vt-text)] hover:bg-[var(--vt-elevated)] border border-transparent'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      active ? 'text-vt-accent' : 'text-[var(--vt-muted)]'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium leading-tight">{label}</div>
                    <div className="text-[10px] text-[var(--vt-muted)] truncate mt-0.5">
                      {description}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Active Section Pane */}
          <div className="flex-1 min-h-0 overflow-y-auto p-5 flex flex-col gap-4 text-xs">
            {activeSection === 'appearance' && (
              <>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-[var(--vt-text)]">Color Theme</div>
                    <div className="text-[11px] text-[var(--vt-muted)]">
                      Switch between dark obsidian and bright daylight surfaces
                    </div>
                  </div>
                  <div className="flex rounded-lg border border-[var(--vt-border)] overflow-hidden shrink-0">
                    {(['dark', 'light'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => updateSettings({ theme: t })}
                        className={`px-3 py-1.5 capitalize transition-colors ${
                          settings.theme === t
                            ? 'bg-vt-accent text-white font-medium'
                            : 'bg-[var(--vt-bg)] text-[var(--vt-muted)] hover:text-[var(--vt-text)]'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-[var(--vt-text)]">Candle Style</div>
                    <div className="text-[11px] text-[var(--vt-muted)]">
                      Primary price series visualization mode
                    </div>
                  </div>
                  <select
                    value={settings.chartType}
                    onChange={(e) =>
                      updateSettings({ chartType: e.target.value as ChartType })
                    }
                    className="h-8 px-2.5 rounded-lg bg-[var(--vt-bg)] border border-[var(--vt-border)] text-[var(--vt-text)]"
                  >
                    <option value="candles">Candles</option>
                    <option value="hollow">Hollow Candles</option>
                    <option value="bars">OHLC Bars</option>
                    <option value="line">Line</option>
                    <option value="area">Area</option>
                    <option value="heikin-ashi">Heikin Ashi</option>
                  </select>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-[var(--vt-text)]">Bullish / Bearish Colors</div>
                    <div className="text-[11px] text-[var(--vt-muted)]">
                      Body, wick & border colors for up and down candles
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <span className="text-[11px] text-[var(--vt-muted)]">Up</span>
                      <input
                        type="color"
                        aria-label="Up Color"
                        value={settings.upColor}
                        onChange={(e) => updateSettings({ upColor: e.target.value })}
                        className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer"
                      />
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <span className="text-[11px] text-[var(--vt-muted)]">Down</span>
                      <input
                        type="color"
                        aria-label="Down Color"
                        value={settings.downColor}
                        onChange={(e) => updateSettings({ downColor: e.target.value })}
                        className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--vt-border)] flex flex-col gap-3">
                  <label className="flex items-center justify-between cursor-pointer">
                    <div>
                      <div className="font-medium text-[var(--vt-text)]">Liquid Glass Panels</div>
                      <div className="text-[11px] text-[var(--vt-muted)]">
                        Translucent frosted blur on toolbars and floating dialogs
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.liquidGlass}
                      onChange={(e) => updateSettings({ liquidGlass: e.target.checked })}
                      className="accent-vt-accent w-4 h-4"
                    />
                  </label>

                  <label className="flex items-center justify-between cursor-pointer">
                    <div>
                      <div className="font-medium text-[var(--vt-text)]">Show Grid Lines</div>
                      <div className="text-[11px] text-[var(--vt-muted)]">
                        Display horizontal and vertical price/time grid lines
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.showGrid}
                      onChange={(e) => updateSettings({ showGrid: e.target.checked })}
                      className="accent-vt-accent w-4 h-4"
                    />
                  </label>

                  <label className="flex items-center justify-between cursor-pointer">
                    <div>
                      <div className="font-medium text-[var(--vt-text)]">Show Volume Histogram</div>
                      <div className="text-[11px] text-[var(--vt-muted)]">
                        Overlay volume bars along the bottom of the main pane
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.showVolume}
                      onChange={(e) => updateSettings({ showVolume: e.target.checked })}
                      className="accent-vt-accent w-4 h-4"
                    />
                  </label>
                </div>
              </>
            )}

            {activeSection === 'scale' && (
              <>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-[var(--vt-text)]">Timezone</div>
                    <div className="text-[11px] text-[var(--vt-muted)]">
                      Applies to bottom time axis, crosshair & snapshots
                    </div>
                  </div>
                  <select
                    value={settings.timezone}
                    onChange={(e) => updateSettings({ timezone: e.target.value })}
                    className="h-8 px-2.5 rounded-lg bg-[var(--vt-bg)] border border-[var(--vt-border)] text-[var(--vt-text)]"
                  >
                    {TIMEZONES.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-[var(--vt-text)]">Clock Format</div>
                    <div className="text-[11px] text-[var(--vt-muted)]">
                      12-hour AM/PM or 24-hour military timestamps
                    </div>
                  </div>
                  <div className="flex rounded-lg border border-[var(--vt-border)] overflow-hidden shrink-0">
                    {(['12h', '24h'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => updateSettings({ timeFormat: fmt })}
                        className={`px-3 py-1.5 uppercase transition-colors ${
                          (settings.timeFormat ?? '12h') === fmt
                            ? 'bg-vt-accent text-white font-medium'
                            : 'bg-[var(--vt-bg)] text-[var(--vt-muted)] hover:text-[var(--vt-text)]'
                        }`}
                      >
                        {fmt === '12h' ? '12h AM/PM' : '24h'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-[var(--vt-text)]">Price Scale Mode</div>
                    <div className="text-[11px] text-[var(--vt-muted)]">
                      Linear, logarithmic, or percentage scale on right axis
                    </div>
                  </div>
                  <div className="flex rounded-lg border border-[var(--vt-border)] overflow-hidden shrink-0">
                    {(
                      [
                        { id: 'normal', label: 'Linear' },
                        { id: 'log', label: 'Log' },
                        { id: 'percent', label: '%' },
                      ] as Array<{ id: PriceScaleMode; label: string }>
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => updateSettings({ priceScaleMode: m.id })}
                        className={`px-3 py-1.5 transition-colors ${
                          settings.priceScaleMode === m.id
                            ? 'bg-vt-accent text-white font-medium'
                            : 'bg-[var(--vt-bg)] text-[var(--vt-muted)] hover:text-[var(--vt-text)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--vt-border)] flex flex-col gap-3">
                  <label className="flex items-center justify-between cursor-pointer">
                    <div>
                      <div className="font-medium text-[var(--vt-text)]">OHLC Magnet Snap</div>
                      <div className="text-[11px] text-[var(--vt-muted)]">
                        Snap drawing anchors cleanly to nearby candle Open/High/Low/Close
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.magnetMode}
                      onChange={(e) => updateSettings({ magnetMode: e.target.checked })}
                      className="accent-vt-accent w-4 h-4"
                    />
                  </label>

                  <label className="flex items-center justify-between cursor-pointer">
                    <div>
                      <div className="font-medium text-[var(--vt-text)]">
                        Economic Calendar Markers
                      </div>
                      <div className="text-[11px] text-[var(--vt-muted)]">
                        Show high-impact Forex Factory event markers on chart
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.showCalendarMarkers}
                      onChange={(e) =>
                        updateSettings({ showCalendarMarkers: e.target.checked })
                      }
                      className="accent-vt-accent w-4 h-4"
                    />
                  </label>
                </div>
              </>
            )}

            {activeSection === 'sessions' && (
              <>
                <div className="flex items-center justify-between p-3 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)]">
                  <div>
                    <div className="font-medium text-[var(--vt-text)]">
                      Show Intraday Trading Sessions
                    </div>
                    <div className="text-[11px] text-[var(--vt-muted)]">
                      Render named lightly-filled session boxes & High/Low levels (UTC)
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.sessionsEnabled}
                    onChange={(e) =>
                      updateSettings({ sessionsEnabled: e.target.checked })
                    }
                    className="accent-vt-accent w-4 h-4"
                  />
                </div>

                <div className="flex flex-col gap-2.5">
                  {settings.sessions.map((sess) => (
                    <div
                      key={sess.id}
                      className="p-3 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] flex flex-col gap-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 font-medium cursor-pointer text-[var(--vt-text)]">
                          <input
                            type="checkbox"
                            checked={sess.enabled}
                            onChange={(e) =>
                              updateSession(sess.id, { enabled: e.target.checked })
                            }
                            className="accent-vt-accent w-4 h-4"
                          />
                          <span>{sess.name}</span>
                        </label>

                        <div className="flex items-center gap-3">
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
                          <input
                            type="color"
                            aria-label={`${sess.name} Session Color`}
                            value={sess.color}
                            onChange={(e) =>
                              updateSession(sess.id, { color: e.target.value })
                            }
                            className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-[11px]">
                        <label className="flex items-center gap-1.5 text-[var(--vt-muted)]">
                          <span>Start UTC</span>
                          <input
                            type="number"
                            min={0}
                            max={23}
                            value={sess.startHourUtc}
                            onChange={(e) =>
                              updateSession(sess.id, {
                                startHourUtc: Math.min(
                                  23,
                                  Math.max(0, Number(e.target.value) || 0),
                                ),
                              })
                            }
                            className="w-14 h-7 px-2 rounded-lg bg-[var(--vt-panel)] border border-[var(--vt-border)] font-mono text-[var(--vt-text)]"
                          />
                        </label>
                        <label className="flex items-center gap-1.5 text-[var(--vt-muted)]">
                          <span>End UTC</span>
                          <input
                            type="number"
                            min={0}
                            max={23}
                            value={sess.endHourUtc}
                            onChange={(e) =>
                              updateSession(sess.id, {
                                endHourUtc: Math.min(
                                  23,
                                  Math.max(0, Number(e.target.value) || 0),
                                ),
                              })
                            }
                            className="w-14 h-7 px-2 rounded-lg bg-[var(--vt-panel)] border border-[var(--vt-border)] font-mono text-[var(--vt-text)]"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {activeSection === 'overlays' && (
              <>
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vt-muted)] flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-vt-accent" />
                      Quick Overlays & Oscillators
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setPanel('showSettings', false);
                        setPanel('showIndicators', true);
                      }}
                      className="text-[11px] font-medium text-vt-accent hover:underline"
                    >
                      All Indicators...
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] cursor-pointer">
                      <span className="font-medium text-[var(--vt-text)]">EMA 20</span>
                      <input
                        type="checkbox"
                        checked={ema20On}
                        onChange={() => toggleEmaQuick(20, '#2962ff')}
                        className="accent-vt-accent w-4 h-4"
                      />
                    </label>
                    <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] cursor-pointer">
                      <span className="font-medium text-[var(--vt-text)]">EMA 50</span>
                      <input
                        type="checkbox"
                        checked={ema50On}
                        onChange={() => toggleEmaQuick(50, '#f59e0b')}
                        className="accent-vt-accent w-4 h-4"
                      />
                    </label>
                    <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] cursor-pointer">
                      <span className="font-medium text-[var(--vt-text)]">RSI (14) Pane</span>
                      <input
                        type="checkbox"
                        checked={rsiOn}
                        onChange={toggleRsiQuick}
                        className="accent-vt-accent w-4 h-4"
                      />
                    </label>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--vt-border)] flex flex-col gap-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vt-muted)] flex items-center gap-1.5">
                    <Keyboard className="w-3.5 h-3.5 text-vt-accent" />
                    Keyboard Shortcuts
                  </h3>
                  <div className="grid grid-cols-1 gap-1.5 text-[11px] text-[var(--vt-muted)]">
                    <div className="flex justify-between py-1 border-b border-[var(--vt-border)]">
                      <span>Symbol Search</span>
                      <kbd className="font-mono text-[var(--vt-text)]">/ or Ctrl+K</kbd>
                    </div>
                    <div className="flex justify-between py-1 border-b border-[var(--vt-border)]">
                      <span>Timeframes (1m–1d)</span>
                      <kbd className="font-mono text-[var(--vt-text)]">1 – 6</kbd>
                    </div>
                    <div className="flex justify-between py-1 border-b border-[var(--vt-border)]">
                      <span>Snap Line Angle (0° / 45° / 90°)</span>
                      <kbd className="font-mono text-[var(--vt-text)]">Hold Shift</kbd>
                    </div>
                    <div className="flex justify-between py-1 border-b border-[var(--vt-border)]">
                      <span>Measure Tool</span>
                      <kbd className="font-mono text-[var(--vt-text)]">Alt + Drag</kbd>
                    </div>
                    <div className="flex justify-between py-1 border-b border-[var(--vt-border)]">
                      <span>Undo / Redo Drawing</span>
                      <kbd className="font-mono text-[var(--vt-text)]">Ctrl+Z / Ctrl+Y</kbd>
                    </div>
                    <div className="flex justify-between py-1 border-b border-[var(--vt-border)]">
                      <span>Delete Selected Drawing</span>
                      <kbd className="font-mono text-[var(--vt-text)]">Del / Backspace</kbd>
                    </div>
                    <div className="flex justify-between py-1">
                      <span>Close Panels / Cancel Tool</span>
                      <kbd className="font-mono text-[var(--vt-text)]">Esc</kbd>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[var(--vt-border)] flex items-center justify-between text-xs shrink-0 bg-[var(--vt-panel)]">
          <button
            type="button"
            onClick={() => updateSettings(DEFAULT_SETTINGS)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--vt-border)] bg-[var(--vt-bg)] text-[var(--vt-muted)] hover:text-[var(--vt-text)] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            type="button"
            onClick={() => setPanel('showSettings', false)}
            className="px-4 py-1.5 rounded-lg bg-vt-accent hover:opacity-90 text-white font-medium transition-opacity"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
