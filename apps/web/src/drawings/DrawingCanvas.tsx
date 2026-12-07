import React, { useEffect, useRef, useState } from 'react';
import type { IChartApi, ISeriesApi, SeriesType, Time } from 'lightweight-charts';
import {
  TIMEFRAME_SECONDS,
  type Candle,
  type Drawing,
  type DrawingPoint,
  type Timeframe,
} from '@view-trade/shared';
import { useTerminalStore } from '../store/useTerminalStore.js';
import {
  hitTestDrawing,
  logicalToTime,
  pointToScreen,
  screenToPoint,
  timeToLogical,
  type EdgeResizeMode,
  type ScreenPoint,
} from './geometry.js';

const ANGLE_SNAP_TOOLS = new Set([
  'trendline',
  'ray',
  'extended_line',
  'arrow',
  'measure',
  'parallel_channel',
]);

function snapAngleTo45(
  anchor: DrawingPoint,
  cursor: ScreenPoint,
  rawPoint: DrawingPoint,
  chart: IChartApi,
  series: ISeriesApi<SeriesType, Time>,
  candles: readonly Candle[],
  tf: Timeframe,
): DrawingPoint {
  const s0 = pointToScreen(anchor, chart, series, candles, tf);
  if (!s0) return rawPoint;
  const dx = cursor.x - s0.x;
  const dy = cursor.y - s0.y;
  if (Math.hypot(dx, dy) < 1) return rawPoint;

  const sector = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  const mod = ((sector % 4) + 4) % 4;

  if (mod === 0) {
    // Pure horizontal (0° / 180°)
    const pt = screenToPoint(cursor.x, s0.y, chart, series, candles, tf, false);
    return pt ? { time: pt.time, price: anchor.price } : { time: rawPoint.time, price: anchor.price };
  }
  if (mod === 2) {
    // Pure vertical (90° / -90°)
    const pt = screenToPoint(s0.x, cursor.y, chart, series, candles, tf, false);
    return pt ? { time: anchor.time, price: pt.price } : { time: anchor.time, price: rawPoint.price };
  }

  // Exact ±45° / ±135° diagonal in screen pixels
  const angle = sector * (Math.PI / 4);
  const proj = Math.max(Math.abs(dx), Math.abs(dy));
  const sx = s0.x + Math.sign(Math.cos(angle)) * proj;
  const sy = s0.y + Math.sign(Math.sin(angle)) * proj;
  return screenToPoint(sx, sy, chart, series, candles, tf, false) ?? rawPoint;
}

interface DrawingCanvasProps {
  chart: IChartApi | null;
  series: ISeriesApi<SeriesType, Time> | null;
  paneElement: HTMLElement | null;
  candles: readonly Candle[];
  tf: Timeframe;
  symbol: string;
  onDraftChange: (draft: Drawing | null) => void;
}

type DragState =
  | { kind: 'none' }
  | {
      kind: 'placing';
      draft: Drawing;
      step: number; // 1 = placing point 2, 2 = placing point 3 (for channel/triangle)
      downScreen: ScreenPoint;
      hasMovedFar: boolean;
      isAltMeasure: boolean;
    }
  | {
      kind: 'freehand';
      draft: Drawing;
    }
  | {
      kind: 'moving-handle';
      drawingId: string;
      handleIndex: number;
      snapshot: Drawing[];
    }
  | {
      kind: 'resizing-edge';
      drawingId: string;
      edgeMode: EdgeResizeMode;
      snapshot: Drawing[];
    }
  | {
      kind: 'moving-shape';
      drawingId: string;
      startCursorPoint: DrawingPoint;
      startCursorLogical: number | null;
      originalPoints: DrawingPoint[];
      originalLogicals: Array<number | null>;
      snapshot: Drawing[];
    };

