import React, { useEffect, useRef, useState } from 'react';
import {
  Magnet,
  Palette,
  Redo2,
  Star,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { DrawingType } from '@view-trade/shared';
import { FULL_COLOR_PALETTE } from '../drawings/geometry.js';
import { ToolIcon } from '../drawings/ToolIcons.js';
import { useTerminalStore, type DrawingTool } from '../store/useTerminalStore.js';

export const DRAWING_TOOL_CATALOG: Array<{
  id: DrawingType;
  label: string;
  group: 'lines' | 'fib' | 'shapes' | 'text' | 'trade';
}> = [
  { id: 'trendline', label: 'Trend Line', group: 'lines' },
  { id: 'ray', label: 'Ray', group: 'lines' },
  { id: 'extended_line', label: 'Extended Line', group: 'lines' },
  { id: 'hline', label: 'Horizontal Line', group: 'lines' },
  { id: 'hray', label: 'Horizontal Ray', group: 'lines' },
  { id: 'vline', label: 'Vertical Line', group: 'lines' },
  { id: 'cross_line', label: 'Cross Line', group: 'lines' },
  { id: 'parallel_channel', label: 'Parallel Channel', group: 'lines' },
  { id: 'arrow', label: 'Arrow', group: 'lines' },
  { id: 'fibonacci', label: 'Fib Retracement', group: 'fib' },
  { id: 'rectangle', label: 'Rectangle', group: 'shapes' },
  { id: 'ellipse', label: 'Ellipse / Circle', group: 'shapes' },
  { id: 'triangle', label: 'Triangle', group: 'shapes' },
  { id: 'brush', label: 'Brush', group: 'shapes' },
  { id: 'highlighter', label: 'Highlighter', group: 'shapes' },
  { id: 'text', label: 'Text Note', group: 'text' },
  { id: 'callout', label: 'Callout', group: 'text' },
  { id: 'price_label', label: 'Price Label', group: 'text' },
  { id: 'long_position', label: 'Long Position (R:R)', group: 'trade' },
  { id: 'short_position', label: 'Short Position (R:R)', group: 'trade' },
  { id: 'measure', label: 'Measure (Alt+Drag)', group: 'trade' },
];

export const DrawingToolbar: React.FC = () => {
  const activeTool = useTerminalStore((s) => s.activeTool);
  const activeColor = useTerminalStore((s) => s.activeDrawingColor);
  const activeLineWidth = useTerminalStore((s) => s.activeDrawingLineWidth);
  const activeFillOpacity = useTerminalStore((s) => s.activeDrawingFillOpacity);
  const selectedDrawingId = useTerminalStore((s) => s.selectedDrawingId);
  const drawings = useTerminalStore((s) => s.drawings);
  const undoStack = useTerminalStore((s) => s.drawingUndoStack);
  const redoStack = useTerminalStore((s) => s.drawingRedoStack);
  const magnetMode = useTerminalStore((s) => s.settings.magnetMode);
  const favoriteTools = useTerminalStore((s) => s.settings.favoriteTools ?? []);

  const setActiveTool = useTerminalStore((s) => s.setActiveTool);
  const setActiveColor = useTerminalStore((s) => s.setActiveDrawingColor);
  const setActiveLineWidth = useTerminalStore((s) => s.setActiveDrawingLineWidth);
  const setActiveFillOpacity = useTerminalStore((s) => s.setActiveDrawingFillOpacity);
  const toggleFavoriteTool = useTerminalStore((s) => s.toggleFavoriteTool);
  const updateDrawing = useTerminalStore((s) => s.updateDrawing);
  const updateSettings = useTerminalStore((s) => s.updateSettings);
  const undoDrawing = useTerminalStore((s) => s.undoDrawing);
  const redoDrawing = useTerminalStore((s) => s.redoDrawing);
  const deleteSelectedDrawing = useTerminalStore((s) => s.deleteSelectedDrawing);
  const clearDrawings = useTerminalStore((s) => s.clearDrawings);

  const [showPalette, setShowPalette] = useState(false);
  const [paletteBottom, setPaletteBottom] = useState(16);
  const paletteBtnRef = useRef<HTMLButtonElement | null>(null);
  const palettePopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showPalette) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        palettePopoverRef.current?.contains(target) ||
        paletteBtnRef.current?.contains(target)
      ) {
        return;
      }
      setShowPalette(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [showPalette]);

  const togglePalette = () => {
    if (!showPalette && paletteBtnRef.current) {
      const rect = paletteBtnRef.current.getBoundingClientRect();
      setPaletteBottom(Math.max(12, window.innerHeight - rect.bottom));
    }
    setShowPalette((v) => !v);
  };

  const saveToolDefault = useTerminalStore((s) => s.saveToolDefault);

  const applyStyleToSelected = (patch: {
    color?: string;
    lineWidth?: number;
    fillOpacity?: number;
  }) => {
    if (!selectedDrawingId) return;
    const selected = drawings.find((d) => d.id === selectedDrawingId);
    if (!selected) return;
    updateDrawing(
      {
        ...selected,
        style: {
          ...selected.style,
          ...patch,
          fillColor: undefined,
        },
      },
      true,
    );
    saveToolDefault(selected.type, patch, true);
  };

  const handleColorPick = (color: string) => {
    setActiveColor(color);
    applyStyleToSelected({ color });
  };

  const handleWidthPick = (lineWidth: number) => {
    setActiveLineWidth(lineWidth);
    applyStyleToSelected({ lineWidth });
  };

  const handleOpacityPick = (fillOpacity: number) => {
    setActiveFillOpacity(fillOpacity);
    applyStyleToSelected({ fillOpacity });
  };

  return (
    <aside
      aria-label="Drawing tools"
      className="relative w-12 shrink-0 vt-glass border-r border-[var(--vt-border)] flex flex-col items-center py-1.5 z-20"
    >
      {/* Top Pinned Cursor / Select */}
      <div className="shrink-0 pb-1 border-b border-[var(--vt-border)] w-full flex justify-center">
        <button
          type="button"
          onClick={() => setActiveTool('select')}
          title="Select / Move (Esc)"
          aria-label="Select / Move"
          className={`w-8 h-7 shrink-0 rounded-md flex items-center justify-center transition-colors ${
            activeTool === 'select'
              ? 'bg-vt-accent text-white shadow-sm'
              : 'text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)]'
          }`}
        >
          <ToolIcon type="select" className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Tool List */}
      <div className="flex-1 min-h-0 w-full overflow-y-auto flex flex-col items-center py-1 gap-0.5">
        {DRAWING_TOOL_CATALOG.map((tool, index) => {
          const active = activeTool === (tool.id as DrawingTool);
          const isFav = favoriteTools.includes(tool.id);
          const prevGroup = index > 0 ? DRAWING_TOOL_CATALOG[index - 1]?.group : tool.group;

          return (
            <React.Fragment key={tool.id}>
              {index > 0 && prevGroup !== tool.group && (
                <div className="w-6 h-px bg-[var(--vt-border)] my-0.5 shrink-0" />
              )}
              <div className="relative group shrink-0 w-9 h-7 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setActiveTool(active ? 'select' : tool.id)}
                  title={`${tool.label}${isFav ? ' ★' : ''}`}
                  aria-label={tool.label}
                  className={`w-8 h-7 rounded-md flex items-center justify-center transition-colors ${
                    active
                      ? 'bg-vt-accent text-white shadow-sm'
                      : 'text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)]'
                  }`}
                >
                  <ToolIcon type={tool.id} className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavoriteTool(tool.id);
                  }}
                  title={isFav ? 'Remove from Favorites' : 'Favorite Tool'}
                  className={`absolute top-0 right-0 w-3 h-3 rounded-full flex items-center justify-center transition-opacity bg-[var(--vt-panel-solid)] border border-[var(--vt-border)] ${
                    isFav
                      ? 'opacity-100 text-amber-400'
                      : 'opacity-0 group-hover:opacity-100 text-[var(--vt-muted)] hover:text-amber-400'
                  }`}
                >
                  <Star className={`w-2 h-2 shrink-0 ${isFav ? 'fill-amber-400' : ''}`} />
                </button>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {/* Pinned Bottom Utility Footer (Always accessible) */}
      <div className="shrink-0 w-full pt-1.5 border-t border-[var(--vt-border)] flex flex-col items-center gap-1">
        <button
          type="button"
          onClick={() => updateSettings({ magnetMode: !magnetMode })}
          title="Magnet Mode (Snap to OHLC)"
          aria-label="Magnet Mode"
          className={`w-8 h-7 shrink-0 rounded-md flex items-center justify-center transition-colors ${
            magnetMode
              ? 'bg-vt-accent/20 text-vt-accent border border-vt-accent/50'
              : 'text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)]'
          }`}
        >
          <Magnet className="w-4 h-4 shrink-0" />
        </button>

        <button
          ref={paletteBtnRef}
          type="button"
          onClick={togglePalette}
          title="All Colors & Line Style"
          aria-label="Tool Color Palette"
          className="w-8 h-7 shrink-0 rounded-md flex flex-col items-center justify-center gap-0.5 hover:bg-[var(--vt-elevated)]"
        >
          <Palette className="w-3.5 h-3.5 shrink-0 text-[var(--vt-text)]" />
          <span
            className="w-5 h-1 rounded-full border border-white/20"
            style={{ backgroundColor: activeColor }}
          />
        </button>

        {showPalette && (
          <div
            ref={palettePopoverRef}
            style={{ bottom: paletteBottom }}
            className="fixed left-14 z-50 w-56 p-3 rounded-xl vt-glass-floating flex flex-col gap-3"
          >
            <div className="flex items-center justify-between text-xs font-medium">
              <span>Tool Color & Style</span>
              <button
                type="button"
                onClick={() => setShowPalette(false)}
                className="text-[11px] text-[var(--vt-muted)] hover:text-[var(--vt-text)]"
              >
                Done
              </button>
            </div>

            <div className="grid grid-cols-6 gap-1.5">
              {FULL_COLOR_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleColorPick(c)}
                  title={c}
                  className={`w-6 h-6 rounded-md border transition-transform ${
                    activeColor.toLowerCase() === c.toLowerCase()
                      ? 'scale-110 border-white ring-1 ring-vt-accent'
                      : 'border-white/15 hover:scale-105'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>

            <label className="flex items-center justify-between text-xs text-[var(--vt-muted)] pt-1 border-t border-[var(--vt-border)]">
              <span>Custom Hex</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-[var(--vt-text)]">
                  {activeColor.toUpperCase()}
                </span>
                <input
                  type="color"
                  value={activeColor}
                  onChange={(e) => handleColorPick(e.target.value)}
                  className="w-7 h-6 rounded bg-transparent border-0 cursor-pointer"
                />
              </div>
            </label>

            <div className="flex items-center justify-between text-xs text-[var(--vt-muted)]">
              <span>Width</span>
              <div className="flex gap-1">
                {[1, 2, 3, 4].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => handleWidthPick(w)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono border ${
                      activeLineWidth === w
                        ? 'border-vt-accent bg-vt-accent/20 text-vt-accent'
                        : 'border-[var(--vt-border)] text-[var(--vt-text)]'
                    }`}
                  >
                    {w}px
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between gap-2 text-xs text-[var(--vt-muted)]">
              <span>Fill</span>
              <input
                type="range"
                min={0}
                max={0.6}
                step={0.05}
                value={activeFillOpacity}
                onChange={(e) => handleOpacityPick(Number(e.target.value))}
                className="w-28 accent-vt-accent"
              />
            </label>
          </div>
        )}

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={undoDrawing}
            disabled={undoStack.length === 0}
            title="Undo Drawing (Ctrl+Z)"
            className="w-5 h-7 shrink-0 rounded flex items-center justify-center text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)] disabled:opacity-30"
          >
            <Undo2 className="w-3.5 h-3.5 shrink-0" />
          </button>
          <button
            type="button"
            onClick={redoDrawing}
            disabled={redoStack.length === 0}
            title="Redo Drawing (Ctrl+Y)"
            className="w-5 h-7 shrink-0 rounded flex items-center justify-center text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)] disabled:opacity-30"
          >
            <Redo2 className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>

        <button
          type="button"
          onClick={selectedDrawingId ? deleteSelectedDrawing : clearDrawings}
          disabled={drawings.length === 0}
          title={
            selectedDrawingId
              ? 'Delete Selected Drawing (Del)'
              : 'Clear All Drawings on Symbol'
          }
          className="w-8 h-7 shrink-0 rounded-md flex items-center justify-center text-[var(--vt-muted)] hover:text-vt-down hover:bg-[var(--vt-elevated)] disabled:opacity-30"
        >
          <Trash2 className="w-4 h-4 shrink-0" />
        </button>
      </div>
    </aside>
  );
};
