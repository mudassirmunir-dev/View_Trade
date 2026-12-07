import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Camera,
  Copy,
  Download,
  Magnet,
  Minus,
  Plus,
  RotateCcw,
  Scissors,
  Trash2,
} from 'lucide-react';
import {
  AreaSeries,
  BarSeries,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  PriceScaleMode,
  TickMarkType,
  createChart,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type SeriesType,
  type Time,
} from 'lightweight-charts';
import {
  formatCountdown,
  formatDateTimeInZone,
  getCandleCloseRemainingSeconds,
  type Alert,
  type Candle,
  type ChartType,
  type Drawing,
} from '@view-trade/shared';
import {
  calculateATR,
  calculateBollingerBands,
  calculateEMA,
  calculateMACD,
  calculateRSI,
  calculateSMA,
  calculateVWAP,
  toHeikinAshi,
} from '../indicators/calculations.js';
import { DrawingCanvas } from '../drawings/DrawingCanvas.js';
import { DrawingsPrimitive } from '../drawings/DrawingsPrimitive.js';
import { logicalToTime } from '../drawings/geometry.js';
import { useTerminalStore } from '../store/useTerminalStore.js';
import { DrawingSettingsBar } from '../ui/DrawingSettingsBar.js';
import { FavoriteToolsBar } from '../ui/FavoriteToolsBar.js';
import { ReplayBar } from '../ui/ReplayBar.js';
import { WaveDotsLoader } from '../ui/WaveDotsLoader.js';
import { SessionsPrimitive } from './sessions.js';
import { CountdownAxisPrimitive } from './CountdownAxisPrimitive.js';

interface LegendState {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  changePct: number;
  indicators: Array<{ id: string; label: string; value: string; color: string }>;
}

function formatAxisTime(
  utcSec: number,
  timezone: string,
  hour12: boolean,
  tickType?: TickMarkType,
): string {
  const date = new Date(utcSec * 1000);
  const tz = timezone === 'local' ? undefined : timezone || 'Asia/Karachi';
  try {
    if (tickType === TickMarkType.Year) {
      return new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric' }).format(date);
    }
    if (tickType === TickMarkType.Month) {
      return new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        month: 'short',
        year: '2-digit',
      }).format(date);
    }
    if (tickType === TickMarkType.DayOfMonth) {
      return new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        month: 'short',
        day: 'numeric',
      }).format(date);
    }
    if (tickType === TickMarkType.Time || tickType === TickMarkType.TimeWithSeconds) {
      return new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hour: hour12 ? 'numeric' : '2-digit',
        minute: '2-digit',
        hour12,
      }).format(date);
    }
    return new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: hour12 ? 'numeric' : '2-digit',
      minute: '2-digit',
      hour12,
    }).format(date);
  } catch {
    return date.toLocaleString('en-US', { hour12 });
  }
}

function formatPrice(val: number): string {
  if (!Number.isFinite(val)) return '--';
  if (Math.abs(val) >= 1000) return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (Math.abs(val) >= 1) return val.toFixed(4);
  return val.toFixed(6);
}

function formatVolume(v: number): string {
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(2)}B`;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(2)}K`;
  return v.toFixed(2);
}

function hexWithAlpha(hex: string, alphaHex: string): string {
  if (hex.startsWith('#') && hex.length === 7) return `${hex}${alphaHex}`;
  return hex;
}