export const DrawingCanvas: React.FC<DrawingCanvasProps> = ({
  chart,
  series,
  paneElement,
  candles,
  tf,
  symbol,
  onDraftChange,
}) => {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState>({ kind: 'none' });
  const [altPressed, setAltPressed] = useState(false);
  const [hoverCursor, setHoverCursorState] = useState<string>('default');
  const hoverCursorRef = useRef<string>('default');
  const [isActiveDrag, setIsActiveDrag] = useState(false);

  const setHoverCursor = (next: string) => {
    if (hoverCursorRef.current === next) return;
    hoverCursorRef.current = next;
    setHoverCursorState(next);
  };

  const drawings = useTerminalStore((s) => s.drawings);
  const activeTool = useTerminalStore((s) => s.activeTool);
  const selectedDrawingId = useTerminalStore((s) => s.selectedDrawingId);
  const magnetMode = useTerminalStore((s) => s.settings.magnetMode);
  const replaySelectingStart = useTerminalStore((s) => s.replaySelectingStart);

  const setActiveTool = useTerminalStore((s) => s.setActiveTool);
  const setSelectedDrawingId = useTerminalStore((s) => s.setSelectedDrawingId);
  const setEditingDrawingId = useTerminalStore((s) => s.setEditingDrawingId);
  const getToolDefaultStyle = useTerminalStore((s) => s.getToolDefaultStyle);
  const addDrawing = useTerminalStore((s) => s.addDrawing);
  const updateDrawing = useTerminalStore((s) => s.updateDrawing);
  const commitDrawings = useTerminalStore((s) => s.commitDrawings);
  const setReplayStartByTime = useTerminalStore((s) => s.setReplayStartByTime);

  // Sync overlay size strictly to Pane 0 (excluding right price scale)
  useEffect(() => {
    const el = overlayRef.current;
    if (!el || !paneElement || !chart) return;

    const syncSize = () => {
      const rect = paneElement.getBoundingClientRect();
      const priceScaleWidth = chart.priceScale('right').width();
      el.style.width = `${Math.max(0, Math.floor(rect.width - priceScaleWidth))}px`;
      el.style.height = `${Math.max(0, Math.floor(rect.height))}px`;
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(paneElement);
    return () => ro.disconnect();
  }, [chart, paneElement]);

  // Reset hover/drag/draft cleanly when drawings are deleted or tool changes
  useEffect(() => {
    if (dragRef.current.kind === 'none') {
      setHoverCursor('default');
      setIsActiveDrag(false);
    }
    if (selectedDrawingId && !drawings.some((d) => d.id === selectedDrawingId)) {
      dragRef.current = { kind: 'none' };
      onDraftChange(null);
      setHoverCursor('default');
      setIsActiveDrag(false);
    }
  }, [drawings, selectedDrawingId, activeTool, onDraftChange]);

  // Cancel active click-click placement on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setAltPressed(true);
      if (e.key === 'Escape' && dragRef.current.kind !== 'none') {
        dragRef.current = { kind: 'none' };
        onDraftChange(null);
        setIsActiveDrag(false);
        setHoverCursor('default');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setAltPressed(false);
    };
    const onBlur = () => setAltPressed(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [onDraftChange]);

  const evaluateHoverCursor = (
    clientX: number,
    clientY: number,
    listOverride?: readonly Drawing[],
    forceSelectMode = false,
  ) => {
    const toolMode = forceSelectMode ? 'select' : activeTool;
    if (!paneElement || !chart || !series || toolMode !== 'select' || replaySelectingStart || altPressed) {
      if (hoverCursor !== 'default') setHoverCursor('default');
      return;
    }
    const list = listOverride ?? drawings;
    if (list.length === 0) {
      if (hoverCursor !== 'default') setHoverCursor('default');
      return;
    }
    const rect = paneElement.getBoundingClientRect();
    const priceScaleWidth = chart.priceScale('right').width();
    const w = Math.max(0, rect.width - priceScaleWidth);
    const h = rect.height;
    const cursor = { x: clientX - rect.left, y: clientY - rect.top };
    if (cursor.x < 0 || cursor.y < 0 || cursor.x > w || cursor.y > h) {
      if (hoverCursor !== 'default') setHoverCursor('default');
      return;
    }

    let found = 'default';
    for (let i = list.length - 1; i >= 0; i--) {
      const res = hitTestDrawing(list[i]!, cursor, chart, series, candles, tf, w, h);
      if (res.hit) {
        found = res.cursor;
        break;
      }
    }
    if (found !== hoverCursor) setHoverCursor(found);
  };

  // Keep hover cursor strictly inside specific drawing bounds even when overlay pointerEvents transitions
  useEffect(() => {
    if (!paneElement || !chart || !series) return;
    const onPaneMove = (e: MouseEvent) => {
      if (dragRef.current.kind !== 'none') return;
      evaluateHoverCursor(e.clientX, e.clientY);
    };
    const onPaneLeave = (e: MouseEvent) => {
      const rel = e.relatedTarget as Node | null;
      if (rel && overlayRef.current && (rel === overlayRef.current || overlayRef.current.contains(rel))) {
        return;
      }
      if (dragRef.current.kind === 'none') {
        setHoverCursor('default');
      }
    };
    paneElement.addEventListener('mousemove', onPaneMove);
    paneElement.addEventListener('mouseleave', onPaneLeave);
    return () => {
      paneElement.removeEventListener('mousemove', onPaneMove);
      paneElement.removeEventListener('mouseleave', onPaneLeave);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTool, altPressed, candles, chart, drawings, paneElement, replaySelectingStart, series, tf]);

  const getRelativeCoords = (e: React.MouseEvent<HTMLDivElement>): ScreenPoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const finishPlacement = (draft: Drawing, isAltMeasure: boolean) => {
    dragRef.current = { kind: 'none' };
    onDraftChange(null);
    setIsActiveDrag(false);

    if (draft.type === 'callout') {
      const txt = window.prompt('Callout text:', draft.style.text || 'Key Signal');
      if (txt && txt.trim()) {
        addDrawing({
          ...draft,
          style: { ...draft.style, text: txt.trim() },
        });
      }
      return;
    }

    if (isAltMeasure) {
      const p0 = draft.points[0]!;
      const p1 = draft.points[1]!;
      if (p0.time !== p1.time || p0.price !== p1.price) {
        addDrawing(draft);
      }
      return;
    }

    addDrawing(draft);
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!chart || !series || !overlayRef.current) return;
    if (dragRef.current.kind !== 'none') return;
    const cursor = getRelativeCoords(e);
    const w = overlayRef.current.clientWidth;
    const h = overlayRef.current.clientHeight;
    for (let i = drawings.length - 1; i >= 0; i--) {
      const d = drawings[i]!;
      if (hitTestDrawing(d, cursor, chart, series, candles, tf, w, h).hit) {
        setSelectedDrawingId(d.id);
        setEditingDrawingId(d.id);
        return;
      }
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!chart || !series || !overlayRef.current) return;
    if (e.button !== 0) return;

    const cursor = getRelativeCoords(e);
    const point = screenToPoint(cursor.x, cursor.y, chart, series, candles, tf, magnetMode);
    if (!point) return;

    if (replaySelectingStart) {
      setReplayStartByTime(point.time);
      return;
    }

    // If currently in click-click placement mode, second (or third) click advances/finishes!
    if (dragRef.current.kind === 'placing') {
      const cur = dragRef.current;
      const isThreePoint =
        cur.draft.type === 'parallel_channel' || cur.draft.type === 'triangle';

      const snapped =
        e.shiftKey && cur.step === 1 && ANGLE_SNAP_TOOLS.has(cur.draft.type)
          ? snapAngleTo45(cur.draft.points[0]!, cursor, point, chart, series, candles, tf)
          : point;

      if (isThreePoint && cur.step === 1) {
        const updated: Drawing = {
          ...cur.draft,
          points: [cur.draft.points[0]!, snapped, snapped],
        };
        cur.draft = updated;
        cur.step = 2;
        onDraftChange(updated);
        return;
      }

      const finalPoints =
        isThreePoint && cur.step === 2
          ? [cur.draft.points[0]!, cur.draft.points[1]!, point]
          : [cur.draft.points[0]!, snapped];
      const completed = { ...cur.draft, points: finalPoints };
      finishPlacement(completed, cur.isAltMeasure);
      evaluateHoverCursor(e.clientX, e.clientY, [...drawings, completed], true);
      return;
    }

    if (e.altKey) {
      const draft: Drawing = {
        id: `measure-${Date.now()}`,
        symbol,
        type: 'measure',
        points: [point, point],
        style: getToolDefaultStyle('measure'),
      };
      dragRef.current = {
        kind: 'placing',
        draft,
        step: 1,
        downScreen: cursor,
        hasMovedFar: false,
        isAltMeasure: true,
      };
      setIsActiveDrag(true);
      onDraftChange(draft);
      return;
    }

    if (activeTool !== 'select') {
      const style = getToolDefaultStyle(activeTool);

      if (
        activeTool === 'hline' ||
        activeTool === 'hray' ||
        activeTool === 'vline' ||
        activeTool === 'cross_line' ||
        activeTool === 'price_label'
      ) {
        const created: Drawing = {
          id: crypto.randomUUID(),
          symbol,
          type: activeTool,
          points: [point],
          style,
          createdAt: Date.now(),
        };
        addDrawing(created);
        evaluateHoverCursor(e.clientX, e.clientY, [...drawings, created], true);
        return;
      }

      if (activeTool === 'text') {
        const text = window.prompt('Enter text note:', style.text || 'Key Level');
        if (text && text.trim()) {
          const created: Drawing = {
            id: crypto.randomUUID(),
            symbol,
            type: 'text',
            points: [point],
            style: { ...style, text: text.trim() },
            createdAt: Date.now(),
          };
          addDrawing(created);
          evaluateHoverCursor(e.clientX, e.clientY, [...drawings, created], true);
        } else {
          setActiveTool('select');
          setHoverCursor('default');
        }
        return;
      }

      if (activeTool === 'long_position' || activeTool === 'short_position') {
        const isLong = activeTool === 'long_position';
        const priceOffset = Math.max(point.price * 0.008, 0.0001);
        const tfSec = TIMEFRAME_SECONDS[tf];
        const endTime = point.time + tfSec * 12;
        const tpPrice = isLong ? point.price + priceOffset * 2 : point.price - priceOffset * 2;
        const slPrice = isLong ? point.price - priceOffset : point.price + priceOffset;

        const created: Drawing = {
          id: crypto.randomUUID(),
          symbol,
          type: activeTool,
          points: [
            point,
            { time: endTime, price: tpPrice },
            { time: endTime, price: slPrice },
          ],
          style,
          createdAt: Date.now(),
        };
        addDrawing(created);
        evaluateHoverCursor(e.clientX, e.clientY, [...drawings, created], true);
        return;
      }

      if (activeTool === 'brush' || activeTool === 'highlighter') {
        const draft: Drawing = {
          id: crypto.randomUUID(),
          symbol,
          type: activeTool,
          points: [point],
          style,
          createdAt: Date.now(),
        };
        dragRef.current = { kind: 'freehand', draft };
        setIsActiveDrag(true);
        onDraftChange(draft);
        return;
      }

      const initPoints =
        activeTool === 'parallel_channel' || activeTool === 'triangle'
          ? [point, point, point]
          : [point, point];

      const draft: Drawing = {
        id: crypto.randomUUID(),
        symbol,
        type: activeTool,
        points: initPoints,
        style,
        createdAt: Date.now(),
      };
      dragRef.current = {
        kind: 'placing',
        draft,
        step: 1,
        downScreen: cursor,
        hasMovedFar: false,
        isAltMeasure: false,
      };
      setIsActiveDrag(true);
      onDraftChange(draft);
      return;
    }

    const w = overlayRef.current.clientWidth;
    const h = overlayRef.current.clientHeight;
    for (let i = drawings.length - 1; i >= 0; i--) {
      const d = drawings[i]!;
      const hit = hitTestDrawing(d, cursor, chart, series, candles, tf, w, h);
      if (hit.hit) {
        setSelectedDrawingId(d.id);
        if (d.style.locked) return;
        setIsActiveDrag(true);
        if (hit.handleIndex !== null) {
          dragRef.current = {
            kind: 'moving-handle',
            drawingId: d.id,
            handleIndex: hit.handleIndex,
            snapshot: drawings,
          };
        } else if (hit.edgeMode) {
          dragRef.current = {
            kind: 'resizing-edge',
            drawingId: d.id,
            edgeMode: hit.edgeMode,
            snapshot: drawings,
          };
        } else {
          const rawStartLog = chart.timeScale().coordinateToLogical(cursor.x);
          dragRef.current = {
            kind: 'moving-shape',
            drawingId: d.id,
            startCursorPoint: point,
            startCursorLogical: rawStartLog !== null ? Number(rawStartLog) : timeToLogical(point.time, candles, tf),
            originalPoints: d.points.map((p) => ({ ...p })),
            originalLogicals: d.points.map((p) => timeToLogical(p.time, candles, tf)),
            snapshot: drawings,
          };
        }
        return;
      }
    }

    setSelectedDrawingId(null);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!chart || !series || !overlayRef.current) return;
    const cursor = getRelativeCoords(e);
    const point = screenToPoint(cursor.x, cursor.y, chart, series, candles, tf, magnetMode);
    if (!point) {
      if (dragRef.current.kind === 'none' && hoverCursor !== 'default') setHoverCursor('default');
      return;
    }

    const drag = dragRef.current;

    if (drag.kind === 'none') {
      evaluateHoverCursor(e.clientX, e.clientY);
      return;
    }

    if (drag.kind === 'freehand') {
      const updated: Drawing = {
        ...drag.draft,
        points: [...drag.draft.points, point],
      };
      drag.draft = updated;
      onDraftChange(updated);
      return;
    }

    if (drag.kind === 'placing') {
      if (Math.hypot(cursor.x - drag.downScreen.x, cursor.y - drag.downScreen.y) > 16) {
        drag.hasMovedFar = true;
      }
      const p0 = drag.draft.points[0]!;
      const placedPoint =
        e.shiftKey && drag.step === 1 && ANGLE_SNAP_TOOLS.has(drag.draft.type)
          ? snapAngleTo45(p0, cursor, point, chart, series, candles, tf)
          : point;

      let nextPoints: DrawingPoint[];
      if (drag.draft.type === 'parallel_channel' || drag.draft.type === 'triangle') {
        if (drag.step === 1) {
          if (drag.draft.type === 'parallel_channel') {
            const offset = Math.max(Math.abs(placedPoint.price - p0.price) * 0.35, p0.price * 0.003);
            nextPoints = [p0, placedPoint, { time: p0.time, price: p0.price + offset }];
          } else {
            const apexTime = Math.round((p0.time + point.time) / 2);
            const apexPrice = Math.max(p0.price, point.price) + p0.price * 0.003;
            nextPoints = [p0, point, { time: apexTime, price: apexPrice }];
          }
        } else {
          nextPoints = [p0, drag.draft.points[1]!, point];
        }
      } else {
        nextPoints = [p0, placedPoint];
      }
      const updated: Drawing = { ...drag.draft, points: nextPoints };
      drag.draft = updated;
      onDraftChange(updated);
      return;
    }

    if (drag.kind === 'resizing-edge') {
      const target = drawings.find((d) => d.id === drag.drawingId);
      if (!target || target.style.locked) return;
      let nextPts = target.points.map((p) => ({ ...p }));

      if (target.type === 'long_position' || target.type === 'short_position') {
        const entry = nextPts[0]!;
        const isLong = target.type === 'long_position';
        if (drag.edgeMode === 'ns-tp') {
          nextPts[1] = {
            ...nextPts[1]!,
            price: isLong ? Math.max(point.price, entry.price) : Math.min(point.price, entry.price),
          };
        } else if (drag.edgeMode === 'ns-sl') {
          nextPts[2] = {
            ...nextPts[2]!,
            price: isLong ? Math.min(point.price, entry.price) : Math.max(point.price, entry.price),
          };
        } else if (drag.edgeMode === 'ew-right') {
          const rightTime = Math.max(point.time, entry.time + TIMEFRAME_SECONDS[tf] * 2);
          nextPts[1] = { ...nextPts[1]!, time: rightTime };
          nextPts[2] = { ...nextPts[2]!, time: rightTime };
        } else if (drag.edgeMode === 'ew-left') {
          const rightTime = Math.max(nextPts[1]!.time, nextPts[2]!.time);
          nextPts[0] = { ...entry, time: Math.min(point.time, rightTime - TIMEFRAME_SECONDS[tf] * 2) };
        }
      } else if (nextPts.length >= 2) {
        const p0 = nextPts[0]!;
        const p1 = nextPts[1]!;
        if (drag.edgeMode === 'ns-top') {
          if (p0.price >= p1.price) nextPts[0] = { ...p0, price: point.price };
          else nextPts[1] = { ...p1, price: point.price };
        } else if (drag.edgeMode === 'ns-bottom') {
          if (p0.price <= p1.price) nextPts[0] = { ...p0, price: point.price };
          else nextPts[1] = { ...p1, price: point.price };
        } else if (drag.edgeMode === 'ew-left') {
          if (p0.time <= p1.time) nextPts[0] = { ...p0, time: point.time };
          else nextPts[1] = { ...p1, time: point.time };
        } else if (drag.edgeMode === 'ew-right') {
          if (p0.time >= p1.time) nextPts[0] = { ...p0, time: point.time };
          else nextPts[1] = { ...p1, time: point.time };
        }
      }
      updateDrawing({ ...target, points: nextPts }, false);
      return;
    }

    if (drag.kind === 'moving-handle') {
      const target = drawings.find((d) => d.id === drag.drawingId);
      if (!target || target.style.locked) return;

      let effectivePoint = point;
      if (
        e.shiftKey &&
        ANGLE_SNAP_TOOLS.has(target.type) &&
        target.points.length >= 2 &&
        (drag.handleIndex === 0 || drag.handleIndex === 1)
      ) {
        const anchorPt = target.points[drag.handleIndex === 0 ? 1 : 0]!;
        effectivePoint = snapAngleTo45(anchorPt, cursor, point, chart, series, candles, tf);
      }

      let nextPts = target.points.map((p, idx) =>
        idx === drag.handleIndex ? effectivePoint : p,
      );

      if (target.type === 'long_position' || target.type === 'short_position') {
        const entry = nextPts[0]!;
        const isLong = target.type === 'long_position';
        if (drag.handleIndex === 1) {
          const clampedPrice = isLong
            ? Math.max(point.price, entry.price)
            : Math.min(point.price, entry.price);
          const rightTime = Math.max(point.time, entry.time + TIMEFRAME_SECONDS[tf] * 2);
          nextPts = [
            entry,
            { time: rightTime, price: clampedPrice },
            { ...nextPts[2]!, time: rightTime },
          ];
        } else if (drag.handleIndex === 2) {
          const clampedPrice = isLong
            ? Math.min(point.price, entry.price)
            : Math.max(point.price, entry.price);
          const rightTime = Math.max(point.time, entry.time + TIMEFRAME_SECONDS[tf] * 2);
          nextPts = [
            entry,
            { ...nextPts[1]!, time: rightTime },
            { time: rightTime, price: clampedPrice },
          ];
        } else if (drag.handleIndex === 0) {
          const dt = point.time - target.points[0]!.time;
          const dp = point.price - target.points[0]!.price;
          nextPts = [
            point,
            { time: target.points[1]!.time + dt, price: target.points[1]!.price + dp },
            { time: target.points[2]!.time + dt, price: target.points[2]!.price + dp },
          ];
        }
      }

      updateDrawing({ ...target, points: nextPts }, false);
      return;
    }

    if (drag.kind === 'moving-shape') {
      const target = drawings.find((d) => d.id === drag.drawingId);
      if (!target || target.style.locked) return;
      const dp = point.price - drag.startCursorPoint.price;
      const rawCurLog = chart.timeScale().coordinateToLogical(cursor.x);
      const curLog = rawCurLog !== null ? Number(rawCurLog) : timeToLogical(point.time, candles, tf);
      const useLogical = drag.startCursorLogical !== null && curLog !== null;
      const dLogical = useLogical ? curLog! - drag.startCursorLogical! : 0;
      const dt = point.time - drag.startCursorPoint.time;
      const tfSec = TIMEFRAME_SECONDS[tf];

      const nextPts = drag.originalPoints.map((p, idx) => {
        const origLog = drag.originalLogicals[idx] ?? null;
        if (useLogical && origLog !== null) {
          const shiftedTime =
            logicalToTime(origLog + dLogical, candles, tf) ??
            Math.round(p.time + dLogical * tfSec);
          return { time: shiftedTime, price: p.price + dp };
        }
        return { time: p.time + dt, price: p.price + dp };
      });
      updateDrawing({ ...target, points: nextPts }, false);
      return;
    }
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    const drag = dragRef.current;

    if (drag.kind === 'freehand') {
      dragRef.current = { kind: 'none' };
      onDraftChange(null);
      setIsActiveDrag(false);
      addDrawing(drag.draft);
      evaluateHoverCursor(e.clientX, e.clientY, [...drawings, drag.draft], true);
      return;
    }

    if (drag.kind === 'placing') {
      const isThreePoint =
        drag.draft.type === 'parallel_channel' || drag.draft.type === 'triangle';
      // If user clicked-and-dragged far on a 2-point tool, finish on release; otherwise stay in click-click mode!
      if (!isThreePoint && drag.hasMovedFar) {
        finishPlacement(drag.draft, drag.isAltMeasure);
        evaluateHoverCursor(e.clientX, e.clientY, [...drawings, drag.draft], true);
      }
      return;
    }

    if (
      drag.kind === 'moving-handle' ||
      drag.kind === 'resizing-edge' ||
      drag.kind === 'moving-shape'
    ) {
      dragRef.current = { kind: 'none' };
      setIsActiveDrag(false);
      const current = useTerminalStore.getState().drawings;
      useTerminalStore.setState((s) => ({
        drawingUndoStack: [...s.drawingUndoStack.slice(-29), drag.snapshot],
        drawingRedoStack: [],
      }));
      commitDrawings(current, false);
      evaluateHoverCursor(e.clientX, e.clientY, current, true);
    }
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    const rel = e.relatedTarget as Node | null;
    if (rel && paneElement && (rel === paneElement || paneElement.contains(rel))) {
      return;
    }
    if (dragRef.current.kind === 'none') {
      setHoverCursor('default');
    }
  };

  const interactive =
    replaySelectingStart ||
    activeTool !== 'select' ||
    altPressed ||
    hoverCursor !== 'default' ||
    isActiveDrag;

  return (
    <div
      ref={overlayRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
      onDoubleClick={handleDoubleClick}
      style={{
        pointerEvents: interactive ? 'auto' : 'none',
        cursor:
          replaySelectingStart || activeTool !== 'select' || altPressed
            ? 'crosshair'
            : hoverCursor,
      }}
      className="absolute top-0 left-0 z-10"
    />
  );
};
