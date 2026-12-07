import type { IChartApi, ISeriesApi, SeriesType, Time } from 'lightweight-charts';
import {
  TIMEFRAME_SECONDS,
  type Candle,
  type Drawing,
  type DrawingPoint,
  type Timeframe,
} from '@view-trade/shared';

export interface ScreenPoint {
  x: number;
  y: number;
}

export const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1] as const;
export const ALL_FIB_PRESETS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 0.886, 1, 1.272, 1.618] as const;

export const FULL_COLOR_PALETTE = [
  '#ffffff', '#d1d5db', '#9ca3af', '#6b7280', '#374151', '#111827',
  '#ef5350', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e',
  '#26a69a', '#06b6d4', '#0ea5e9', '#2962ff', '#6366f1', '#8b5cf6',
  '#a855f7', '#d946ef', '#ec4899', '#f43f5e', '#fb7185', '#38bdf8',
] as const;

export function timeToLogical(
  time: number,
  candles: readonly Candle[],
  tf: Timeframe,
): number | null {
  if (candles.length === 0) return null;
  const tfSec = TIMEFRAME_SECONDS[tf];
  const first = candles[0]!;
  const last = candles[candles.length - 1]!;

  if (time <= first.time) {
    return (time - first.time) / tfSec;
  }
  if (time >= last.time) {
    return candles.length - 1 + (time - last.time) / tfSec;
  }

  let lo = 0;
  let hi = candles.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const midTime = candles[mid]!.time;
    if (midTime === time) return mid;
    if (midTime < time) lo = mid + 1;
    else hi = mid - 1;
  }

  const leftIdx = Math.max(0, hi);
  const rightIdx = Math.min(candles.length - 1, lo);
  const t0 = candles[leftIdx]!.time;
  const t1 = candles[rightIdx]!.time;
  if (t1 === t0) return leftIdx;
  return leftIdx + (time - t0) / (t1 - t0);
}

export function logicalToTime(
  logical: number,
  candles: readonly Candle[],
  tf: Timeframe,
): number | null {
  if (candles.length === 0) return null;
  const tfSec = TIMEFRAME_SECONDS[tf];
  const first = candles[0]!;
  const last = candles[candles.length - 1]!;

  if (logical <= 0) {
    return Math.round(first.time + logical * tfSec);
  }
  if (logical >= candles.length - 1) {
    return Math.round(last.time + (logical - (candles.length - 1)) * tfSec);
  }

  const baseIdx = Math.floor(logical);
  const frac = logical - baseIdx;
  const c0 = candles[baseIdx]!;
  const c1 = candles[Math.min(baseIdx + 1, candles.length - 1)]!;
  return Math.round(c0.time + frac * (c1.time - c0.time));
}

export function pointToScreen(
  pt: DrawingPoint,
  chart: IChartApi,
  series: ISeriesApi<SeriesType, Time>,
  candles: readonly Candle[],
  tf: Timeframe,
): ScreenPoint | null {
  const logical = timeToLogical(pt.time, candles, tf);
  if (logical === null) return null;
  const x = chart.timeScale().logicalToCoordinate(logical as never);
  const y = series.priceToCoordinate(pt.price);
  if (x === null || y === null) return null;
  return { x, y };
}

export function screenToPoint(
  x: number,
  y: number,
  chart: IChartApi,
  series: ISeriesApi<SeriesType, Time>,
  candles: readonly Candle[],
  tf: Timeframe,
  magnetMode = false,
): DrawingPoint | null {
  const logical = chart.timeScale().coordinateToLogical(x);
  const rawPrice = series.coordinateToPrice(y);
  if (logical === null || rawPrice === null) return null;

  if (magnetMode && candles.length > 0) {
    const idx = Math.round(Number(logical));
    if (idx >= 0 && idx < candles.length) {
      const c = candles[idx]!;
      const ohlc = [c.open, c.high, c.low, c.close];
      let bestPrice: number = rawPrice;
      let bestDist = Infinity;
      for (const p of ohlc) {
        const py = series.priceToCoordinate(p);
        if (py !== null) {
          const d = Math.abs(py - y);
          if (d < bestDist && d < 28) {
            bestDist = d;
            bestPrice = p;
          }
        }
      }
      return { time: c.time, price: bestPrice };
    }
  }

  const time = logicalToTime(Number(logical), candles, tf);
  if (time === null) return null;
  return { time, price: rawPrice };
}

