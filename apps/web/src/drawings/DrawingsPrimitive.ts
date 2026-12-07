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
  type Drawing,
  type LineStrokeStyle,
  type Timeframe,
} from '@view-trade/shared';
import {
  FIB_LEVELS,
  extendSegment,
  pointToScreen,
  type ScreenPoint,
} from './geometry.js';

function formatPrice(p: number): string {
  if (Math.abs(p) >= 1000) return p.toFixed(2);
  if (Math.abs(p) >= 1) return p.toFixed(4);
  return p.toFixed(6);
}

function formatDuration(sec: number): string {
  const abs = Math.abs(sec);
  const d = Math.floor(abs / 86400);
  const h = Math.floor((abs % 86400) / 3600);
  const m = Math.floor((abs % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function colorWithOpacity(hex: string, opacity: number): string {
  if (!hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) {
    return hex;
  }
  const full =
    hex.length === 4
      ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
      : hex;
  const r = parseInt(full.slice(1, 3), 16);
  const g = parseInt(full.slice(3, 5), 16);
  const b = parseInt(full.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

function applyDash(ctx: CanvasRenderingContext2D, lineStyle?: LineStrokeStyle): void {
  if (lineStyle === 'dashed') ctx.setLineDash([7, 5]);
  else if (lineStyle === 'dotted') ctx.setLineDash([2, 4]);
  else ctx.setLineDash([]);
}

interface RenderItem {
  drawing: Drawing;
  pts: ScreenPoint[];
  isSelected: boolean;
}

class DrawingsRenderer implements IPrimitivePaneRenderer {
  constructor(
    private readonly items: RenderItem[],
    private readonly series: ISeriesApi<SeriesType, Time> | null,
    private readonly tf: Timeframe,
  ) {}

  draw(target: Parameters<IPrimitivePaneRenderer['draw']>[0]): void {
    if (this.items.length === 0 || !this.series) return;

    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      const width = mediaSize.width;
      const height = mediaSize.height;

      for (const { drawing, pts, isSelected } of this.items) {
        if (pts.length === 0) continue;

        const color = drawing.style.color || '#2962ff';
        const lw = drawing.style.lineWidth || 2;
        const fillOpacity = drawing.style.fillOpacity ?? 0.16;
        const p0 = pts[0]!;
        const p1 = pts[1] ?? p0;
        const p2 = pts[2] ?? p1;

        ctx.save();
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = lw;
        applyDash(ctx, drawing.style.lineStyle);

        switch (drawing.type) {
          case 'hline':
          case 'hray': {
            const startX = drawing.type === 'hray' ? p0.x : 0;
            ctx.beginPath();
            ctx.moveTo(startX, p0.y);
            ctx.lineTo(width, p0.y);
            ctx.stroke();

            if (drawing.style.text) {
              ctx.font = '11px Inter, system-ui, sans-serif';
              ctx.fillStyle = color;
              ctx.fillText(drawing.style.text, Math.max(8, startX + 8), p0.y - 6);
            }

            if (drawing.style.showPriceLabel !== false) {
              const label = formatPrice(drawing.points[0]!.price);
              ctx.font = '11px JetBrains Mono, monospace';
              const tw = ctx.measureText(label).width + 10;
              ctx.fillStyle = color;
              ctx.fillRect(width - tw - 4, p0.y - 10, tw, 18);
              ctx.fillStyle = '#ffffff';
              ctx.fillText(label, width - tw + 1, p0.y + 3);
            }
            break;
          }

          case 'vline': {
            ctx.beginPath();
            ctx.moveTo(p0.x, 0);
            ctx.lineTo(p0.x, height);
            ctx.stroke();
            if (drawing.style.text) {
              ctx.font = '11px Inter, system-ui, sans-serif';
              ctx.fillStyle = color;
              ctx.fillText(drawing.style.text, p0.x + 6, 16);
            }
            break;
          }

          case 'cross_line': {
            ctx.beginPath();
            ctx.moveTo(0, p0.y);
            ctx.lineTo(width, p0.y);
            ctx.moveTo(p0.x, 0);
            ctx.lineTo(p0.x, height);
            ctx.stroke();
            break;
          }

          case 'trendline':
          case 'ray':
          case 'extended_line': {
            const extLeft =
              drawing.type === 'extended_line' || Boolean(drawing.style.extendLeft);
            const extRight =
              drawing.type === 'ray' ||
              drawing.type === 'extended_line' ||
              Boolean(drawing.style.extendRight);
            const seg = extendSegment(p0, p1, extLeft, extRight);
            ctx.beginPath();
            ctx.moveTo(seg.start.x, seg.start.y);
            ctx.lineTo(seg.end.x, seg.end.y);
            ctx.stroke();

            if (drawing.style.showStats && drawing.points.length >= 2) {
              const dp0 = drawing.points[0]!;
              const dp1 = drawing.points[1]!;
              const diff = dp1.price - dp0.price;
              const pct = dp0.price !== 0 ? (diff / dp0.price) * 100 : 0;
              const bars = Math.round(
                Math.abs(dp1.time - dp0.time) / TIMEFRAME_SECONDS[this.tf],
              );
              const stat = `${diff >= 0 ? '+' : ''}${formatPrice(diff)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%) • ${bars}b`;
              ctx.font = '10px JetBrains Mono, monospace';
              const mx = (p0.x + p1.x) / 2;
              const my = (p0.y + p1.y) / 2 - 8;
              const tw = ctx.measureText(stat).width + 10;
              ctx.fillStyle = 'rgba(12, 12, 14, 0.88)';
              ctx.fillRect(mx - tw / 2, my - 11, tw, 16);
              ctx.fillStyle = '#e5e7eb';
              ctx.fillText(stat, mx - tw / 2 + 5, my);
            }
            break;
          }

          case 'arrow': {
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();

            const angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
            const headLen = 10 + lw;
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(
              p1.x - headLen * Math.cos(angle - Math.PI / 6),
              p1.y - headLen * Math.sin(angle - Math.PI / 6),
            );
            ctx.lineTo(
              p1.x - headLen * Math.cos(angle + Math.PI / 6),
              p1.y - headLen * Math.sin(angle + Math.PI / 6),
            );
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();
            break;
          }

          case 'parallel_channel': {
            const dx = p2.x - p0.x;
            const dy = p2.y - p0.y;
            const q0 = { x: p0.x + dx, y: p0.y + dy };
            const q1 = { x: p1.x + dx, y: p1.y + dy };
            const extL = Boolean(drawing.style.extendLeft);
            const extR = Boolean(drawing.style.extendRight);
            const segA = extendSegment(p0, p1, extL, extR);
            const segB = extendSegment(q0, q1, extL, extR);

            ctx.save();
            ctx.fillStyle = colorWithOpacity(color, fillOpacity);
            ctx.beginPath();
            ctx.moveTo(segA.start.x, segA.start.y);
            ctx.lineTo(segA.end.x, segA.end.y);
            ctx.lineTo(segB.end.x, segB.end.y);
            ctx.lineTo(segB.start.x, segB.start.y);
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            ctx.beginPath();
            ctx.moveTo(segA.start.x, segA.start.y);
            ctx.lineTo(segA.end.x, segA.end.y);
            ctx.moveTo(segB.start.x, segB.start.y);
            ctx.lineTo(segB.end.x, segB.end.y);
            ctx.stroke();

            if (drawing.style.showMidline !== false) {
              ctx.save();
              ctx.setLineDash([4, 4]);
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(
                (segA.start.x + segB.start.x) / 2,
                (segA.start.y + segB.start.y) / 2,
              );
              ctx.lineTo(
                (segA.end.x + segB.end.x) / 2,
                (segA.end.y + segB.end.y) / 2,
              );
              ctx.stroke();
              ctx.restore();
            }
            break;
          }

          case 'rectangle': {
            const left = Math.min(p0.x, p1.x);
            const right = drawing.style.extendRight ? width : Math.max(p0.x, p1.x);
            const top = Math.min(p0.y, p1.y);
            const w = Math.max(1, right - left);
            const h = Math.abs(p1.y - p0.y);
            ctx.fillStyle = drawing.style.fillColor ?? colorWithOpacity(color, fillOpacity);
            ctx.fillRect(left, top, w, h);
            if (drawing.style.showBorder !== false) {
              ctx.strokeRect(left, top, w, h);
            }

            if (drawing.style.showMidline) {
              ctx.save();
              ctx.setLineDash([4, 4]);
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(left, top + h / 2);
              ctx.lineTo(left + w, top + h / 2);
              ctx.stroke();
              ctx.restore();
            }

            if (drawing.style.text) {
              ctx.font = `${drawing.style.fontSize ?? 11}px Inter, system-ui, sans-serif`;
              ctx.fillStyle = color;
              ctx.fillText(drawing.style.text, left + 6, top + 14);
            }
            break;
          }

          case 'ellipse': {
            const cx = (p0.x + p1.x) / 2;
            const cy = (p0.y + p1.y) / 2;
            const rx = Math.max(2, Math.abs(p1.x - p0.x) / 2);
            const ry = Math.max(2, Math.abs(p1.y - p0.y) / 2);
            ctx.fillStyle = colorWithOpacity(color, fillOpacity);
            ctx.beginPath();
            ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
            ctx.fill();
            if (drawing.style.showBorder !== false) {
              ctx.stroke();
            }
            break;
          }

          case 'triangle': {
            ctx.fillStyle = colorWithOpacity(color, fillOpacity);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.closePath();
            ctx.fill();
            if (drawing.style.showBorder !== false) {
              ctx.stroke();
            }
            break;
          }

          case 'brush':
          case 'highlighter': {
            if (pts.length > 1) {
              ctx.save();
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.setLineDash([]);
              if (drawing.type === 'highlighter') {
                ctx.globalAlpha = Math.max(0.15, Math.min(0.7, fillOpacity * 2));
                ctx.lineWidth = Math.max(8, lw * 4);
              }
              ctx.beginPath();
              ctx.moveTo(p0.x, p0.y);
              for (let i = 1; i < pts.length; i++) {
                ctx.lineTo(pts[i]!.x, pts[i]!.y);
              }
              ctx.stroke();
              ctx.restore();
            }
            break;
          }

          case 'long_position':
          case 'short_position': {
            const dp0 = drawing.points[0]!;
            const dp1 = drawing.points[1] ?? dp0;
            const dp2 = drawing.points[2] ?? dp1;
            const isLong = drawing.type === 'long_position';

            const left = Math.min(p0.x, p1.x, p2.x);
            const right = drawing.style.extendRight
              ? width
              : Math.max(p1.x, p2.x, left + 60);
            const boxW = Math.max(40, right - left);

            const tpColor = drawing.style.tpColor || '#26a69a';
            const slColor = drawing.style.slColor || '#ef5350';
            const boxOpacity = drawing.style.fillOpacity ?? 0.22;

            // TradingView-style borderless translucent Target & Stop boxes
            const tpTop = Math.min(p0.y, p1.y);
            const tpH = Math.abs(p1.y - p0.y);
            ctx.fillStyle = colorWithOpacity(tpColor, boxOpacity);
            ctx.fillRect(left, tpTop, boxW, tpH);

            const slTop = Math.min(p0.y, p2.y);
            const slH = Math.abs(p2.y - p0.y);
            ctx.fillStyle = colorWithOpacity(slColor, boxOpacity);
            ctx.fillRect(left, slTop, boxW, slH);

            // Thin entry divider line
            ctx.strokeStyle = 'rgba(229, 231, 235, 0.75)';
            ctx.lineWidth = 1;
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(left, p0.y);
            ctx.lineTo(left + boxW, p0.y);
            ctx.stroke();

            const tpDiff = isLong ? dp1.price - dp0.price : dp0.price - dp1.price;
            const slDiff = isLong ? dp0.price - dp2.price : dp2.price - dp0.price;
            const tpPct = dp0.price !== 0 ? (tpDiff / dp0.price) * 100 : 0;
            const slPct = dp0.price !== 0 ? (slDiff / dp0.price) * 100 : 0;
            const rr = slDiff > 0 ? tpDiff / slDiff : 0;

            const acct = drawing.style.accountSize ?? 10000;
            const riskPct = drawing.style.riskPercent ?? 1;
            const riskAmt = (acct * riskPct) / 100;
            const qty = slDiff > 0 ? riskAmt / slDiff : 0;
            const qtyLabel =
              qty > 0 ? ` • Qty ${qty >= 10 ? qty.toFixed(1) : qty.toFixed(3)}` : '';

            ctx.font = '10px JetBrains Mono, monospace';
            if (tpH >= 18 && boxW >= 90) {
              ctx.fillStyle = tpColor;
              ctx.fillText(
                `Target: ${formatPrice(dp1.price)} (${tpPct >= 0 ? '+' : ''}${tpPct.toFixed(2)}%)`,
                left + 6,
                isLong ? tpTop + 13 : tpTop + tpH - 5,
              );
            }
            if (slH >= 18 && boxW >= 90) {
              ctx.fillStyle = slColor;
              ctx.fillText(
                `Stop: ${formatPrice(dp2.price)} (-${Math.abs(slPct).toFixed(2)}%)`,
                left + 6,
                isLong ? slTop + slH - 5 : slTop + 13,
              );
            }

            const label = `${isLong ? 'LONG' : 'SHORT'}  R:R ${rr.toFixed(2)}${qtyLabel}`;
            ctx.font = '11px JetBrains Mono, monospace';
            const tw = ctx.measureText(label).width + 12;
            ctx.fillStyle = 'rgba(12, 12, 14, 0.88)';
            ctx.fillRect(left + 4, p0.y - 10, tw, 18);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(label, left + 10, p0.y + 3);
            break;
          }

          case 'fibonacci': {
            const left = Math.min(p0.x, p1.x);
            const right = drawing.style.extendRight ? width : Math.max(p0.x, p1.x);
            const spanX = Math.max(right - left, 80);
            const rawStart = drawing.points[0]!.price;
            const rawEnd = (drawing.points[1] ?? drawing.points[0]!).price;
            const startPrice = drawing.style.fibReverse ? rawEnd : rawStart;
            const endPrice = drawing.style.fibReverse ? rawStart : rawEnd;
            const diff = endPrice - startPrice;
            const levels = drawing.style.fibLevels ?? [...FIB_LEVELS];

            if (fillOpacity > 0) {
              const topY = Math.min(p0.y, p1.y);
              const h = Math.abs(p1.y - p0.y);
              ctx.fillStyle = colorWithOpacity(color, Math.min(0.14, fillOpacity));
              ctx.fillRect(left, topY, spanX, h);
            }

            ctx.font = '11px JetBrains Mono, monospace';
            for (const lvl of levels) {
              const levelPrice = endPrice - diff * lvl;
              const ly = this.series!.priceToCoordinate(levelPrice);
              if (ly === null) continue;
              ctx.save();
              ctx.strokeStyle =
                lvl === 0 || lvl === 1 || lvl === 0.5 || lvl === 0.618
                  ? color
                  : `${color}99`;
              ctx.lineWidth = lvl === 0.618 ? Math.max(1.5, lw) : 1;
              applyDash(
                ctx,
                lvl === 0 || lvl === 1 ? 'solid' : drawing.style.lineStyle ?? 'dashed',
              );
              ctx.beginPath();
              ctx.moveTo(left, ly);
              ctx.lineTo(left + spanX, ly);
              ctx.stroke();

              ctx.fillStyle = color;
              const txt =
                drawing.style.showPriceLabel !== false
                  ? `${(lvl * 100).toFixed(1)}% (${formatPrice(levelPrice)})`
                  : `${(lvl * 100).toFixed(1)}%`;
              ctx.fillText(txt, left + 4, ly - 3);
              ctx.restore();
            }
            break;
          }

          case 'text': {
            const txt = drawing.style.text || 'Note';
            const fs = drawing.style.fontSize ?? 13;
            ctx.font = `${fs}px Inter, system-ui, sans-serif`;
            const tw = ctx.measureText(txt).width + 14;
            const bh = fs + 10;
            if (drawing.style.showBackground !== false) {
              ctx.fillStyle = 'rgba(12, 12, 14, 0.88)';
              ctx.strokeStyle = color;
              ctx.lineWidth = 1;
              ctx.setLineDash([]);
              ctx.fillRect(p0.x, p0.y - bh + 4, tw, bh);
              ctx.strokeRect(p0.x, p0.y - bh + 4, tw, bh);
            }
            ctx.fillStyle = drawing.style.showBackground === false ? color : '#e5e7eb';
            ctx.fillText(txt, p0.x + 7, p0.y);
            break;
          }

          case 'callout': {
            const txt = drawing.style.text || 'Callout';
            const fs = drawing.style.fontSize ?? 12;
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();

            ctx.font = `${fs}px Inter, system-ui, sans-serif`;
            const tw = ctx.measureText(txt).width + 14;
            const bh = fs + 10;
            ctx.fillStyle = 'rgba(12, 12, 14, 0.92)';
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.25;
            ctx.fillRect(p1.x, p1.y - bh + 4, tw, bh);
            ctx.strokeRect(p1.x, p1.y - bh + 4, tw, bh);
            ctx.fillStyle = '#e5e7eb';
            ctx.fillText(txt, p1.x + 7, p1.y);
            break;
          }

          case 'price_label': {
            const label = drawing.style.text
              ? `${drawing.style.text}: ${formatPrice(drawing.points[0]!.price)}`
              : formatPrice(drawing.points[0]!.price);
            const fs = drawing.style.fontSize ?? 11;
            ctx.font = `${fs}px JetBrains Mono, monospace`;
            const tw = ctx.measureText(label).width + 14;
            const bh = fs + 10;
            ctx.setLineDash([]);
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p0.x + 8, p0.y - bh / 2);
            ctx.lineTo(p0.x + 8 + tw, p0.y - bh / 2);
            ctx.lineTo(p0.x + 8 + tw, p0.y + bh / 2);
            ctx.lineTo(p0.x + 8, p0.y + bh / 2);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.fillText(label, p0.x + 13, p0.y + 4);
            break;
          }

          case 'measure': {
            const left = Math.min(p0.x, p1.x);
            const top = Math.min(p0.y, p1.y);
            const w = Math.abs(p1.x - p0.x);
            const h = Math.abs(p1.y - p0.y);
            const dp0 = drawing.points[0]!;
            const dp1 = drawing.points[1] ?? dp0;
            const priceDiff = dp1.price - dp0.price;
            const pct = dp0.price !== 0 ? (priceDiff / dp0.price) * 100 : 0;
            const isUp = priceDiff >= 0;
            const boxColor = isUp ? '#26a69a' : '#ef5350';
            const bars = Math.round(
              Math.abs(dp1.time - dp0.time) / TIMEFRAME_SECONDS[this.tf],
            );

            ctx.fillStyle = isUp ? 'rgba(38, 166, 154, 0.14)' : 'rgba(239, 83, 80, 0.14)';
            ctx.strokeStyle = boxColor;
            ctx.lineWidth = 1.5;
            ctx.setLineDash([]);
            ctx.fillRect(left, top, w, h);
            ctx.strokeRect(left, top, w, h);

            const line1 = `${priceDiff >= 0 ? '+' : ''}${formatPrice(priceDiff)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)`;
            const line2 = `${bars} bars • ${formatDuration(dp1.time - dp0.time)}`;
            ctx.font = '11px JetBrains Mono, monospace';
            const boxW =
              Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width) + 16;
            const tipX = Math.min(
              Math.max(left + w / 2 - boxW / 2, 6),
              Math.max(6, width - boxW - 6),
            );
            const tipY = top > 44 ? top - 42 : top + h + 6;
            ctx.fillStyle = 'rgba(12, 12, 14, 0.94)';
            ctx.fillRect(tipX, tipY, boxW, 36);
            ctx.strokeRect(tipX, tipY, boxW, 36);
            ctx.fillStyle = boxColor;
            ctx.fillText(line1, tipX + 8, tipY + 14);
            ctx.fillStyle = '#a3a3a3';
            ctx.fillText(line2, tipX + 8, tipY + 29);
            break;
          }
        }

        if (isSelected) {
          const handlePts =
            drawing.type === 'brush' || drawing.type === 'highlighter'
              ? [pts[0]!, pts[pts.length - 1]!]
              : pts;
          for (const hp of handlePts) {
            ctx.beginPath();
            ctx.arc(hp.x, hp.y, 5, 0, Math.PI * 2);
            ctx.fillStyle = drawing.style.locked ? '#f59e0b' : '#000000';
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.setLineDash([]);
            ctx.strokeStyle = '#ffffff';
            ctx.stroke();
          }
        }

        ctx.restore();
      }
    });
  }
}

class DrawingsPaneView implements IPrimitivePaneView {
  private items: RenderItem[] = [];
  private series: ISeriesApi<SeriesType, Time> | null = null;
  private tf: Timeframe = '1h';

  zOrder(): PrimitivePaneViewZOrder {
    return 'top';
  }

  setState(
    items: RenderItem[],
    series: ISeriesApi<SeriesType, Time> | null,
    tf: Timeframe,
  ): void {
    this.items = items;
    this.series = series;
    this.tf = tf;
  }

  renderer(): IPrimitivePaneRenderer | null {
    return new DrawingsRenderer(this.items, this.series, this.tf);
  }
}

export class DrawingsPrimitive implements ISeriesPrimitive<Time> {
  private chart: IChartApi | null = null;
  private series: ISeriesApi<SeriesType, Time> | null = null;
  private requestUpdateFn: (() => void) | null = null;
  private readonly view = new DrawingsPaneView();
  private readonly views = [this.view];

  private drawings: readonly Drawing[] = [];
  private draftDrawing: Drawing | null = null;
  private selectedDrawingId: string | null = null;
  private candles: readonly Candle[] = [];
  private tf: Timeframe = '1h';

  attached(param: SeriesAttachedParameter<Time>): void {
    this.chart = param.chart as IChartApi;
    this.series = param.series as ISeriesApi<SeriesType, Time>;
    this.requestUpdateFn = param.requestUpdate;
    this.updateAllViews();
  }

  detached(): void {
    this.chart = null;
    this.series = null;
    this.requestUpdateFn = null;
  }

  setData(params: {
    drawings: readonly Drawing[];
    draftDrawing: Drawing | null;
    selectedDrawingId: string | null;
    candles: readonly Candle[];
    tf: Timeframe;
  }): void {
    this.drawings = params.drawings;
    this.draftDrawing = params.draftDrawing;
    this.selectedDrawingId = params.selectedDrawingId;
    this.candles = params.candles;
    this.tf = params.tf;
    this.requestUpdateFn?.();
  }

  updateAllViews(): void {
    if (!this.chart || !this.series) {
      this.view.setState([], null, this.tf);
      return;
    }

    const all = this.draftDrawing
      ? [...this.drawings, this.draftDrawing]
      : this.drawings;

    const items: RenderItem[] = all.map((drawing) => {
      const pts = drawing.points
        .map((pt) =>
          pointToScreen(pt, this.chart!, this.series!, this.candles, this.tf),
        )
        .filter((p): p is ScreenPoint => p !== null);

      return {
        drawing,
        pts,
        isSelected: drawing.id === this.selectedDrawingId,
      };
    });

    this.view.setState(items, this.series, this.tf);
  }

  paneViews(): readonly IPrimitivePaneView[] {
    return this.views;
  }
}
