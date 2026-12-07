import type {
  IChartApi,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesPrimitive,
  PrimitivePaneViewZOrder,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from 'lightweight-charts';
import {
  TIMEFRAME_SECONDS,
  type Candle,
  type SessionConfig,
  type ThemeMode,
  type Timeframe,
} from '@view-trade/shared';

interface SessionBlock {
  id: SessionConfig['id'];
  name: string;
  color: string;
  accentColor: string;
  x1: number;
  x2: number;
  highPrice: number;
  lowPrice: number;
  highY: number | null;
  lowY: number | null;
  showHighLow: boolean;
}

const SESSION_ACCENTS: Record<SessionConfig['id'], string> = {
  asia: '#2962ff',
  london: '#26a69a',
  newyork: '#f59e0b',
};

function formatSessionPrice(val: number): string {
  if (!Number.isFinite(val)) return '--';
  const abs = Math.abs(val);
  if (abs >= 100) return val.toFixed(2);
  if (abs >= 1) return val.toFixed(4);
  return val.toFixed(5);
}

function rgbaWithAlpha(color: string, alpha: number): string {
  const m = color.match(/rgba?\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (m) {
    return `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${alpha})`;
  }
  if (color.startsWith('#') && color.length === 7) {
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return color;
}

function isHourInSession(hourUtc: number, start: number, end: number): boolean {
  if (start === end) return false;
  if (start < end) {
    return hourUtc >= start && hourUtc < end;
  }
  // Overnight wrap (e.g., 22 -> 6)
  return hourUtc >= start || hourUtc < end;
}

class SessionsRenderer implements IPrimitivePaneRenderer {
  constructor(
    private readonly blocks: SessionBlock[],
    private readonly theme: ThemeMode,
  ) {}

  draw(target: Parameters<IPrimitivePaneRenderer['draw']>[0]): void {
    if (this.blocks.length === 0) return;

    const isDark = this.theme === 'dark';

    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      const height = mediaSize.height;
      for (const block of this.blocks) {
        const left = Math.min(block.x1, block.x2);
        const width = Math.abs(block.x2 - block.x1);
        if (width < 2) continue;

        const hasRangeBox =
          block.highY !== null &&
          block.lowY !== null &&
          Number.isFinite(block.highY) &&
          Number.isFinite(block.lowY);

        const boxTop = hasRangeBox ? Math.min(block.highY!, block.lowY!) : 0;
        const boxBottom = hasRangeBox ? Math.max(block.highY!, block.lowY!) : height;
        const boxH = Math.max(2, boxBottom - boxTop);

        ctx.save();

        // Lightly filled session box bounded between Session High and Session Low
        ctx.fillStyle = rgbaWithAlpha(block.color || block.accentColor, isDark ? 0.1 : 0.08);
        ctx.fillRect(left, boxTop, width, boxH);

        // Subtle vertical side bounds for the session box
        ctx.strokeStyle = rgbaWithAlpha(block.accentColor, isDark ? 0.28 : 0.25);
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(left, boxTop);
        ctx.lineTo(left, boxBottom);
        ctx.moveTo(left + width, boxTop);
        ctx.lineTo(left + width, boxBottom);
        ctx.stroke();

        // Session High & Low dashed markers + price tags
        if (block.showHighLow && hasRangeBox) {
          ctx.strokeStyle = rgbaWithAlpha(block.accentColor, isDark ? 0.78 : 0.85);
          ctx.lineWidth = 1.25;
          ctx.setLineDash([5, 4]);

          ctx.beginPath();
          ctx.moveTo(left, block.highY!);
          ctx.lineTo(left + width, block.highY!);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(left, block.lowY!);
          ctx.lineTo(left + width, block.lowY!);
          ctx.stroke();

          if (width >= 58) {
            ctx.setLineDash([]);
            ctx.font = '600 9.5px JetBrains Mono, ui-monospace, monospace';
            const highText = `H ${formatSessionPrice(block.highPrice)}`;
            const lowText = `L ${formatSessionPrice(block.lowPrice)}`;
            const hTw = ctx.measureText(highText).width + 8;
            const lTw = ctx.measureText(lowText).width + 8;
            const labelX = left + width - Math.max(hTw, lTw) - 4;

            if (labelX > left + 24) {
              // High tag just above top line
              ctx.fillStyle = isDark ? 'rgba(12, 14, 20, 0.78)' : 'rgba(255, 255, 255, 0.88)';
              ctx.fillRect(left + width - hTw - 3, block.highY! - 15, hTw, 13);
              ctx.fillStyle = block.accentColor;
              ctx.fillText(highText, left + width - hTw + 1, block.highY! - 5);

              // Low tag just below bottom line
              ctx.fillStyle = isDark ? 'rgba(12, 14, 20, 0.78)' : 'rgba(255, 255, 255, 0.88)';
              ctx.fillRect(left + width - lTw - 3, block.lowY! + 2, lTw, 13);
              ctx.fillStyle = block.accentColor;
              ctx.fillText(lowText, left + width - lTw + 1, block.lowY! + 12);
            }
          }
        }

        // Session name pill anchored to top-left of box
        if (width >= 32) {
          ctx.setLineDash([]);
          ctx.font = '600 10px Inter, system-ui, sans-serif';
          const padX = 5;
          const badgeW = ctx.measureText(block.name).width + padX * 2;
          const badgeH = 15;
          const badgeY = Math.max(4, boxTop - badgeH - 2);
          ctx.fillStyle = rgbaWithAlpha(block.accentColor, isDark ? 0.24 : 0.16);
          ctx.beginPath();
          ctx.roundRect(left + 3, badgeY, badgeW, badgeH, 4);
          ctx.fill();
          ctx.strokeStyle = rgbaWithAlpha(block.accentColor, 0.45);
          ctx.lineWidth = 0.8;
          ctx.stroke();

          ctx.fillStyle = isDark ? '#f3f4f6' : block.accentColor;
          ctx.fillText(block.name, left + 3 + padX, badgeY + 11);
        }

        ctx.restore();
      }
    });
  }
}

class SessionsPaneView implements IPrimitivePaneView {
  private blocks: SessionBlock[] = [];
  private theme: ThemeMode = 'dark';

  zOrder(): PrimitivePaneViewZOrder {
    return 'bottom';
  }

  setState(blocks: SessionBlock[], theme: ThemeMode): void {
    this.blocks = blocks;
    this.theme = theme;
  }

  renderer(): IPrimitivePaneRenderer | null {
    return new SessionsRenderer(this.blocks, this.theme);
  }
}

export class SessionsPrimitive implements ISeriesPrimitive<Time> {
  private chart: IChartApi | null = null;
  private series: ISeriesApi<SeriesType, Time> | null = null;
  private requestUpdate: (() => void) | null = null;
  private readonly view = new SessionsPaneView();
  private readonly views = [this.view];

  private candles: readonly Candle[] = [];
  private sessions: SessionConfig[] = [];
  private enabled = true;
  private tf: Timeframe = '1h';
  private theme: ThemeMode = 'dark';

  attached(param: SeriesAttachedParameter<Time>): void {
    this.chart = param.chart as IChartApi;
    this.series = param.series as ISeriesApi<SeriesType, Time>;
    this.requestUpdate = param.requestUpdate;
    this.updateAllViews();
  }

  detached(): void {
    this.chart = null;
    this.series = null;
    this.requestUpdate = null;
  }

  setData(params: {
    candles: readonly Candle[];
    sessions: SessionConfig[];
    enabled: boolean;
    tf: Timeframe;
    theme?: ThemeMode;
  }): void {
    this.candles = params.candles;
    this.sessions = params.sessions;
    this.enabled = params.enabled;
    this.tf = params.tf;
    if (params.theme) this.theme = params.theme;
    this.requestUpdate?.();
  }

  updateAllViews(): void {
    if (
      !this.chart ||
      !this.series ||
      !this.enabled ||
      TIMEFRAME_SECONDS[this.tf] >= 86400 ||
      this.candles.length === 0
    ) {
      this.view.setState([], this.theme);
      return;
    }

    const timeScale = this.chart.timeScale();
    const visibleRange = timeScale.getVisibleLogicalRange();
    if (!visibleRange) {
      this.view.setState([], this.theme);
      return;
    }

    let fromIdx = Math.max(0, Math.floor(visibleRange.from) - 2);
    // Extend backwards slightly so session start & true session High/Low aren't clipped by left viewport edge
    const scanStart = Math.max(0, fromIdx - 48);
    let toIdx = Math.min(this.candles.length - 1, Math.ceil(visibleRange.to) + 2);
    const scanEnd = Math.min(this.candles.length - 1, toIdx + 48);
    if (scanStart > scanEnd) {
      this.view.setState([], this.theme);
      return;
    }

    const blocks: SessionBlock[] = [];

    for (const session of this.sessions) {
      if (!session.enabled) continue;

      let activeStartIdx = -1;
      let segHigh = -Infinity;
      let segLow = Infinity;

      for (let i = scanStart; i <= scanEnd; i++) {
        const c = this.candles[i]!;
        const hourUtc = new Date(c.time * 1000).getUTCHours();
        const inSession = isHourInSession(
          hourUtc,
          session.startHourUtc,
          session.endHourUtc,
        );

        const prev = i > scanStart ? this.candles[i - 1]! : null;
        const dayGap = prev ? c.time - prev.time > 43200 : false;

        if (inSession && !dayGap) {
          if (activeStartIdx === -1) {
            activeStartIdx = i;
            segHigh = c.high;
            segLow = c.low;
          } else {
            if (c.high > segHigh) segHigh = c.high;
            if (c.low < segLow) segLow = c.low;
          }
        } else {
          if (activeStartIdx !== -1) {
            if (i - 1 >= fromIdx && activeStartIdx <= toIdx) {
              this.pushBlock(blocks, session, activeStartIdx, i - 1, segHigh, segLow);
            }
            activeStartIdx = -1;
          }
          if (inSession) {
            activeStartIdx = i;
            segHigh = c.high;
            segLow = c.low;
          }
        }
      }

      if (activeStartIdx !== -1 && scanEnd >= fromIdx && activeStartIdx <= toIdx) {
        this.pushBlock(blocks, session, activeStartIdx, scanEnd, segHigh, segLow);
      }
    }

    this.view.setState(blocks, this.theme);
  }

  private pushBlock(
    blocks: SessionBlock[],
    session: SessionConfig,
    startIdx: number,
    endIdx: number,
    segHigh: number,
    segLow: number,
  ): void {
    if (!this.chart || !this.series) return;
    const ts = this.chart.timeScale();
    const x1 = ts.logicalToCoordinate((startIdx - 0.5) as never);
    const x2 = ts.logicalToCoordinate((endIdx + 0.5) as never);
    if (x1 === null || x2 === null) return;

    const highY = this.series.priceToCoordinate(segHigh);
    const lowY = this.series.priceToCoordinate(segLow);

    blocks.push({
      id: session.id,
      name: session.name,
      color: session.color,
      accentColor: SESSION_ACCENTS[session.id] ?? '#2962ff',
      x1,
      x2,
      highPrice: segHigh,
      lowPrice: segLow,
      highY,
      lowY,
      showHighLow: session.showHighLow,
    });
  }

  paneViews(): readonly IPrimitivePaneView[] {
    return this.views;
  }
}