export function distanceToSegment(
  p: ScreenPoint,
  a: ScreenPoint,
  b: ScreenPoint,
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function extendSegment(
  a: ScreenPoint,
  b: ScreenPoint,
  extendLeft: boolean,
  extendRight: boolean,
): { start: ScreenPoint; end: ScreenPoint } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return { start: a, end: b };
  const ux = dx / len;
  const uy = dy / len;
  return {
    start: extendLeft ? { x: a.x - ux * 4000, y: a.y - uy * 4000 } : a,
    end: extendRight ? { x: b.x + ux * 4000, y: b.y + uy * 4000 } : b,
  };
}

export type EdgeResizeMode =
  | 'ns-tp'
  | 'ns-sl'
  | 'ns-top'
  | 'ns-bottom'
  | 'ew-left'
  | 'ew-right';

export interface HitTestResult {
  hit: boolean;
  handleIndex: number | null;
  edgeMode?: EdgeResizeMode;
  cursor: string;
}

function pointInTriangle(p: ScreenPoint, a: ScreenPoint, b: ScreenPoint, c: ScreenPoint): boolean {
  const area = 0.5 * (-b.y * c.x + a.y * (-b.x + c.x) + a.x * (b.y - c.y) + b.x * c.y);
  if (Math.abs(area) < 0.5) return false;
  const sign = area < 0 ? -1 : 1;
  const s = (a.y * c.x - a.x * c.y + (c.y - a.y) * p.x + (a.x - c.x) * p.y) * sign;
  const t = (a.x * b.y - a.y * b.x + (a.y - b.y) * p.x + (b.x - a.x) * p.y) * sign;
  return s >= 0 && t >= 0 && s + t <= 2 * area * sign;
}