export const ChartContainer: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<ISeriesApi<SeriesType, Time> | null>(null);
  const mainChartTypeRef = useRef<ChartType | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram', Time> | null>(null);
  const sessionsPrimitiveRef = useRef<SessionsPrimitive | null>(null);
  const drawingsPrimitiveRef = useRef<DrawingsPrimitive | null>(null);
  const countdownPrimitiveRef = useRef<CountdownAxisPrimitive | null>(null);
  const indicatorSeriesRef = useRef<Map<string, ISeriesApi<SeriesType, Time>[]>>(new Map());
  const alertPriceLinesRef = useRef<IPriceLine[]>([]);
  const prevCandlesMetaRef = useRef<{ symbol: string; tf: string; firstTime: number; length: number }>({
    symbol: '',
    tf: '',
    firstTime: 0,
    length: 0,
  });

  const [pane0Element, setPane0Element] = useState<HTMLElement | null>(null);
  const [legend, setLegend] = useState<LegendState | null>(null);
  const [draftDrawing, setDraftDrawing] = useState<Drawing | null>(null);
  const [hoverAxis, setHoverAxis] = useState<{
    y: number;
    price: number;
    priceScaleWidth: number;
  } | null>(null);
  const [plusMenu, setPlusMenu] = useState<{
    y: number;
    price: number;
    priceScaleWidth: number;
  } | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    price: number | null;
    time: number | null;
    nearbyAlert: Alert | null;
  } | null>(null);
  const hoveringPlusRef = useRef(false);
  const hoverClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [countdownText, setCountdownText] = useState<string>(() =>
    formatCountdown(getCandleCloseRemainingSeconds('1h')),
  );

  const symbol = useTerminalStore((s) => s.symbol);
  const tf = useTerminalStore((s) => s.tf);
  const rawCandles = useTerminalStore((s) => s.candles);
  const replayActive = useTerminalStore((s) => s.replayActive);
  const replayIndex = useTerminalStore((s) => s.replayIndex);
  const backtestTrades = useTerminalStore((s) => s.backtestTrades);
  const loadingCandles = useTerminalStore((s) => s.loadingCandles);
  const loadingOlder = useTerminalStore((s) => s.loadingOlder);
  const chartError = useTerminalStore((s) => s.chartError);
  const settings = useTerminalStore((s) => s.settings);
  const alerts = useTerminalStore((s) => s.alerts);
  const drawings = useTerminalStore((s) => s.drawings);
  const selectedDrawingId = useTerminalStore((s) => s.selectedDrawingId);
  const autoScaleRequestNonce = useTerminalStore((s) => s.autoScaleRequestNonce);
  const loadOlderHistory = useTerminalStore((s) => s.loadOlderHistory);

  // When Bar Replay / Backtest is active, slice candles at replayIndex (zero lookahead bias)
  const candles = useMemo(
    () => (replayActive ? rawCandles.slice(0, replayIndex + 1) : rawCandles),
    [rawCandles, replayActive, replayIndex],
  );

  // Live 1-second candle closing countdown timer for the active timeframe
  useEffect(() => {
    const updateTimer = () => {
      setCountdownText(formatCountdown(getCandleCloseRemainingSeconds(tf)));
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [tf]);

  // Sync live price tag + attached candle close countdown directly inside right price-axis canvas
  useEffect(() => {
    const prim = countdownPrimitiveRef.current;
    if (!prim) return;
    const last = candles[candles.length - 1];
    if (!last) {
      prim.setData({
        lastPrice: null,
        isUp: true,
        upColor: settings.upColor,
        downColor: settings.downColor,
        countdownText: '',
        showCountdown: false,
      });
      return;
    }
    const abs = Math.abs(last.close);
    const precision = abs >= 100 ? 2 : abs >= 1 ? 4 : 6;
    prim.setData({
      lastPrice: last.close,
      isUp: last.close >= last.open,
      upColor: settings.upColor,
      downColor: settings.downColor,
      countdownText,
      showCountdown: !replayActive,
      precision,
    });
  }, [candles, countdownText, replayActive, settings.upColor, settings.downColor, settings.chartType]);

  // Compute all active indicator outputs whenever candles or indicator configs change
  const computedIndicators = useMemo(() => {
    const enabled = settings.indicators.filter((ind) => ind.enabled);
    return enabled.map((cfg) => {
      switch (cfg.type) {
        case 'ema':
          return { cfg, kind: 'line' as const, data: calculateEMA(candles, cfg.length) };
        case 'sma':
          return { cfg, kind: 'line' as const, data: calculateSMA(candles, cfg.length) };
        case 'vwap':
          return { cfg, kind: 'line' as const, data: calculateVWAP(candles) };
        case 'bb':
          return {
            cfg,
            kind: 'bb' as const,
            data: calculateBollingerBands(candles, cfg.length, cfg.params?.stdDev ?? 2),
          };
        case 'rsi':
          return { cfg, kind: 'rsi' as const, data: calculateRSI(candles, cfg.length) };
        case 'macd':
          return {
            cfg,
            kind: 'macd' as const,
            data: calculateMACD(
              candles,
              cfg.params?.fast ?? 12,
              cfg.params?.slow ?? 26,
              cfg.params?.signal ?? 9,
            ),
          };
        case 'atr':
          return { cfg, kind: 'atr' as const, data: calculateATR(candles, cfg.length) };
      }
    });
  }, [candles, settings.indicators]);

  // Build quick lookup map by time for crosshair legend
  const legendLookup = useMemo(() => {
    const candleByTime = new Map<number, Candle>();
    for (const c of candles) candleByTime.set(c.time, c);

    const indMaps = computedIndicators.map((item) => {
      const m = new Map<number, string>();
      if (item.kind === 'line' || item.kind === 'rsi' || item.kind === 'atr') {
        for (const p of item.data) m.set(p.time, item.kind === 'rsi' ? p.value.toFixed(2) : formatPrice(p.value));
      } else if (item.kind === 'bb') {
        for (const p of item.data) {
          m.set(p.time, `${formatPrice(p.upper)} / ${formatPrice(p.middle)} / ${formatPrice(p.lower)}`);
        }
      } else if (item.kind === 'macd') {
        for (const p of item.data) {
          m.set(p.time, `${p.macd.toFixed(2)} / ${p.signal.toFixed(2)}`);
        }
      }
      const label =
        item.cfg.type === 'vwap'
          ? 'VWAP'
          : item.cfg.type === 'macd'
            ? 'MACD'
            : `${item.cfg.type.toUpperCase()} ${item.cfg.length}`;
      return { id: item.cfg.id, label, color: item.cfg.color, map: m };
    });

    return { candleByTime, indMaps };
  }, [candles, computedIndicators]);

  // Keep latest lookup and candles in refs so crosshair callbacks never read stale initial closures
  const candlesRef = useRef(candles);
  candlesRef.current = candles;
  const legendLookupRef = useRef(legendLookup);
  legendLookupRef.current = legendLookup;

  const updateLegendForTime = (timeSec: number | null) => {
    const list = candlesRef.current;
    if (list.length === 0) {
      setLegend(null);
      return;
    }
    const target =
      timeSec !== null
        ? legendLookupRef.current.candleByTime.get(timeSec) ?? list[list.length - 1]!
        : list[list.length - 1]!;
    const changePct = target.open !== 0 ? ((target.close - target.open) / target.open) * 100 : 0;
    const indValues = legendLookupRef.current.indMaps.map((im) => ({
      id: im.id,
      label: im.label,
      color: im.color,
      value: im.map.get(target.time) ?? '--',
    }));
    setLegend({
      time: target.time,
      open: target.open,
      high: target.high,
      low: target.low,
      close: target.close,
      volume: target.volume,
      changePct,
      indicators: indValues,
    });
  };

  // 1. Initialize chart instance once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: '#000000' },
        textColor: '#9ca3af',
        panes: {
          separatorColor: '#1c1c1c',
          separatorHoverColor: '#2962ff',
          enableResize: true,
        },
      },
      grid: {
        vertLines: { color: '#111111' },
        horzLines: { color: '#111111' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: '#404040', labelBackgroundColor: '#1c1c1c' },
        horzLine: { color: '#404040', labelBackgroundColor: '#1c1c1c' },
      },
      rightPriceScale: {
        borderColor: '#1c1c1c',
        autoScale: true,
        minimumWidth: 68,
      },
      timeScale: {
        borderColor: '#1c1c1c',
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 8,
      },
    });

    chartRef.current = chart;
    setPane0Element(chart.panes()[0]?.getHTMLElement() ?? null);

    const onCrosshairMove = (param: { time?: Time; point?: { x: number; y: number } }) => {
      if (typeof param.time === 'number') {
        updateLegendForTime(param.time);
      } else {
        updateLegendForTime(null);
      }

      const main = mainSeriesRef.current;
      const pane0 = chart.panes()[0]?.getHTMLElement();
      if (param.point && main && pane0) {
        if (hoverClearTimerRef.current) {
          clearTimeout(hoverClearTimerRef.current);
          hoverClearTimerRef.current = null;
        }
        const paneHeight = pane0.clientHeight;
        if (param.point.y >= 4 && param.point.y <= paneHeight - 4) {
          const price = main.coordinateToPrice(param.point.y);
          const priceScaleWidth = chart.priceScale('right').width();
          if (price !== null && Number.isFinite(price)) {
            setHoverAxis({
              y: param.point.y,
              price: Number(price),
              priceScaleWidth,
            });
            return;
          }
        }
      }
      if (hoveringPlusRef.current) return;
      if (!hoverClearTimerRef.current) {
        hoverClearTimerRef.current = setTimeout(() => {
          hoverClearTimerRef.current = null;
          if (!hoveringPlusRef.current) {
            setHoverAxis(null);
          }
        }, 90);
      }
    };
    chart.subscribeCrosshairMove(onCrosshairMove);

    const onChartClick = () => {
      const st = useTerminalStore.getState();
      if (st.activeTool === 'select' && (st.selectedDrawingId || st.editingDrawingId)) {
        st.setSelectedDrawingId(null);
        st.setEditingDrawingId(null);
      }
    };
    chart.subscribeClick(onChartClick);

    const onVisibleRange = (range: { from: number; to: number } | null) => {
      if (!range) return;
      if (range.from < 25) {
        void loadOlderHistory();
      }
    };
    chart.timeScale().subscribeVisibleLogicalRangeChange(onVisibleRange);

    return () => {
      chart.unsubscribeCrosshairMove(onCrosshairMove);
      chart.unsubscribeClick(onChartClick);
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(onVisibleRange);
      chart.remove();
      chartRef.current = null;
      mainSeriesRef.current = null;
      volumeSeriesRef.current = null;
      sessionsPrimitiveRef.current = null;
      drawingsPrimitiveRef.current = null;
      countdownPrimitiveRef.current = null;
      indicatorSeriesRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Apply theme, grid, timezone, and price scale mode dynamically (no reload)
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    const isDark = settings.theme === 'dark';
    const bg = isDark ? '#000000' : '#ffffff';
    const text = isDark ? '#9ca3af' : '#475569';
    const border = isDark ? '#1c1c1c' : '#e2e8f0';
    const gridColor = settings.showGrid ? (isDark ? '#111111' : '#f1f5f9') : 'transparent';

    const scaleMode =
      settings.priceScaleMode === 'log'
        ? PriceScaleMode.Logarithmic
        : settings.priceScaleMode === 'percent'
          ? PriceScaleMode.Percentage
          : PriceScaleMode.Normal;

    chart.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: bg },
        textColor: text,
        panes: {
          separatorColor: border,
          separatorHoverColor: '#2962ff',
        },
      },
      grid: {
        vertLines: { color: gridColor },
        horzLines: { color: gridColor },
      },
      rightPriceScale: {
        borderColor: border,
        mode: scaleMode,
      },
      localization: {
        timeFormatter: (time: Time) =>
          typeof time === 'number'
            ? formatAxisTime(time, settings.timezone, settings.timeFormat !== '24h')
            : String(time),
      },
      timeScale: {
        borderColor: border,
        tickMarkFormatter: (time: Time, tickType: TickMarkType) =>
          typeof time === 'number'
            ? formatAxisTime(time, settings.timezone, settings.timeFormat !== '24h', tickType)
            : '',
      },
    });
  }, [settings.theme, settings.showGrid, settings.priceScaleMode, settings.timezone, settings.timeFormat]);

  const resetChartView = () => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.priceScale('right').applyOptions({ autoScale: true });
    const count = candles.length;
    if (count > 0) {
      const visibleBars = Math.min(180, count);
      chart.timeScale().setVisibleLogicalRange({
        from: Math.max(0, count - visibleBars),
        to: count + 8,
      });
    } else {
      chart.timeScale().fitContent();
    }
  };

  // Auto-scale / Reset view button trigger
  useEffect(() => {
    if (autoScaleRequestNonce === 0) return;
    resetChartView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoScaleRequestNonce]);

  const captureChartImage = async (mode: 'copy' | 'download') => {
    const chart = chartRef.current;
    if (!chart) {
      throw new Error('Chart is not initialized.');
    }

    const shotCanvas = chart.takeScreenshot(true, false);
    const outCanvas = document.createElement('canvas');
    outCanvas.width = shotCanvas.width;
    outCanvas.height = shotCanvas.height;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable.');
    }

    const store = useTerminalStore.getState();
    const isLight = store.settings.theme === 'light';
    const bgColor = isLight ? '#ffffff' : '#000000';
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
    ctx.drawImage(shotCanvas, 0, 0);

    // Stamp clean View Trade snapshot header badge
    const cssWidth = containerRef.current?.clientWidth || outCanvas.width;
    const dpr = Math.max(1, Math.min(3, outCanvas.width / Math.max(1, cssWidth)));
    const activeSym = store.symbol;
    const activeTf = store.tf;
    const latestBar = store.candles[store.candles.length - 1];
    const tickerPrice = store.tickers[activeSym]?.lastPrice ?? latestBar?.close;
    const priceLabel =
      tickerPrice !== undefined && Number.isFinite(tickerPrice) ? formatPrice(tickerPrice) : '';
    const timeLabel = formatDateTimeInZone(
      Math.floor(Date.now() / 1000),
      store.settings.timezone,
      store.settings.timeFormat !== '24h',
    );

    const badgeText = [
      'VIEW TRADE',
      activeSym,
      activeTf,
      priceLabel,
      timeLabel,
    ]
      .filter(Boolean)
      .join('  •  ');

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.font = '600 11px Inter, system-ui, -apple-system, sans-serif';
    const textWidth = ctx.measureText(badgeText).width;
    const padX = 10;
    const pillW = textWidth + padX * 2;
    const pillH = 24;
    const pillX = 12;
    const pillY = 12;

    ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.90)' : 'rgba(13, 18, 28, 0.84)';
    ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isLight ? '#0f172a' : '#f8fafc';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, pillX + padX, pillY + pillH / 2 + 0.5);
    ctx.restore();

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      outCanvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode chart PNG.'));
      }, 'image/png');
    });

    const triggerDownload = () => {
      const url = URL.createObjectURL(pngBlob);
      const link = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      link.href = url;
      link.download = `view-trade-${activeSym}-${activeTf}-${stamp}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    };

    if (mode === 'copy') {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
          store.pushToast({
            title: 'Chart Image Copied',
            message: `${activeSym} (${activeTf}) copied to clipboard — paste with Ctrl+V to share.`,
            variant: 'info',
          });
          return;
        } catch {
          // Fallback to download when browser clipboard write is restricted
        }
      }
      triggerDownload();
      store.pushToast({
        title: 'Chart Image Saved',
        message: 'Clipboard permission unavailable; downloaded PNG instead.',
        variant: 'info',
      });
      return;
    }

    triggerDownload();
    store.pushToast({
      title: 'Chart Image Downloaded',
      message: `Saved ${activeSym} (${activeTf}) chart PNG.`,
      variant: 'info',
    });
  };

  useEffect(() => {
    const store = useTerminalStore.getState();
    store.registerSnapshotHandler(captureChartImage);
    return () => {
      useTerminalStore.getState().registerSnapshotHandler(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close chart menus on Escape or outside click
  useEffect(() => {
    if (!contextMenu && !plusMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextMenu(null);
        setPlusMenu(null);
      }
    };
    const onDown = () => {
      setContextMenu(null);
      setPlusMenu(null);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
    };
  }, [contextMenu, plusMenu]);

  // 3. Rebuild main series & volume series when chartType or up/down colors or showVolume change
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    if (mainSeriesRef.current && mainChartTypeRef.current !== settings.chartType) {
      if (sessionsPrimitiveRef.current) {
        try {
          mainSeriesRef.current.detachPrimitive(sessionsPrimitiveRef.current);
        } catch {
          // ignore
        }
      }
      if (drawingsPrimitiveRef.current) {
        try {
          mainSeriesRef.current.detachPrimitive(drawingsPrimitiveRef.current);
        } catch {
          // ignore
        }
      }
      if (countdownPrimitiveRef.current) {
        try {
          mainSeriesRef.current.detachPrimitive(countdownPrimitiveRef.current);
        } catch {
          // ignore
        }
      }
      chart.removeSeries(mainSeriesRef.current);
      mainSeriesRef.current = null;
    }

    if (!mainSeriesRef.current) {
      let s: ISeriesApi<SeriesType, Time>;
      if (settings.chartType === 'candles' || settings.chartType === 'heikin-ashi') {
        s = chart.addSeries(CandlestickSeries, {
          upColor: settings.upColor,
          downColor: settings.downColor,
          wickUpColor: settings.upColor,
          wickDownColor: settings.downColor,
          borderVisible: false,
          lastValueVisible: false,
        });
      } else if (settings.chartType === 'hollow') {
        s = chart.addSeries(CandlestickSeries, {
          upColor: 'transparent',
          downColor: settings.downColor,
          wickUpColor: settings.upColor,
          wickDownColor: settings.downColor,
          borderUpColor: settings.upColor,
          borderDownColor: settings.downColor,
          borderVisible: true,
          lastValueVisible: false,
        });
      } else if (settings.chartType === 'bars') {
        s = chart.addSeries(BarSeries, {
          upColor: settings.upColor,
          downColor: settings.downColor,
          lastValueVisible: false,
        });
      } else if (settings.chartType === 'area') {
        s = chart.addSeries(AreaSeries, {
          lineColor: '#2962ff',
          topColor: 'rgba(41, 98, 255, 0.32)',
          bottomColor: 'rgba(41, 98, 255, 0.0)',
          lineWidth: 2,
          lastValueVisible: false,
        });
      } else {
        s = chart.addSeries(LineSeries, {
          color: '#2962ff',
          lineWidth: 2,
          lastValueVisible: false,
        });
      }

      const sessions = new SessionsPrimitive();
      s.attachPrimitive(sessions);
      sessionsPrimitiveRef.current = sessions;

      const drawingsPrim = new DrawingsPrimitive();
      s.attachPrimitive(drawingsPrim);
      drawingsPrimitiveRef.current = drawingsPrim;

      const countdownPrim = new CountdownAxisPrimitive();
      s.attachPrimitive(countdownPrim);
      countdownPrimitiveRef.current = countdownPrim;

      mainSeriesRef.current = s;
      mainChartTypeRef.current = settings.chartType;
      setPane0Element(chart.panes()[0]?.getHTMLElement() ?? null);
    } else {
      // Update colors cleanly without recreating series
      if (settings.chartType === 'candles' || settings.chartType === 'heikin-ashi') {
        mainSeriesRef.current.applyOptions({
          upColor: settings.upColor,
          downColor: settings.downColor,
          wickUpColor: settings.upColor,
          wickDownColor: settings.downColor,
        });
      } else if (settings.chartType === 'hollow') {
        mainSeriesRef.current.applyOptions({
          downColor: settings.downColor,
          wickUpColor: settings.upColor,
          wickDownColor: settings.downColor,
          borderUpColor: settings.upColor,
          borderDownColor: settings.downColor,
        });
      } else if (settings.chartType === 'bars') {
        mainSeriesRef.current.applyOptions({
          upColor: settings.upColor,
          downColor: settings.downColor,
        });
      }
    }

    // Volume series
    if (settings.showVolume && !volumeSeriesRef.current) {
      const vol = chart.addSeries(HistogramSeries, {
        priceFormat: { type: 'volume' },
        priceScaleId: 'volume',
      });
      vol.priceScale().applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      volumeSeriesRef.current = vol;
    } else if (!settings.showVolume && volumeSeriesRef.current) {
      chart.removeSeries(volumeSeriesRef.current);
      volumeSeriesRef.current = null;
    }
  }, [settings.chartType, settings.upColor, settings.downColor, settings.showVolume]);

  // 4. Sync candle data + volume + sessions primitive
  useEffect(() => {
    const chart = chartRef.current;
    const main = mainSeriesRef.current;
    if (!chart || !main) return;

    const prevMeta = prevCandlesMetaRef.current;
    const newFirstTime = candles[0]?.time ?? 0;
    const prependedCount =
      prevMeta.symbol === symbol &&
      prevMeta.tf === tf &&
      prevMeta.length > 0 &&
      candles.length > prevMeta.length &&
      newFirstTime < prevMeta.firstTime
        ? candles.length - prevMeta.length
        : 0;

    const prevLogicalRange =
      prependedCount > 0 ? chart.timeScale().getVisibleLogicalRange() : null;

    const sourceCandles =
      settings.chartType === 'heikin-ashi' ? toHeikinAshi(candles) : candles;

    if (
      settings.chartType === 'line' ||
      settings.chartType === 'area'
    ) {
      main.setData(
        sourceCandles.map((c) => ({ time: c.time as Time, value: c.close })),
      );
    } else {
      main.setData(
        sourceCandles.map((c) => ({
          time: c.time as Time,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        })),
      );
    }

    if (volumeSeriesRef.current) {
      const upVol = hexWithAlpha(settings.upColor, '55');
      const downVol = hexWithAlpha(settings.downColor, '55');
      volumeSeriesRef.current.setData(
        candles.map((c) => ({
          time: c.time as Time,
          value: c.volume,
          color: c.close >= c.open ? upVol : downVol,
        })),
      );
    }

    if (sessionsPrimitiveRef.current) {
      sessionsPrimitiveRef.current.setData({
        candles,
        sessions: settings.sessions,
        enabled: settings.sessionsEnabled,
        tf,
        theme: settings.theme,
      });
    }

    if (prependedCount > 0 && prevLogicalRange) {
      chart.timeScale().setVisibleLogicalRange({
        from: prevLogicalRange.from + prependedCount,
        to: prevLogicalRange.to + prependedCount,
      });
    } else if (
      (prevMeta.symbol !== symbol || prevMeta.tf !== tf || prevMeta.length === 0) &&
      candles.length > 0
    ) {
      const visibleBars = Math.min(180, candles.length);
      chart.timeScale().setVisibleLogicalRange({
        from: Math.max(0, candles.length - visibleBars),
        to: candles.length + 6,
      });
    }

    prevCandlesMetaRef.current = {
      symbol,
      tf,
      firstTime: newFirstTime,
      length: candles.length,
    };

    updateLegendForTime(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    candles,
    symbol,
    tf,
    settings.chartType,
    settings.upColor,
    settings.downColor,
    settings.showVolume,
    settings.sessions,
    settings.sessionsEnabled,
    settings.theme,
  ]);

  // Structural signature so panes/series are only rebuilt when indicator list/style changes, not on live ticks
  const indicatorStructureKey = useMemo(
    () =>
      settings.indicators
        .filter((i) => i.enabled)
        .map((i) => `${i.id}:${i.type}:${i.color}:${i.lineWidth}`)
        .join('|'),
    [settings.indicators],
  );

  // 5a. Build indicator series & oscillator panes only when indicator structure changes
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    for (const seriesList of indicatorSeriesRef.current.values()) {
      for (const s of seriesList) {
        try {
          chart.removeSeries(s);
        } catch {
          // ignore
        }
      }
    }
    indicatorSeriesRef.current.clear();

    while (chart.panes().length > 1) {
      chart.removePane(chart.panes().length - 1);
    }

    const enabled = settings.indicators.filter((ind) => ind.enabled);
    for (const cfg of enabled) {
      const lw = Math.max(1, Math.min(4, cfg.lineWidth)) as 1 | 2 | 3 | 4;

      if (cfg.type === 'ema' || cfg.type === 'sma' || cfg.type === 'vwap') {
        const s = chart.addSeries(
          LineSeries,
          {
            color: cfg.color,
            lineWidth: lw,
            priceLineVisible: false,
            lastValueVisible: true,
          },
          0,
        );
        indicatorSeriesRef.current.set(cfg.id, [s]);
      } else if (cfg.type === 'bb') {
        const upper = chart.addSeries(
          LineSeries,
          { color: cfg.color, lineWidth: lw, priceLineVisible: false, lastValueVisible: false },
          0,
        );
        const middle = chart.addSeries(
          LineSeries,
          {
            color: cfg.color,
            lineWidth: 1,
            lineStyle: LineStyle.Dashed,
            priceLineVisible: false,
            lastValueVisible: false,
          },
          0,
        );
        const lower = chart.addSeries(
          LineSeries,
          { color: cfg.color, lineWidth: lw, priceLineVisible: false, lastValueVisible: false },
          0,
        );
        indicatorSeriesRef.current.set(cfg.id, [upper, middle, lower]);
      } else if (cfg.type === 'rsi') {
        const pane = chart.addPane();
        const rsiSeries = pane.addSeries(LineSeries, {
          color: cfg.color,
          lineWidth: lw,
          priceLineVisible: false,
          lastValueVisible: true,
        });
        rsiSeries.createPriceLine({
          price: 70,
          color: 'rgba(239, 83, 80, 0.45)',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: '',
        });
        rsiSeries.createPriceLine({
          price: 30,
          color: 'rgba(38, 166, 154, 0.45)',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: '',
        });
        indicatorSeriesRef.current.set(cfg.id, [rsiSeries]);
      } else if (cfg.type === 'macd') {
        const pane = chart.addPane();
        const hist = pane.addSeries(HistogramSeries, {
          priceLineVisible: false,
          lastValueVisible: false,
        });
        const macdLine = pane.addSeries(LineSeries, {
          color: cfg.color,
          lineWidth: lw,
          priceLineVisible: false,
          lastValueVisible: true,
        });
        const signalLine = pane.addSeries(LineSeries, {
          color: '#f59e0b',
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: true,
        });
        indicatorSeriesRef.current.set(cfg.id, [hist, macdLine, signalLine]);
      } else if (cfg.type === 'atr') {
        const pane = chart.addPane();
        const atrSeries = pane.addSeries(LineSeries, {
          color: cfg.color,
          lineWidth: lw,
          priceLineVisible: false,
          lastValueVisible: true,
        });
        indicatorSeriesRef.current.set(cfg.id, [atrSeries]);
      }
    }

    const allPanes = chart.panes();
    if (allPanes.length > 1) {
      allPanes[0]?.setStretchFactor(3.5);
      for (let i = 1; i < allPanes.length; i++) {
        allPanes[i]?.setStretchFactor(1);
      }
    }
    setPane0Element(allPanes[0]?.getHTMLElement() ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indicatorStructureKey]);

  // 5b. Push computed indicator data in-place on candle updates without rebuilding panes
  useEffect(() => {
    for (const item of computedIndicators) {
      const seriesList = indicatorSeriesRef.current.get(item.cfg.id);
      if (!seriesList || seriesList.length === 0) continue;

      if (item.kind === 'line' || item.kind === 'rsi' || item.kind === 'atr') {
        seriesList[0]?.setData(
          item.data.map((p) => ({ time: p.time as Time, value: p.value })),
        );
      } else if (item.kind === 'bb') {
        seriesList[0]?.setData(item.data.map((p) => ({ time: p.time as Time, value: p.upper })));
        seriesList[1]?.setData(item.data.map((p) => ({ time: p.time as Time, value: p.middle })));
        seriesList[2]?.setData(item.data.map((p) => ({ time: p.time as Time, value: p.lower })));
      } else if (item.kind === 'macd') {
        seriesList[0]?.setData(
          item.data.map((p) => ({
            time: p.time as Time,
            value: p.histogram,
            color: p.histogram >= 0 ? 'rgba(38, 166, 154, 0.55)' : 'rgba(239, 83, 80, 0.55)',
          })),
        );
        seriesList[1]?.setData(item.data.map((p) => ({ time: p.time as Time, value: p.macd })));
        seriesList[2]?.setData(item.data.map((p) => ({ time: p.time as Time, value: p.signal })));
      }
    }
  }, [computedIndicators, indicatorStructureKey]);

  // 6. Render active price alerts & open backtest trade lines on main series
  useEffect(() => {
    const main = mainSeriesRef.current;
    if (!main) return;
    for (const line of alertPriceLinesRef.current) {
      try {
        main.removePriceLine(line);
      } catch {
        // ignore
      }
    }
    alertPriceLinesRef.current = [];

    const activeSymbolAlerts = alerts.filter(
      (a) =>
        a.active &&
        a.symbol === symbol &&
        a.condition !== 'rsi_above' &&
        a.condition !== 'rsi_below',
    );
    for (const alert of activeSymbolAlerts) {
      const pl = main.createPriceLine({
        price: alert.price,
        color: '#f59e0b',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: `Alert (${alert.condition})`,
      });
      alertPriceLinesRef.current.push(pl);
    }

    const openBt = backtestTrades.filter(
      (t) => t.status === 'open' && t.symbol === symbol,
    );
    for (const t of openBt) {
      alertPriceLinesRef.current.push(
        main.createPriceLine({
          price: t.entryPrice,
          color: t.side === 'long' ? '#26a69a' : '#ef5350',
          lineWidth: 2,
          lineStyle: LineStyle.Solid,
          axisLabelVisible: true,
          title: `${t.side.toUpperCase()} ${t.qty}`,
        }),
      );
      if (t.stopLoss) {
        alertPriceLinesRef.current.push(
          main.createPriceLine({
            price: t.stopLoss,
            color: '#ef5350',
            lineWidth: 1,
            lineStyle: LineStyle.Dotted,
            axisLabelVisible: true,
            title: 'SL',
          }),
        );
      }
      if (t.takeProfit) {
        alertPriceLinesRef.current.push(
          main.createPriceLine({
            price: t.takeProfit,
            color: '#26a69a',
            lineWidth: 1,
            lineStyle: LineStyle.Dotted,
            axisLabelVisible: true,
            title: 'TP',
          }),
        );
      }
    }
  }, [alerts, backtestTrades, symbol, settings.chartType]);

  const handleContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const chart = chartRef.current;
    const main = mainSeriesRef.current;
    const el = containerRef.current;
    if (!chart || !main || !el) return;

    const rect = el.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;

    const rawPrice = main.coordinateToPrice(relY);
    const price =
      rawPrice !== null && Number.isFinite(rawPrice)
        ? Number(Number(rawPrice).toFixed(rawPrice >= 100 ? 2 : rawPrice >= 1 ? 4 : 6))
        : null;

    const logical = chart.timeScale().coordinateToLogical(relX);
    const time =
      logical !== null && candles.length > 0
        ? logicalToTime(Number(logical), candles, tf)
        : null;

    let nearbyAlert: Alert | null = null;
    let bestAlertDist = 14;
    for (const a of alerts) {
      if (a.symbol !== symbol) continue;
      if (a.condition === 'rsi_above' || a.condition === 'rsi_below') continue;
      const ay = main.priceToCoordinate(a.price);
      if (ay !== null && Number.isFinite(ay)) {
        const dist = Math.abs(Number(ay) - relY);
        if (dist <= bestAlertDist) {
          bestAlertDist = dist;
          nearbyAlert = a;
        }
      }
    }

    setPlusMenu(null);
    setContextMenu({
      x: Math.min(relX, Math.max(10, rect.width - 245)),
      y: Math.min(relY, Math.max(10, rect.height - 290)),
      price,
      time,
      nearbyAlert,
    });
  };

  const quickCreateAlert = async (price: number) => {
    const store = useTerminalStore.getState();
    const lastClose = candles[candles.length - 1]?.close ?? price;
    const condition = price > lastClose ? 'above' : price < lastClose ? 'below' : 'cross';
    await store.createAlert({
      symbol,
      condition,
      price,
      message: `${symbol} ${condition} ${formatPrice(price)}`,
    });
  };

  const quickCreateHLine = (price: number) => {
    const store = useTerminalStore.getState();
    const t = candles[candles.length - 1]?.time ?? Math.floor(Date.now() / 1000);
    store.addDrawing({
      id: crypto.randomUUID(),
      symbol,
      type: 'hline',
      points: [{ time: t, price }],
      style: store.getToolDefaultStyle('hline'),
      createdAt: Date.now(),
    });
  };

  // Sync drawings synchronously into Lightweight Charts primitive (120fps locked on vertical & horizontal pan/zoom)
  useEffect(() => {
    drawingsPrimitiveRef.current?.setData({
      drawings,
      draftDrawing,
      selectedDrawingId,
      candles,
      tf,
    });
  }, [drawings, draftDrawing, selectedDrawingId, candles, tf, settings.chartType]);

  return (
    <div
      onContextMenu={handleContextMenu}
      className="relative flex-1 h-full w-full overflow-hidden bg-[var(--vt-bg)]"
    >
      {/* Lightweight Charts mount container */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Drawing interaction overlay anchored strictly to Pane 0 */}
      <DrawingCanvas
        chart={chartRef.current}
        series={mainSeriesRef.current}
        paneElement={pane0Element}
        candles={candles}
        tf={tf}
        symbol={symbol}
        onDraftChange={setDraftDrawing}
      />

      {/* Draggable Favorite Chart Tools Bar */}
      <FavoriteToolsBar />

      {/* Selected Drawing Floating Properties & Per-Tool Settings Modal */}
      <DrawingSettingsBar />

      {/* Multi-TF Bar Replay & Backtest Simulator Bar */}
      <ReplayBar />

      {/* TradingView-style Price Axis Hover '+' Button */}
      {hoverAxis && (
        <button
          type="button"
          onMouseEnter={() => {
            hoveringPlusRef.current = true;
            if (hoverClearTimerRef.current) {
              clearTimeout(hoverClearTimerRef.current);
              hoverClearTimerRef.current = null;
            }
          }}
          onMouseLeave={() => {
            hoveringPlusRef.current = false;
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            setContextMenu(null);
            setPlusMenu((prev) =>
              prev && Math.abs(prev.y - hoverAxis.y) < 8 ? null : hoverAxis,
            );
          }}
          title={`Add Alert or Line at ${formatPrice(hoverAxis.price)}`}
          style={{
            top: Math.max(4, hoverAxis.y - 11),
            right: Math.max(4, hoverAxis.priceScaleWidth + 3),
          }}
          className="absolute z-30 w-[22px] h-[22px] rounded-md vt-glass-floating hover:bg-vt-accent text-[var(--vt-text)] hover:text-white flex items-center justify-center transition-colors"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
        </button>
      )}

      {/* Quick Action Menu from Price Axis '+' Button */}
      {plusMenu && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          style={{
            top: Math.max(8, plusMenu.y - 16),
            right: Math.max(12, plusMenu.priceScaleWidth + 30),
          }}
          className="absolute z-40 w-56 rounded-xl vt-glass-floating p-1.5 flex flex-col gap-0.5 text-xs"
        >
          <div className="px-2.5 py-1 text-[10px] font-mono text-[var(--vt-muted)] border-b border-[var(--vt-border)]">
            {symbol} @ {formatPrice(plusMenu.price)}
          </div>
          <button
            type="button"
            onClick={() => {
              const p = plusMenu.price;
              setPlusMenu(null);
              void quickCreateAlert(p);
            }}
            className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-vt-accent/20 flex items-center gap-2 text-[var(--vt-text)]"
          >
            <Bell className="w-3.5 h-3.5 text-amber-400" />
            <span>Add Alert @ {formatPrice(plusMenu.price)}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const p = plusMenu.price;
              setPlusMenu(null);
              useTerminalStore.getState().openAlertsAtPrice(p);
            }}
            className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-[var(--vt-elevated)] flex items-center gap-2 text-[var(--vt-text)]"
          >
            <Bell className="w-3.5 h-3.5 text-vt-accent" />
            <span>Custom Alert Options...</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const p = plusMenu.price;
              setPlusMenu(null);
              quickCreateHLine(p);
            }}
            className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-[var(--vt-elevated)] flex items-center gap-2 text-[var(--vt-text)]"
          >
            <Minus className="w-3.5 h-3.5 text-[var(--vt-muted)]" />
            <span>Draw Horizontal Line</span>
          </button>
        </div>
      )}

      {/* TradingView-style Right-Click Chart Context Menu */}
      {contextMenu && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          style={{ left: contextMenu.x, top: contextMenu.y }}
          className="absolute z-50 w-60 rounded-xl vt-glass-floating p-1.5 flex flex-col gap-0.5 text-xs"
        >
          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              resetChartView();
            }}
            className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-[var(--vt-elevated)] flex items-center justify-between text-[var(--vt-text)]"
          >
            <span className="flex items-center gap-2">
              <RotateCcw className="w-3.5 h-3.5 text-vt-accent" />
              Reset Chart View
            </span>
            <span className="text-[10px] font-mono text-[var(--vt-muted)]">Auto</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              void useTerminalStore.getState().captureChartSnapshot('copy');
            }}
            className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-[var(--vt-elevated)] flex items-center justify-between text-[var(--vt-text)]"
          >
            <span className="flex items-center gap-2">
              <Camera className="w-3.5 h-3.5 text-vt-accent" />
              Copy Chart Image
            </span>
            <span className="text-[10px] font-mono text-[var(--vt-muted)]">PNG</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              void useTerminalStore.getState().captureChartSnapshot('download');
            }}
            className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-[var(--vt-elevated)] flex items-center gap-2 text-[var(--vt-text)]"
          >
            <Download className="w-3.5 h-3.5 text-[var(--vt-muted)]" />
            <span>Save Chart Image</span>
          </button>

          {contextMenu.price !== null && (
            <>
              <div className="my-0.5 h-px bg-[var(--vt-border)]" />
              <button
                type="button"
                onClick={() => {
                  const p = contextMenu.price!;
                  setContextMenu(null);
                  void quickCreateAlert(p);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-vt-accent/20 flex items-center gap-2 text-[var(--vt-text)]"
              >
                <Bell className="w-3.5 h-3.5 text-amber-400" />
                <span>Add Alert on {symbol} @ {formatPrice(contextMenu.price)}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const p = contextMenu.price!;
                  setContextMenu(null);
                  useTerminalStore.getState().openAlertsAtPrice(p);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-[var(--vt-elevated)] flex items-center gap-2 text-[var(--vt-text)]"
              >
                <Bell className="w-3.5 h-3.5 text-vt-accent" />
                <span>Alert Dialog @ {formatPrice(contextMenu.price)}...</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const p = contextMenu.price!;
                  setContextMenu(null);
                  quickCreateHLine(p);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-[var(--vt-elevated)] flex items-center gap-2 text-[var(--vt-text)]"
              >
                <Minus className="w-3.5 h-3.5 text-[var(--vt-muted)]" />
                <span>Horizontal Line @ {formatPrice(contextMenu.price)}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const p = String(contextMenu.price!);
                  setContextMenu(null);
                  void navigator.clipboard?.writeText(p).catch(() => {});
                  useTerminalStore.getState().pushToast({
                    title: 'Copied Price',
                    message: `${symbol}: ${p}`,
                    variant: 'info',
                  });
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-[var(--vt-elevated)] flex items-center gap-2 text-[var(--vt-text)]"
              >
                <Copy className="w-3.5 h-3.5 text-[var(--vt-muted)]" />
                <span>Copy Price ({formatPrice(contextMenu.price)})</span>
              </button>
            </>
          )}

          {contextMenu.time !== null && (
            <button
              type="button"
              onClick={() => {
                const t = contextMenu.time!;
                setContextMenu(null);
                useTerminalStore.getState().setReplayStartByTime(t);
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-[var(--vt-elevated)] flex items-center gap-2 text-[var(--vt-text)]"
            >
              <Scissors className="w-3.5 h-3.5 text-vt-accent" />
              <span>Start Bar Replay Here</span>
            </button>
          )}

          <div className="my-0.5 h-px bg-[var(--vt-border)]" />

          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              useTerminalStore
                .getState()
                .updateSettings({ magnetMode: !settings.magnetMode });
            }}
            className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-[var(--vt-elevated)] flex items-center justify-between text-[var(--vt-text)]"
          >
            <span className="flex items-center gap-2">
              <Magnet className="w-3.5 h-3.5 text-[var(--vt-muted)]" />
              Magnet Mode
            </span>
            <span className="text-[10px] font-mono text-vt-accent">
              {settings.magnetMode ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              useTerminalStore.getState().setPanel('showAlerts', true);
            }}
            className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-[var(--vt-elevated)] flex items-center gap-2 text-[var(--vt-text)]"
          >
            <Bell className="w-3.5 h-3.5 text-amber-400" />
            <span>Manage All Alerts ({alerts.length})</span>
          </button>

          {contextMenu.nearbyAlert && (
            <button
              type="button"
              onClick={() => {
                const target = contextMenu.nearbyAlert!;
                setContextMenu(null);
                void useTerminalStore.getState().deleteAlert(target.id);
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-vt-down/15 flex items-center gap-2 text-vt-down"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Alert @ {formatPrice(contextMenu.nearbyAlert.price)}</span>
            </button>
          )}

          {alerts.some((a) => a.symbol === symbol) && (
            <button
              type="button"
              onClick={() => {
                setContextMenu(null);
                void useTerminalStore.getState().clearAlerts({ symbol });
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-vt-down/15 flex items-center gap-2 text-vt-down"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete All {symbol} Alerts</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              useTerminalStore.getState().clearDrawings();
            }}
            className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-vt-down/15 flex items-center gap-2 text-vt-down"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove All Drawings</span>
          </button>
        </div>
      )}

      {/* OHLCV + Indicators Legend (always visible with Symbol, TF, O/H/L/C) */}
      <div className="pointer-events-none absolute top-2 left-2.5 z-30 flex flex-col gap-0.5 max-w-[calc(100%-80px)]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-mono vt-glass px-2.5 py-1 rounded-lg border border-[var(--vt-border)]">
          <span className="font-bold text-[var(--vt-text)]">{symbol}</span>
          <span className="px-1 rounded bg-[var(--vt-elevated)] text-[var(--vt-text)] font-semibold">
            {tf}
          </span>
          {legend ? (
            <>
              <span>
                <span className="text-[var(--vt-muted)]">O </span>
                <span className={legend.close >= legend.open ? 'text-vt-up' : 'text-vt-down'}>
                  {formatPrice(legend.open)}
                </span>
              </span>
              <span>
                <span className="text-[var(--vt-muted)]">H </span>
                <span className={legend.close >= legend.open ? 'text-vt-up' : 'text-vt-down'}>
                  {formatPrice(legend.high)}
                </span>
              </span>
              <span>
                <span className="text-[var(--vt-muted)]">L </span>
                <span className={legend.close >= legend.open ? 'text-vt-up' : 'text-vt-down'}>
                  {formatPrice(legend.low)}
                </span>
              </span>
              <span>
                <span className="text-[var(--vt-muted)]">C </span>
                <span className={legend.close >= legend.open ? 'text-vt-up' : 'text-vt-down'}>
                  {formatPrice(legend.close)}
                </span>
              </span>
              <span className={legend.changePct >= 0 ? 'text-vt-up' : 'text-vt-down'}>
                {legend.changePct >= 0 ? '+' : ''}
                {legend.changePct.toFixed(2)}%
              </span>
              <span>
                <span className="text-[var(--vt-muted)]">V </span>
                <span className="text-[var(--vt-text)]">{formatVolume(legend.volume)}</span>
              </span>
            </>
          ) : (
            <span className="text-[var(--vt-muted)]">O --  H --  L --  C --</span>
          )}
          {!replayActive && (
            <span
              title={`Remaining time in ${tf} candle`}
              className="text-vt-accent font-semibold pl-1.5 border-l border-[var(--vt-border)]"
            >
              {countdownText}
            </span>
          )}
        </div>

        {legend && legend.indicators.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-mono px-1">
            {legend.indicators.map((ind) => (
              <span key={ind.id} className="vt-glass px-1.5 py-0.5 rounded border border-[var(--vt-border)]">
                <span style={{ color: ind.color }}>{ind.label}: </span>
                <span className="text-[var(--vt-text)]">{ind.value}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Loading / Older History / Error States */}
      {loadingOlder && (
        <div className="pointer-events-none absolute top-2 right-20 z-20 text-[11px] font-mono px-2 py-0.5 rounded bg-[var(--vt-panel)] border border-[var(--vt-border)] text-[var(--vt-muted)]">
          Loading history...
        </div>
      )}

      {loadingCandles && (
        <div className="absolute inset-0 z-30 flex items-center justify-center backdrop-blur-[2px]">
          <div className="flex flex-col items-center gap-2 px-5 py-3.5 rounded-2xl vt-glass-floating text-xs font-mono text-[var(--vt-text)]">
            <WaveDotsLoader size="sm" className="text-[var(--vt-text)]" />
            <span>Loading {symbol} ({tf})...</span>
          </div>
        </div>
      )}

      {chartError && !loadingCandles && (
        <div className="absolute inset-0 z-30 flex items-center justify-center backdrop-blur-sm p-4">
          <div className="max-w-md w-full rounded-2xl border border-vt-down/50 vt-glass-floating p-4 text-center">
            <div className="text-sm font-semibold text-vt-down mb-1">Unable to load chart data</div>
            <p className="text-xs text-[var(--vt-muted)] mb-3">{chartError}</p>
            <button
              type="button"
              onClick={() => void useTerminalStore.getState().setSymbolAndTf('BTCUSDT', tf)}
              className="px-3 py-1.5 rounded bg-vt-accent text-white text-xs font-medium hover:opacity-90"
            >
              Return to BTCUSDT
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
