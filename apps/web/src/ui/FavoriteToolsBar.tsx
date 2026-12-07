import React, { useEffect, useRef, useState } from 'react';
import { GripVertical, Magnet, Star, Trash2, Undo2 } from 'lucide-react';
import { ToolIcon } from '../drawings/ToolIcons.js';
import { useTerminalStore } from '../store/useTerminalStore.js';
import { DRAWING_TOOL_CATALOG } from './DrawingToolbar.js';

const POS_KEY = 'view-trade:fav-bar-pos';

function loadInitialPos(): { x: number; y: number } {
  try {
    const raw = localStorage.getItem(POS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { x?: number; y?: number };
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return {
          x: Math.max(8, Math.min(window.innerWidth - 180, parsed.x)),
          y: Math.max(44, Math.min(window.innerHeight - 100, parsed.y)),
        };
      }
    }
  } catch {
    // ignore
  }
  return { x: 14, y: 74 };
}

export const FavoriteToolsBar: React.FC = () => {
  const favoriteTools = useTerminalStore((s) => s.settings.favoriteTools ?? []);
  const activeTool = useTerminalStore((s) => s.activeTool);
  const activeColor = useTerminalStore((s) => s.activeDrawingColor);
  const magnetMode = useTerminalStore((s) => s.settings.magnetMode);
  const selectedDrawingId = useTerminalStore((s) => s.selectedDrawingId);
  const drawings = useTerminalStore((s) => s.drawings);
  const undoCount = useTerminalStore((s) => s.drawingUndoStack.length);

  const setActiveTool = useTerminalStore((s) => s.setActiveTool);
  const setActiveColor = useTerminalStore((s) => s.setActiveDrawingColor);
  const updateDrawing = useTerminalStore((s) => s.updateDrawing);
  const saveToolDefault = useTerminalStore((s) => s.saveToolDefault);
  const updateSettings = useTerminalStore((s) => s.updateSettings);
  const undoDrawing = useTerminalStore((s) => s.undoDrawing);
  const deleteSelectedDrawing = useTerminalStore((s) => s.deleteSelectedDrawing);

  const [pos, setPos] = useState<{ x: number; y: number }>(loadInitialPos);
  const dragOrigin = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null,
  );

  useEffect(() => {
    const onResize = () => {
      setPos((p) => ({
        x: Math.max(8, Math.min(window.innerWidth - 180, p.x)),
        y: Math.max(44, Math.min(window.innerHeight - 100, p.y)),
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (favoriteTools.length === 0) return null;

  const tools = DRAWING_TOOL_CATALOG.filter((t) => favoriteTools.includes(t.id));
  if (tools.length === 0) return null;

  const onDragStart = (e: React.MouseEvent) => {
    e.preventDefault();
    dragOrigin.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
    const onMove = (ev: MouseEvent) => {
      if (!dragOrigin.current) return;
      const nx = Math.max(
        4,
        Math.min(window.innerWidth - 160, dragOrigin.current.origX + (ev.clientX - dragOrigin.current.startX)),
      );
      const ny = Math.max(
        38,
        Math.min(window.innerHeight - 90, dragOrigin.current.origY + (ev.clientY - dragOrigin.current.startY)),
      );
      setPos({ x: nx, y: ny });
    };
    const onUp = () => {
      dragOrigin.current = null;
      setPos((cur) => {
        try {
          localStorage.setItem(POS_KEY, JSON.stringify(cur));
        } catch {
          // ignore
        }
        return cur;
      });
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div
      style={{ left: pos.x, top: pos.y }}
      onMouseDown={(e) => e.stopPropagation()}
      className="absolute z-20 flex items-center gap-0.5 px-1.5 py-1 rounded-xl vt-glass-floating select-none"
    >
      <div
        onMouseDown={onDragStart}
        title="Drag Favorites Toolbar"
        className="cursor-grab active:cursor-grabbing px-0.5 text-[var(--vt-muted)] hover:text-[var(--vt-text)] flex items-center shrink-0"
      >
        <GripVertical className="w-3.5 h-3.5 shrink-0" />
        <Star className="w-2.5 h-2.5 shrink-0 text-amber-400 fill-amber-400 -ml-0.5" />
      </div>

      <div className="h-4 w-px bg-[var(--vt-border)] mx-0.5 shrink-0" />

      <button
        type="button"
        onClick={() => setActiveTool('select')}
        title="Cursor / Select (Esc)"
        className={`w-7 h-7 shrink-0 rounded-lg flex items-center justify-center transition-colors ${
          activeTool === 'select'
            ? 'bg-vt-accent text-white shadow-sm'
            : 'text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)]'
        }`}
      >
        <ToolIcon type="select" className="w-3.5 h-3.5" />
      </button>

      {tools.map((tool) => {
        const active = activeTool === tool.id;
        return (
          <button
            key={tool.id}
            type="button"
            onClick={() => setActiveTool(active ? 'select' : tool.id)}
            title={tool.label}
            className={`w-7 h-7 shrink-0 rounded-lg flex items-center justify-center transition-colors ${
              active
                ? 'bg-vt-accent text-white shadow-sm'
                : 'text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)]'
            }`}
          >
            <ToolIcon type={tool.id} className="w-3.5 h-3.5" />
          </button>
        );
      })}

      <div className="h-4 w-px bg-[var(--vt-border)] mx-0.5 shrink-0" />

      <label
        title="Quick Tool Color"
        className="w-6 h-6 shrink-0 rounded-md flex items-center justify-center cursor-pointer hover:bg-[var(--vt-elevated)] relative"
      >
        <span
          className="w-4 h-4 rounded-full border border-white/30"
          style={{ backgroundColor: activeColor }}
        />
        <input
          type="color"
          value={activeColor}
          onChange={(e) => {
            const color = e.target.value;
            setActiveColor(color);
            if (selectedDrawingId) {
              const sel = drawings.find((d) => d.id === selectedDrawingId);
              if (sel) {
                updateDrawing({ ...sel, style: { ...sel.style, color, fillColor: undefined } }, true);
                saveToolDefault(sel.type, { color }, true);
              }
            }
          }}
          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
        />
      </label>

      <button
        type="button"
        onClick={() => updateSettings({ magnetMode: !magnetMode })}
        title="Magnet Mode"
        className={`w-7 h-7 shrink-0 rounded-lg flex items-center justify-center transition-colors ${
          magnetMode
            ? 'text-vt-accent bg-vt-accent/15'
            : 'text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)]'
        }`}
      >
        <Magnet className="w-3.5 h-3.5 shrink-0" />
      </button>

      <button
        type="button"
        onClick={undoDrawing}
        disabled={undoCount === 0}
        title="Undo Drawing"
        className="w-7 h-7 shrink-0 rounded-lg flex items-center justify-center text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)] disabled:opacity-30"
      >
        <Undo2 className="w-3.5 h-3.5 shrink-0" />
      </button>

      {selectedDrawingId && (
        <button
          type="button"
          onClick={deleteSelectedDrawing}
          title="Delete Selected Drawing"
          className="w-7 h-7 shrink-0 rounded-lg flex items-center justify-center text-vt-down hover:bg-vt-down/15"
        >
          <Trash2 className="w-3.5 h-3.5 shrink-0" />
        </button>
      )}
    </div>
  );
};