export function hitTestDrawing(
  drawing: Drawing,
  cursor: ScreenPoint,
  chart: IChartApi,
  series: ISeriesApi<SeriesType, Time>,
  candles: readonly Candle[],
  tf: Timeframe,
  canvasWidth: number,
  canvasHeight: number,
): HitTestResult {
  const pts = drawing.points
    .map((pt) => pointToScreen(pt, chart, series, candles, tf))
    .filter((p): p is ScreenPoint => p !== null);

  if (pts.length === 0) return { hit: false, handleIndex: null, cursor: 'default' };

  const isFreehand = drawing.type === 'brush' || drawing.type === 'highlighter';
  const handleCandidates = isFreehand ? [pts[0]!, pts[pts.length - 1]!] : pts;

  for (let i = 0; i < handleCandidates.length; i++) {
    const hp = handleCandidates[i]!;
    if (Math.hypot(cursor.x - hp.x, cursor.y - hp.y) <= 9) {
      let handleCursor = 'grab';
      if (drawing.type === 'long_position' || drawing.type === 'short_position') {
        const isLong = drawing.type === 'long_position';
        if (i === 0) handleCursor = 'move';
        else if (i === 1) handleCursor = isLong ? 'nesw-resize' : 'nwse-resize';
        else handleCursor = isLong ? 'nwse-resize' : 'nesw-resize';
      } else if (
        (drawing.type === 'rectangle' ||
          drawing.type === 'ellipse' ||
          drawing.type === 'fibonacci') &&
        pts.length >= 2
      ) {
        const other = pts[i === 0 ? 1 : 0]!;
        handleCursor =
          (hp.x - other.x) * (hp.y - other.y) >= 0 ? 'nwse-resize' : 'nesw-resize';
      }
      return {
        hit: true,
        handleIndex: isFreehand ? null : i,
        cursor: handleCursor,
      };
    }
  }

  const threshold = 7;
  const p0 = pts[0]!;
  const p1 = pts[1] ?? p0;
  const p2 = pts[2] ?? p1;

  switch (drawing.type) {
    case 'hline':
      return {
        hit: Math.abs(cursor.y - p0.y) <= threshold && cursor.x >= 0 && cursor.x <= canvasWidth,
        handleIndex: null,
        cursor: 'ns-resize',
      };
    case 'hray':
      return {
        hit: Math.abs(cursor.y - p0.y) <= threshold && cursor.x >= p0.x - threshold,
        handleIndex: null,
        cursor: 'ns-resize',
      };
    case 'vline':
      return {
        hit: Math.abs(cursor.x - p0.x) <= threshold && cursor.y >= 0 && cursor.y <= canvasHeight,
        handleIndex: null,
        cursor: 'ew-resize',
      };
    case 'cross_line':
      return {
        hit: Math.abs(cursor.y - p0.y) <= threshold || Math.abs(cursor.x - p0.x) <= threshold,
        handleIndex: null,
        cursor: 'move',
      };
    case 'trendline':
    case 'arrow':
    case 'measure': {
      const seg = extendSegment(
        p0,
        p1,
        Boolean(drawing.style.extendLeft),
        Boolean(drawing.style.extendRight),
      );
      return {
        hit: distanceToSegment(cursor, seg.start, seg.end) <= threshold,
        handleIndex: null,
        cursor: 'move',
      };
    }
    case 'ray': {
      const seg = extendSegment(p0, p1, Boolean(drawing.style.extendLeft), true);
      return {
        hit: distanceToSegment(cursor, seg.start, seg.end) <= threshold,
        handleIndex: null,
        cursor: 'move',
      };
    }
    case 'extended_line': {
      const seg = extendSegment(p0, p1, true, true);
      return {
        hit: distanceToSegment(cursor, seg.start, seg.end) <= threshold,
        handleIndex: null,
        cursor: 'move',
      };
    }
    case 'parallel_channel': {
      const dy = p2.y - p0.y;
      const dx = p2.x - p0.x;
      const q0 = { x: p0.x + dx, y: p0.y + dy };
      const q1 = { x: p1.x + dx, y: p1.y + dy };
      const segA = extendSegment(p0, p1, Boolean(drawing.style.extendLeft), Boolean(drawing.style.extendRight));
      const segB = extendSegment(q0, q1, Boolean(drawing.style.extendLeft), Boolean(drawing.style.extendRight));
      const dA = distanceToSegment(cursor, segA.start, segA.end);
      const dB = distanceToSegment(cursor, segB.start, segB.end);
      const minX = Math.min(p0.x, p1.x, q0.x, q1.x);
      const maxX = Math.max(p0.x, p1.x, q0.x, q1.x);
      const minY = Math.min(p0.y, p1.y, q0.y, q1.y);
      const maxY = Math.max(p0.y, p1.y, q0.y, q1.y);
      const inBox = cursor.x >= minX && cursor.x <= maxX && cursor.y >= minY && cursor.y <= maxY;
      return {
        hit: dA <= threshold || dB <= threshold || inBox,
        handleIndex: null,
        cursor: 'move',
      };
    }
    case 'triangle': {
      const d01 = distanceToSegment(cursor, p0, p1);
      const d12 = distanceToSegment(cursor, p1, p2);
      const d20 = distanceToSegment(cursor, p2, p0);
      const inside = pointInTriangle(cursor, p0, p1, p2);
      return {
        hit: Math.min(d01, d12, d20) <= threshold || inside,
        handleIndex: null,
        cursor: 'move',
      };
    }
    case 'brush':
    case 'highlighter': {
      const th = drawing.type === 'highlighter' ? 12 : threshold;
      for (let i = 1; i < pts.length; i++) {
        if (distanceToSegment(cursor, pts[i - 1]!, pts[i]!) <= th) {
          return { hit: true, handleIndex: null, cursor: 'move' };
        }
      }
      return { hit: false, handleIndex: null, cursor: 'default' };
    }
    case 'long_position':
    case 'short_position': {
      const left = Math.min(p0.x, p1.x, p2.x);
      const right = drawing.style.extendRight
        ? canvasWidth
        : Math.max(p1.x, p2.x, left + 60);
      const minY = Math.min(p0.y, p1.y, p2.y);
      const maxY = Math.max(p0.y, p1.y, p2.y);
      const withinX = cursor.x >= left - threshold && cursor.x <= right + threshold;
      const withinY = cursor.y >= minY - threshold && cursor.y <= maxY + threshold;
      if (!withinX || !withinY) {
        return { hit: false, handleIndex: null, cursor: 'default' };
      }

      // Vertical ns-resize on TP outer edge and SL outer edge
      if (Math.abs(cursor.y - p1.y) <= threshold && cursor.x >= left && cursor.x <= right) {
        return { hit: true, handleIndex: null, edgeMode: 'ns-tp', cursor: 'ns-resize' };
      }
      if (Math.abs(cursor.y - p2.y) <= threshold && cursor.x >= left && cursor.x <= right) {
        return { hit: true, handleIndex: null, edgeMode: 'ns-sl', cursor: 'ns-resize' };
      }
      // Horizontal ew-resize on left / right edges
      if (Math.abs(cursor.x - left) <= threshold) {
        return { hit: true, handleIndex: null, edgeMode: 'ew-left', cursor: 'ew-resize' };
      }
      if (!drawing.style.extendRight && Math.abs(cursor.x - right) <= threshold) {
        return { hit: true, handleIndex: null, edgeMode: 'ew-right', cursor: 'ew-resize' };
      }

      return { hit: true, handleIndex: null, cursor: 'move' };
    }
    case 'rectangle':
    case 'ellipse':
    case 'fibonacci': {
      const minX = Math.min(p0.x, p1.x);
      const maxX = drawing.style.extendRight ? canvasWidth : Math.max(p0.x, p1.x);
      const minY = Math.min(p0.y, p1.y);
      const maxY = Math.max(p0.y, p1.y);
      const withinX = cursor.x >= minX - threshold && cursor.x <= maxX + threshold;
      const withinY = cursor.y >= minY - threshold && cursor.y <= maxY + threshold;
      if (!withinX || !withinY) {
        return { hit: false, handleIndex: null, cursor: 'default' };
      }

      if (Math.abs(cursor.y - minY) <= threshold) {
        return { hit: true, handleIndex: null, edgeMode: 'ns-top', cursor: 'ns-resize' };
      }
      if (Math.abs(cursor.y - maxY) <= threshold) {
        return { hit: true, handleIndex: null, edgeMode: 'ns-bottom', cursor: 'ns-resize' };
      }
      if (Math.abs(cursor.x - minX) <= threshold) {
        return { hit: true, handleIndex: null, edgeMode: 'ew-left', cursor: 'ew-resize' };
      }
      if (!drawing.style.extendRight && Math.abs(cursor.x - maxX) <= threshold) {
        return { hit: true, handleIndex: null, edgeMode: 'ew-right', cursor: 'ew-resize' };
      }

      return { hit: true, handleIndex: null, cursor: 'move' };
    }
    case 'text':
    case 'price_label': {
      const boxW = Math.max(70, (drawing.style.text?.length ?? 8) * 7.5 + 16);
      return {
        hit:
          cursor.x >= p0.x - 8 &&
          cursor.x <= p0.x + boxW &&
          cursor.y >= p0.y - 24 &&
          cursor.y <= p0.y + 10,
        handleIndex: null,
        cursor: 'move',
      };
    }
    case 'callout': {
      const boxW = Math.max(80, (drawing.style.text?.length ?? 8) * 7.5 + 16);
      const nearLine = distanceToSegment(cursor, p0, p1) <= threshold;
      const inBox =
        cursor.x >= p1.x - 8 &&
        cursor.x <= p1.x + boxW &&
        cursor.y >= p1.y - 24 &&
        cursor.y <= p1.y + 10;
      return { hit: nearLine || inBox, handleIndex: null, cursor: 'move' };
    }
  }
}
