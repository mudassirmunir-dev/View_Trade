import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  Bookmark,
  CalendarDays,
  Camera,
  ChevronDown,
  Copy,
  Download,
  History,
  List,
  Newspaper,
  PanelLeft,
  Search,
  Settings as SettingsIcon,
  Star,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  TIMEFRAMES,
  type ChartType,
  type PriceScaleMode,
  type Timeframe,
} from '@view-trade/shared';
import { ChartTypeIcon } from '../drawings/ToolIcons.js';
import { useTerminalStore } from '../store/useTerminalStore.js';

const CHART_TYPES: Array<{ value: ChartType; label: string }> = [
  { value: 'candles', label: 'Candles' },
  { value: 'hollow', label: 'Hollow Candles' },
  { value: 'bars', label: 'OHLC Bars' },
  { value: 'line', label: 'Line' },
  { value: 'area', label: 'Area' },
  { value: 'heikin-ashi', label: 'Heikin Ashi' },
];

function formatPrice(val?: number): string {
  if (val === undefined || !Number.isFinite(val)) return '--';
  if (Math.abs(val) >= 1000) {
    return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (Math.abs(val) >= 1) return val.toFixed(4);
  return val.toFixed(6);
}

export const TopBar: React.FC = () => {
  const symbol = useTerminalStore((s) => s.symbol);
  const tf = useTerminalStore((s) => s.tf);
  const candles = useTerminalStore((s) => s.candles);
  const tickers = useTerminalStore((s) => s.tickers);
  const connectionState = useTerminalStore((s) => s.connectionState);
  const connectionEndpoint = useTerminalStore((s) => s.connectionEndpoint);
  const settings = useTerminalStore((s) => s.settings);
  const alerts = useTerminalStore((s) => s.alerts);
  const replayActive = useTerminalStore((s) => s.replayActive);
  const showWatchlist = useTerminalStore((s) => s.showWatchlist);
  const rightPanelTab = useTerminalStore((s) => s.rightPanelTab);
  const showDrawingBar = useTerminalStore((s) => s.showDrawingBar);

  const setSymbolAndTf = useTerminalStore((s) => s.setSymbolAndTf);
  const updateSettings = useTerminalStore((s) => s.updateSettings);
  const toggleFavoriteTimeframe = useTerminalStore((s) => s.toggleFavoriteTimeframe);
  const triggerAutoScale = useTerminalStore((s) => s.triggerAutoScale);
  const setPanel = useTerminalStore((s) => s.setPanel);
  const setRightPanelTab = useTerminalStore((s) => s.setRightPanelTab);
  const startReplay = useTerminalStore((s) => s.startReplay);
  const exitReplay = useTerminalStore((s) => s.exitReplay);
  const captureChartSnapshot = useTerminalStore((s) => s.captureChartSnapshot);

  const [showTfMenu, setShowTfMenu] = useState(false);
  const [showChartTypeMenu, setShowChartTypeMenu] = useState(false);
  const [showSnapMenu, setShowSnapMenu] = useState(false);

  const tfMenuRef = useRef<HTMLDivElement | null>(null);
  const chartTypeMenuRef = useRef<HTMLDivElement | null>(null);
  const snapMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showTfMenu && !showChartTypeMenu && !showSnapMenu) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (showTfMenu && !tfMenuRef.current?.contains(target)) {
        setShowTfMenu(false);
      }
      if (showChartTypeMenu && !chartTypeMenuRef.current?.contains(target)) {
        setShowChartTypeMenu(false);
      }
      if (showSnapMenu && !snapMenuRef.current?.contains(target)) {
        setShowSnapMenu(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowTfMenu(false);
        setShowChartTypeMenu(false);
        setShowSnapMenu(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [showTfMenu, showChartTypeMenu, showSnapMenu]);

  const ticker = tickers[symbol];
  const lastCandle = candles[candles.length - 1];
  const lastPrice = ticker?.lastPrice ?? lastCandle?.close;
  const pctChange = ticker?.priceChangePercent;
  const activeAlertsCount = alerts.filter((a) => a.active).length;

  const favoriteTfs = settings.favoriteTimeframes ?? ['1m', '5m', '15m', '1h', '4h', '1d', '1w', '1M', '1y'];
  const visibleTfs: Timeframe[] = TIMEFRAMES.filter(
    (item) => favoriteTfs.includes(item) || item === tf,
  );

  const toggleScale = (mode: PriceScaleMode) => {
    updateSettings({
      priceScaleMode: settings.priceScaleMode === mode ? 'normal' : mode,
    });
  };

  const activeChartMeta =
    CHART_TYPES.find((c) => c.value === settings.chartType) ?? CHART_TYPES[0]!;

  return (
    <header className="min-h-11 shrink-0 vt-glass border-b border-[var(--vt-border)] px-2 py-1 flex items-center justify-between gap-2 relative z-30">
      {/* Left: Brand, Drawing Toggle, Symbol Search, All TFs (1m-1y), Chart Type, Scale */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => setPanel('showDrawingBar', !showDrawingBar)}
          title="Toggle Drawing Toolbar"
          className={`p-1.5 rounded-lg border text-xs transition-colors shrink-0 ${
            showDrawingBar
              ? 'border-[var(--vt-border)] text-[var(--vt-text)] bg-[var(--vt-elevated)]'
              : 'border-transparent text-[var(--vt-muted)] hover:text-[var(--vt-text)]'
          }`}
        >
          <PanelLeft className="w-4 h-4 shrink-0" />
        </button>

        {/* View Trade Brand */}
        <div className="flex items-center gap-2 px-1 mr-0.5 shrink-0">
          <div className="w-7 h-7 rounded-full overflow-hidden bg-black ring-1 ring-white/20 shadow-sm shrink-0 transition-transform duration-300 hover:scale-105">
            <img
              src="/vt-emblem.jpg"
              alt="View Trade"
              className="w-full h-full object-cover scale-105"
            />
          </div>
          <span className="hidden md:inline font-semibold text-xs tracking-wide text-[var(--vt-text)]">
            View Trade
          </span>
        </div>

        {/* Symbol Search Trigger */}
        <button
          type="button"
          onClick={() => setPanel('showSymbolSearch', true)}
          title="Search Crypto, Gold CFD, Nasdaq, Forex (/ or Ctrl+K)"
          className="flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-[var(--vt-elevated)] border border-[var(--vt-border)] hover:border-vt-accent text-xs font-mono font-semibold text-[var(--vt-text)] transition-colors shrink-0"
        >
          <Search className="w-3.5 h-3.5 shrink-0 text-[var(--vt-muted)]" />
          <span>{symbol}</span>
        </button>

        <div className="h-5 w-px bg-[var(--vt-border)] mx-0.5 shrink-0" />

        {/* Pinned Timeframes + Full 1m-1y Picker */}
        <div className="flex items-center gap-0.5" role="group" aria-label="Timeframe">
          {visibleTfs.map((item) => {
            const active = tf === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => void setSymbolAndTf(symbol, item)}
                className={`h-7 px-1.5 rounded-md text-[11px] font-mono transition-colors shrink-0 ${
                  active
                    ? 'bg-vt-accent text-white font-semibold shadow-sm'
                    : 'text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)]'
                }`}
              >
                {item}
              </button>
            );
          })}

          <div ref={tfMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowChartTypeMenu(false);
                setShowTfMenu((v) => !v);
              }}
              title="All Timeframes (1m to 1y)"
              aria-label="All Timeframes"
              className={`h-7 px-1.5 rounded-md flex items-center transition-colors ${
                showTfMenu
                  ? 'bg-[var(--vt-elevated)] text-[var(--vt-text)]'
                  : 'text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)]'
              }`}
            >
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            </button>

            {showTfMenu && (
              <div className="absolute left-0 top-full mt-1.5 z-50 w-52 rounded-xl vt-glass-floating p-2 flex flex-col gap-1">
                <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-[var(--vt-muted)]">
                  All Timeframes (1m – 1y)
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {TIMEFRAMES.map((item) => {
                    const isFav = favoriteTfs.includes(item);
                    const active = tf === item;
                    return (
                      <div
                        key={item}
                        className={`flex items-center justify-between px-2 py-1 rounded-lg text-xs font-mono ${
                          active
                            ? 'bg-vt-accent text-white'
                            : 'hover:bg-[var(--vt-elevated)] text-[var(--vt-text)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setShowTfMenu(false);
                            void setSymbolAndTf(symbol, item);
                          }}
                          className="flex-1 text-left"
                        >
                          {item}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFavoriteTimeframe(item)}
                          title="Pin timeframe"
                          className="ml-1 shrink-0"
                        >
                          <Star
                            className={`w-3 h-3 shrink-0 ${
                              isFav ? 'fill-amber-400 text-amber-400' : 'opacity-40 hover:opacity-100'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="h-5 w-px bg-[var(--vt-border)] mx-0.5 shrink-0" />

        {/* Interactive Chart Type Icon Picker */}
        <div ref={chartTypeMenuRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowTfMenu(false);
              setShowChartTypeMenu((v) => !v);
            }}
            aria-label="Chart type"
            title={`Chart Type: ${activeChartMeta.label}`}
            className="h-7 px-2 rounded-lg bg-[var(--vt-elevated)] border border-[var(--vt-border)] hover:border-vt-accent text-xs text-[var(--vt-text)] flex items-center gap-1.5 transition-colors"
          >
            <ChartTypeIcon type={activeChartMeta.value} className="w-4 h-4 text-vt-accent" />
            <span className="hidden lg:inline">{activeChartMeta.label}</span>
            <ChevronDown className="w-3 h-3 shrink-0 text-[var(--vt-muted)]" />
          </button>

          {showChartTypeMenu && (
            <div className="absolute left-0 top-full mt-1.5 z-50 w-44 rounded-xl vt-glass-floating p-1.5 flex flex-col gap-0.5 text-xs">
              {CHART_TYPES.map((ct) => {
                const active = settings.chartType === ct.value;
                return (
                  <button
                    key={ct.value}
                    type="button"
                    onClick={() => {
                      updateSettings({ chartType: ct.value });
                      setShowChartTypeMenu(false);
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-left transition-colors ${
                      active
                        ? 'bg-vt-accent text-white font-medium'
                        : 'text-[var(--vt-text)] hover:bg-[var(--vt-elevated)]'
                    }`}
                  >
                    <ChartTypeIcon type={ct.value} className="w-4 h-4" />
                    <span>{ct.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Scale Toggles (Always visible) */}
        <div className="flex items-center gap-0.5 ml-0.5 shrink-0">
          <button
            type="button"
            onClick={() => toggleScale('log')}
            title="Logarithmic Price Scale"
            className={`h-7 px-1.5 rounded-md text-[11px] font-mono border shrink-0 ${
              settings.priceScaleMode === 'log'
                ? 'border-vt-accent text-vt-accent bg-vt-accent/10'
                : 'border-transparent text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)]'
            }`}
          >
            Log
          </button>
          <button
            type="button"
            onClick={() => toggleScale('percent')}
            title="Percentage Price Scale"
            className={`h-7 px-1.5 rounded-md text-[11px] font-mono border shrink-0 ${
              settings.priceScaleMode === 'percent'
                ? 'border-vt-accent text-vt-accent bg-vt-accent/10'
                : 'border-transparent text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)]'
            }`}
          >
            %
          </button>
          <button
            type="button"
            onClick={triggerAutoScale}
            title="Auto-scale and Reset Chart View"
            className="h-7 px-1.5 rounded-md text-[11px] font-mono text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)] shrink-0"
          >
            Auto
          </button>
        </div>
      </div>

      {/* Right: Price, Status, Backtest Replay, Indicators, Layouts, Alerts, News/Calendar, Settings */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Live Price & % */}
        <div className="hidden lg:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[var(--vt-bg)]/60 border border-[var(--vt-border)] font-mono text-xs shrink-0">
          <span className="font-semibold text-[var(--vt-text)]">
            {formatPrice(lastPrice)}
          </span>
          {pctChange !== undefined && Number.isFinite(pctChange) && (
            <span className={pctChange >= 0 ? 'text-vt-up' : 'text-vt-down'}>
              {pctChange >= 0 ? '+' : ''}
              {pctChange.toFixed(2)}%
            </span>
          )}
        </div>

        {/* Stream Status */}
        <div
          title={
            connectionEndpoint
              ? `Stream: ${connectionState} (${connectionEndpoint})`
              : `Stream: ${connectionState}`
          }
          className="flex items-center gap-1 h-7 px-2 rounded-lg bg-[var(--vt-elevated)] border border-[var(--vt-border)] text-[11px] font-mono shrink-0"
        >
          {connectionState === 'connected' ? (
            <Wifi className="w-3.5 h-3.5 shrink-0 text-vt-up" />
          ) : connectionState === 'reconnecting' ? (
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 shrink-0 text-vt-down" />
          )}
        </div>

        {/* Backtest / Bar Replay Button */}
        <button
          type="button"
          onClick={() => (replayActive ? exitReplay() : startReplay())}
          className={`flex items-center gap-1 h-7 px-2 rounded-lg border text-xs transition-colors shrink-0 ${
            replayActive
              ? 'border-vt-accent bg-vt-accent text-white'
              : 'border-[var(--vt-border)] bg-[var(--vt-elevated)] hover:border-vt-accent text-[var(--vt-text)]'
          }`}
          title="Backtest & Bar Replay (All Timeframes)"
        >
          <History className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden md:inline">Backtest</span>
        </button>

        <button
          type="button"
          onClick={() => setPanel('showIndicators', true)}
          className="flex items-center gap-1 h-7 px-2 rounded-lg bg-[var(--vt-elevated)] border border-[var(--vt-border)] hover:border-vt-accent text-xs text-[var(--vt-text)] shrink-0"
          title="Indicators"
        >
          <Activity className="w-3.5 h-3.5 shrink-0 text-vt-accent" />
          <span className="hidden sm:inline">Indicators</span>
        </button>

        <button
          type="button"
          onClick={() => setPanel('showLayouts', true)}
          className="flex items-center gap-1 h-7 px-2 rounded-lg bg-[var(--vt-elevated)] border border-[var(--vt-border)] hover:border-vt-accent text-xs text-[var(--vt-text)] shrink-0"
          title="Saved Layouts"
        >
          <Bookmark className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden xl:inline">Layouts</span>
        </button>

        <button
          type="button"
          onClick={() => setPanel('showAlerts', true)}
          className="relative flex items-center gap-1 h-7 px-2 rounded-lg bg-[var(--vt-elevated)] border border-[var(--vt-border)] hover:border-vt-accent text-xs text-[var(--vt-text)] shrink-0"
          title="Price & RSI Alerts"
        >
          <Bell className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden md:inline">Alerts</span>
          {activeAlertsCount > 0 && (
            <span className="px-1 rounded-full bg-vt-accent text-white text-[10px] font-mono leading-4">
              {activeAlertsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setRightPanelTab('calendar')}
          className={`flex items-center gap-1 h-7 px-2 rounded-lg border text-xs transition-colors shrink-0 ${
            showWatchlist && rightPanelTab === 'calendar'
              ? 'border-vt-accent bg-vt-accent/15 text-vt-accent'
              : 'border-[var(--vt-border)] bg-[var(--vt-elevated)] hover:border-vt-accent text-[var(--vt-text)]'
          }`}
          title="Forex Factory Economic Calendar"
        >
          <CalendarDays className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden xl:inline">FF Cal</span>
        </button>

        <button
          type="button"
          onClick={() => setRightPanelTab('news')}
          className={`flex items-center gap-1 h-7 px-2 rounded-lg border text-xs transition-colors shrink-0 ${
            showWatchlist && rightPanelTab === 'news'
              ? 'border-vt-accent bg-vt-accent/15 text-vt-accent'
              : 'border-[var(--vt-border)] bg-[var(--vt-elevated)] hover:border-vt-accent text-[var(--vt-text)]'
          }`}
          title="Market News (Gold, Nasdaq, Crypto)"
        >
          <Newspaper className="w-3.5 h-3.5 shrink-0" />
        </button>

        {/* Copy / Download Chart Snapshot */}
        <div ref={snapMenuRef} className="relative flex items-center shrink-0">
          <div className="flex items-center h-7 rounded-lg bg-[var(--vt-elevated)] border border-[var(--vt-border)] hover:border-vt-accent overflow-hidden">
            <button
              type="button"
              onClick={() => void captureChartSnapshot('copy')}
              className="flex items-center justify-center w-7 h-full text-[var(--vt-text)] hover:text-vt-accent transition-colors"
              title="Copy Chart Image to Clipboard"
              aria-label="Copy Chart Image"
            >
              <Camera className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => setShowSnapMenu((v) => !v)}
              className="flex items-center justify-center w-4 h-full border-l border-[var(--vt-border)] text-[var(--vt-muted)] hover:text-[var(--vt-text)] transition-colors"
              title="Snapshot Options"
              aria-label="Snapshot Options"
            >
              <ChevronDown className="w-2.5 h-2.5 shrink-0" />
            </button>
          </div>

          {showSnapMenu && (
            <div className="absolute right-0 top-9 w-48 rounded-xl vt-glass-floating p-1.5 flex flex-col gap-0.5 text-xs z-50">
              <button
                type="button"
                onClick={() => {
                  setShowSnapMenu(false);
                  void captureChartSnapshot('copy');
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-[var(--vt-elevated)] flex items-center gap-2 text-[var(--vt-text)]"
              >
                <Copy className="w-3.5 h-3.5 text-vt-accent shrink-0" />
                <span>Copy Chart Image</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSnapMenu(false);
                  void captureChartSnapshot('download');
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-[var(--vt-elevated)] flex items-center gap-2 text-[var(--vt-text)]"
              >
                <Download className="w-3.5 h-3.5 text-[var(--vt-muted)] shrink-0" />
                <span>Download PNG</span>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setPanel('showSettings', true)}
          className="flex items-center justify-center w-7 h-7 rounded-lg bg-[var(--vt-elevated)] border border-[var(--vt-border)] hover:border-vt-accent text-[var(--vt-text)] shrink-0"
          title="Settings"
          aria-label="Settings"
        >
          <SettingsIcon className="w-3.5 h-3.5 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => setPanel('showWatchlist', !showWatchlist)}
          className={`flex items-center justify-center w-7 h-7 rounded-lg border text-xs transition-colors shrink-0 ${
            showWatchlist
              ? 'border-vt-accent text-vt-accent bg-vt-accent/10'
              : 'border-[var(--vt-border)] bg-[var(--vt-elevated)] text-[var(--vt-text)]'
          }`}
          title="Toggle Right Panel (Watchlist / Calendar / News)"
          aria-label="Toggle Watchlist"
        >
          <List className="w-3.5 h-3.5 shrink-0" />
        </button>
      </div>
    </header>
  );
};
