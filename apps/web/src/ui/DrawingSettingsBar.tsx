import React, { useState } from 'react';
import {
  CopyPlus,
  Lock,
  Settings2,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type {
  Drawing,
  DrawingStyle,
  LineStrokeStyle,
} from '@view-trade/shared';
import { ALL_FIB_PRESETS, FIB_LEVELS, FULL_COLOR_PALETTE } from '../drawings/geometry.js';
import { ToolIcon } from '../drawings/ToolIcons.js';
import { useTerminalStore } from '../store/useTerminalStore.js';
import { DRAWING_TOOL_CATALOG } from './DrawingToolbar.js';

export const DrawingSettingsBar: React.FC = () => {
  const drawings = useTerminalStore((s) => s.drawings);
  const selectedDrawingId = useTerminalStore((s) => s.selectedDrawingId);
  const editingDrawingId = useTerminalStore((s) => s.editingDrawingId);
  const setEditingDrawingId = useTerminalStore((s) => s.setEditingDrawingId);
  const updateDrawing = useTerminalStore((s) => s.updateDrawing);
  const deleteSelectedDrawing = useTerminalStore((s) => s.deleteSelectedDrawing);
  const duplicateDrawing = useTerminalStore((s) => s.duplicateDrawing);
  const saveToolDefault = useTerminalStore((s) => s.saveToolDefault);
  const setActiveDrawingColor = useTerminalStore((s) => s.setActiveDrawingColor);
  const setActiveDrawingLineWidth = useTerminalStore((s) => s.setActiveDrawingLineWidth);
  const setActiveDrawingFillOpacity = useTerminalStore((s) => s.setActiveDrawingFillOpacity);

  const [showColorMenu, setShowColorMenu] = useState(false);

  const selected = drawings.find((d) => d.id === selectedDrawingId) ?? null;
  const editing = drawings.find((d) => d.id === editingDrawingId) ?? null;

  const patchDrawingStyle = (target: Drawing, patch: Partial<DrawingStyle>) => {
    updateDrawing(
      {
        ...target,
        style: {
          ...target.style,
          ...patch,
          fillColor: undefined,
        },
      },
      true,
    );
    // Remember style choices automatically for this tool & globally
    if (patch.color !== undefined) setActiveDrawingColor(patch.color);
    if (patch.lineWidth !== undefined) setActiveDrawingLineWidth(patch.lineWidth);
    if (patch.fillOpacity !== undefined) setActiveDrawingFillOpacity(patch.fillOpacity);
    const { locked: _locked, text: _text, ...rememberPatch } = patch;
    if (Object.keys(rememberPatch).length > 0) {
      saveToolDefault(target.type, rememberPatch, true);
    }
  };

  const patchPointPrice = (target: Drawing, index: number, price: number) => {
    if (!Number.isFinite(price)) return;
    const nextPts = target.points.map((pt, i) =>
      i === index ? { ...pt, price } : pt,
    );
    updateDrawing({ ...target, points: nextPts }, true);
  };

  const meta = selected
    ? DRAWING_TOOL_CATALOG.find((t) => t.id === selected.type)
    : null;

  return (
    <>
      {/* TradingView-style Floating Selected Drawing Toolbar */}
      {selected && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute top-12 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 px-2 py-1 rounded-xl vt-glass-floating text-xs"
        >
          <ToolIcon type={selected.type} className="w-3.5 h-3.5 text-vt-accent mr-0.5" />
          <span className="hidden sm:inline font-medium text-[11px] text-[var(--vt-text)] pr-1 border-r border-[var(--vt-border)]">
            {meta?.label ?? selected.type}
          </span>

          {/* Color Swatch + Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowColorMenu((v) => !v)}
              title="Color"
              className="w-6 h-6 rounded-md flex items-center justify-center hover:bg-[var(--vt-elevated)]"
            >
              <span
                className="w-4 h-4 rounded-sm border border-white/30"
                style={{ backgroundColor: selected.style.color }}
              />
            </button>

            {showColorMenu && (
              <div className="absolute left-0 top-8 z-50 w-48 p-2.5 rounded-xl vt-glass-floating flex flex-col gap-2">
                <div className="grid grid-cols-6 gap-1">
                  {FULL_COLOR_PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        patchDrawingStyle(selected, { color: c });
                        setShowColorMenu(false);
                      }}
                      className="w-5 h-5 rounded border border-white/20"
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <input
                  type="color"
                  value={selected.style.color}
                  onChange={(e) => patchDrawingStyle(selected, { color: e.target.value })}
                  className="w-full h-6 rounded bg-transparent border-0 cursor-pointer"
                />
              </div>
            )}
          </div>

          {/* Width */}
          <select
            aria-label="Stroke width"
            value={selected.style.lineWidth}
            onChange={(e) =>
              patchDrawingStyle(selected, { lineWidth: Number(e.target.value) })
            }
            className="h-6 px-1 rounded bg-[var(--vt-elevated)] border border-[var(--vt-border)] font-mono text-[11px]"
          >
            {[1, 2, 3, 4].map((w) => (
              <option key={w} value={w}>
                {w}px
              </option>
            ))}
          </select>

          {/* Line Style */}
          <select
            aria-label="Line style"
            value={selected.style.lineStyle ?? 'solid'}
            onChange={(e) =>
              patchDrawingStyle(selected, {
                lineStyle: e.target.value as LineStrokeStyle,
              })
            }
            className="h-6 px-1 rounded bg-[var(--vt-elevated)] border border-[var(--vt-border)] text-[11px]"
          >
            <option value="solid">Solid</option>
            <option value="dashed">Dashed</option>
            <option value="dotted">Dotted</option>
          </select>

          {/* Quick Tool-Specific Toggles */}
          {(selected.type === 'trendline' ||
            selected.type === 'parallel_channel' ||
            selected.type === 'rectangle' ||
            selected.type === 'fibonacci' ||
            selected.type === 'long_position' ||
            selected.type === 'short_position') && (
            <button
              type="button"
              onClick={() =>
                patchDrawingStyle(selected, {
                  extendRight: !selected.style.extendRight,
                })
              }
              title="Extend Right"
              className={`h-6 px-1.5 rounded text-[10px] font-mono border ${
                selected.style.extendRight
                  ? 'border-vt-accent bg-vt-accent/20 text-vt-accent'
                  : 'border-[var(--vt-border)] text-[var(--vt-muted)]'
              }`}
            >
              Ext→
            </button>
          )}

          {(selected.type === 'rectangle' ||
            selected.type === 'ellipse' ||
            selected.type === 'triangle') && (
            <button
              type="button"
              onClick={() =>
                patchDrawingStyle(selected, {
                  showBorder: selected.style.showBorder === false,
                })
              }
              title="Toggle Border"
              className={`h-6 px-1.5 rounded text-[10px] font-mono border ${
                selected.style.showBorder !== false
                  ? 'border-vt-accent bg-vt-accent/20 text-vt-accent'
                  : 'border-[var(--vt-border)] text-[var(--vt-muted)]'
              }`}
            >
              Border
            </button>
          )}

          {(selected.type === 'long_position' || selected.type === 'short_position') && (
            <div className="flex items-center gap-1 pl-1 border-l border-[var(--vt-border)]">
              <label title="Take Profit Box Color" className="flex items-center gap-0.5 cursor-pointer">
                <span className="text-[10px] font-mono text-[var(--vt-muted)]">TP</span>
                <input
                  type="color"
                  value={selected.style.tpColor || '#26a69a'}
                  onChange={(e) => patchDrawingStyle(selected, { tpColor: e.target.value })}
                  className="w-4 h-4 rounded bg-transparent border-0 cursor-pointer"
                />
              </label>
              <label title="Stop Loss Box Color" className="flex items-center gap-0.5 cursor-pointer">
                <span className="text-[10px] font-mono text-[var(--vt-muted)]">SL</span>
                <input
                  type="color"
                  value={selected.style.slColor || '#ef5350'}
                  onChange={(e) => patchDrawingStyle(selected, { slColor: e.target.value })}
                  className="w-4 h-4 rounded bg-transparent border-0 cursor-pointer"
                />
              </label>
            </div>
          )}

          {/* Full Tool-Specific Settings Modal Trigger */}
          <button
            type="button"
            onClick={() => setEditingDrawingId(selected.id)}
            title="Tool Settings (Double-click drawing)"
            className="h-6 px-1.5 rounded hover:bg-[var(--vt-elevated)] text-[var(--vt-text)] flex items-center gap-1"
          >
            <Settings2 className="w-3.5 h-3.5 text-vt-accent" />
            <span className="hidden md:inline text-[11px]">Settings</span>
          </button>

          <button
            type="button"
            onClick={() =>
              patchDrawingStyle(selected, { locked: !selected.style.locked })
            }
            title={selected.style.locked ? 'Unlock Drawing' : 'Lock Drawing'}
            className={`w-6 h-6 rounded flex items-center justify-center ${
              selected.style.locked
                ? 'text-amber-400 bg-amber-400/15'
                : 'text-[var(--vt-muted)] hover:text-[var(--vt-text)]'
            }`}
          >
            {selected.style.locked ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <Unlock className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => duplicateDrawing(selected.id)}
            title="Clone Drawing"
            className="w-6 h-6 rounded flex items-center justify-center text-[var(--vt-muted)] hover:text-[var(--vt-text)]"
          >
            <CopyPlus className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={deleteSelectedDrawing}
            title="Delete Drawing (Del)"
            className="w-6 h-6 rounded flex items-center justify-center text-[var(--vt-muted)] hover:text-vt-down"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Per-Tool Specific Settings Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/[0.65] p-3"
          onClick={() => setEditingDrawingId(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl vt-glass-floating overflow-hidden text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[var(--vt-border)] flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-sm text-[var(--vt-text)]">
                <Settings2 className="w-4 h-4 text-vt-accent" />
                <span>
                  {DRAWING_TOOL_CATALOG.find((t) => t.id === editing.type)?.label ??
                    editing.type}{' '}
                  Settings
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEditingDrawingId(null)}
                className="text-[var(--vt-muted)] hover:text-[var(--vt-text)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex flex-col gap-3.5 max-h-[75vh] overflow-y-auto">
              {/* Style & Color */}
              <div className="flex items-center justify-between">
                <span>Color</span>
                <div className="flex items-center gap-2">
                  <div className="flex gap-1">
                    {['#2962ff', '#26a69a', '#ef5350', '#f59e0b', '#a855f7', '#ffffff'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => patchDrawingStyle(editing, { color: c })}
                        className={`w-5 h-5 rounded border ${
                          editing.style.color === c ? 'border-white scale-110' : 'border-white/20'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  <input
                    type="color"
                    value={editing.style.color}
                    onChange={(e) => patchDrawingStyle(editing, { color: e.target.value })}
                    className="w-7 h-6 rounded bg-transparent border-0 cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-between gap-2">
                  <span>Line Width</span>
                  <select
                    value={editing.style.lineWidth}
                    onChange={(e) =>
                      patchDrawingStyle(editing, { lineWidth: Number(e.target.value) })
                    }
                    className="h-7 px-2 rounded bg-[var(--vt-bg)] border border-[var(--vt-border)] font-mono"
                  >
                    {[1, 2, 3, 4].map((w) => (
                      <option key={w} value={w}>{w}px</option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center justify-between gap-2">
                  <span>Line Style</span>
                  <select
                    value={editing.style.lineStyle ?? 'solid'}
                    onChange={(e) =>
                      patchDrawingStyle(editing, {
                        lineStyle: e.target.value as LineStrokeStyle,
                      })
                    }
                    className="h-7 px-2 rounded bg-[var(--vt-bg)] border border-[var(--vt-border)]"
                  >
                    <option value="solid">Solid</option>
                    <option value="dashed">Dashed</option>
                    <option value="dotted">Dotted</option>
                  </select>
                </label>
              </div>

              {/* Trendline / Ray / Channel Extensions & Stats */}
              {(editing.type === 'trendline' ||
                editing.type === 'ray' ||
                editing.type === 'extended_line' ||
                editing.type === 'parallel_channel') && (
                <div className="pt-2 border-t border-[var(--vt-border)] flex flex-col gap-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vt-muted)]">
                    Line & Channel Options
                  </div>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Extend Left</span>
                    <input
                      type="checkbox"
                      checked={Boolean(editing.style.extendLeft)}
                      onChange={(e) =>
                        patchDrawingStyle(editing, { extendLeft: e.target.checked })
                      }
                      className="accent-vt-accent"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Extend Right</span>
                    <input
                      type="checkbox"
                      checked={Boolean(editing.style.extendRight)}
                      onChange={(e) =>
                        patchDrawingStyle(editing, { extendRight: e.target.checked })
                      }
                      className="accent-vt-accent"
                    />
                  </label>
                  {editing.type === 'parallel_channel' ? (
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>Show 50% Median Line</span>
                      <input
                        type="checkbox"
                        checked={editing.style.showMidline !== false}
                        onChange={(e) =>
                          patchDrawingStyle(editing, { showMidline: e.target.checked })
                        }
                        className="accent-vt-accent"
                      />
                    </label>
                  ) : (
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>Show Price Diff & Bars Label</span>
                      <input
                        type="checkbox"
                        checked={Boolean(editing.style.showStats)}
                        onChange={(e) =>
                          patchDrawingStyle(editing, { showStats: e.target.checked })
                        }
                        className="accent-vt-accent"
                      />
                    </label>
                  )}
                </div>
              )}

              {/* Fill Opacity (Rectangle, Ellipse, Triangle, Channel, Highlighter, Fib, Long/Short) */}
              {(editing.type === 'rectangle' ||
                editing.type === 'ellipse' ||
                editing.type === 'triangle' ||
                editing.type === 'parallel_channel' ||
                editing.type === 'highlighter' ||
                editing.type === 'fibonacci' ||
                editing.type === 'long_position' ||
                editing.type === 'short_position') && (
                <label className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--vt-border)]">
                  <span>Background Opacity</span>
                  <input
                    type="range"
                    min={0.05}
                    max={0.6}
                    step={0.05}
                    value={editing.style.fillOpacity ?? 0.22}
                    onChange={(e) =>
                      patchDrawingStyle(editing, { fillOpacity: Number(e.target.value) })
                    }
                    className="w-36 accent-vt-accent"
                  />
                </label>
              )}

              {/* Shape Border Toggle (Rectangle, Ellipse, Triangle) */}
              {(editing.type === 'rectangle' ||
                editing.type === 'ellipse' ||
                editing.type === 'triangle') && (
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Show Border</span>
                  <input
                    type="checkbox"
                    checked={editing.style.showBorder !== false}
                    onChange={(e) =>
                      patchDrawingStyle(editing, { showBorder: e.target.checked })
                    }
                    className="accent-vt-accent"
                  />
                </label>
              )}

              {/* Rectangle Specific */}
              {editing.type === 'rectangle' && (
                <div className="flex flex-col gap-2">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Show 50% Midline (Equilibrium)</span>
                    <input
                      type="checkbox"
                      checked={Boolean(editing.style.showMidline)}
                      onChange={(e) =>
                        patchDrawingStyle(editing, { showMidline: e.target.checked })
                      }
                      className="accent-vt-accent"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Extend Zone Right</span>
                    <input
                      type="checkbox"
                      checked={Boolean(editing.style.extendRight)}
                      onChange={(e) =>
                        patchDrawingStyle(editing, { extendRight: e.target.checked })
                      }
                      className="accent-vt-accent"
                    />
                  </label>
                </div>
              )}

              {/* Fibonacci Specific Levels */}
              {editing.type === 'fibonacci' && (
                <div className="pt-2 border-t border-[var(--vt-border)] flex flex-col gap-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vt-muted)]">
                    Fibonacci Levels
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {ALL_FIB_PRESETS.map((lvl) => {
                      const activeLevels = editing.style.fibLevels ?? [...FIB_LEVELS];
                      const checked = activeLevels.includes(lvl);
                      return (
                        <label
                          key={lvl}
                          className={`flex items-center gap-1 px-1.5 py-1 rounded border text-[11px] font-mono cursor-pointer ${
                            checked
                              ? 'border-vt-accent bg-vt-accent/15 text-[var(--vt-text)]'
                              : 'border-[var(--vt-border)] text-[var(--vt-muted)]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...activeLevels, lvl].sort((a, b) => a - b)
                                : activeLevels.filter((x) => x !== lvl);
                              patchDrawingStyle(editing, { fibLevels: next });
                            }}
                            className="accent-vt-accent"
                          />
                          <span>{lvl}</span>
                        </label>
                      );
                    })}
                  </div>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Reverse Direction</span>
                    <input
                      type="checkbox"
                      checked={Boolean(editing.style.fibReverse)}
                      onChange={(e) =>
                        patchDrawingStyle(editing, { fibReverse: e.target.checked })
                      }
                      className="accent-vt-accent"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Extend Lines Right</span>
                    <input
                      type="checkbox"
                      checked={Boolean(editing.style.extendRight)}
                      onChange={(e) =>
                        patchDrawingStyle(editing, { extendRight: e.target.checked })
                      }
                      className="accent-vt-accent"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Show Price on Levels</span>
                    <input
                      type="checkbox"
                      checked={editing.style.showPriceLabel !== false}
                      onChange={(e) =>
                        patchDrawingStyle(editing, { showPriceLabel: e.target.checked })
                      }
                      className="accent-vt-accent"
                    />
                  </label>
                </div>
              )}

              {/* Long / Short Position Specific (Inputs + Risk Sizing) */}
              {(editing.type === 'long_position' || editing.type === 'short_position') && (
                <div className="pt-2 border-t border-[var(--vt-border)] flex flex-col gap-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vt-muted)]">
                    Position Coordinates & Risk Sizing
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] text-[var(--vt-muted)]">Entry</span>
                      <input
                        type="number"
                        step="any"
                        value={editing.points[0]?.price ?? 0}
                        onChange={(e) =>
                          patchPointPrice(editing, 0, Number(e.target.value))
                        }
                        className="h-7 px-2 rounded bg-[var(--vt-bg)] border border-[var(--vt-border)] font-mono"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] text-vt-up">Take Profit</span>
                      <input
                        type="number"
                        step="any"
                        value={editing.points[1]?.price ?? 0}
                        onChange={(e) =>
                          patchPointPrice(editing, 1, Number(e.target.value))
                        }
                        className="h-7 px-2 rounded bg-[var(--vt-bg)] border border-[var(--vt-border)] font-mono"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] text-vt-down">Stop Loss</span>
                      <input
                        type="number"
                        step="any"
                        value={editing.points[2]?.price ?? 0}
                        onChange={(e) =>
                          patchPointPrice(editing, 2, Number(e.target.value))
                        }
                        className="h-7 px-2 rounded bg-[var(--vt-bg)] border border-[var(--vt-border)] font-mono"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] text-[var(--vt-muted)]">Account ($)</span>
                      <input
                        type="number"
                        step="any"
                        value={editing.style.accountSize ?? 10000}
                        onChange={(e) =>
                          patchDrawingStyle(editing, {
                            accountSize: Number(e.target.value) || 10000,
                          })
                        }
                        className="h-7 px-2 rounded bg-[var(--vt-bg)] border border-[var(--vt-border)] font-mono"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] text-[var(--vt-muted)]">Risk (%)</span>
                      <input
                        type="number"
                        step="0.1"
                        value={editing.style.riskPercent ?? 1}
                        onChange={(e) =>
                          patchDrawingStyle(editing, {
                            riskPercent: Number(e.target.value) || 1,
                          })
                        }
                        className="h-7 px-2 rounded bg-[var(--vt-bg)] border border-[var(--vt-border)] font-mono"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <label className="flex items-center justify-between px-2 py-1 rounded bg-[var(--vt-bg)] border border-[var(--vt-border)]">
                      <span>Profit Box Color</span>
                      <input
                        type="color"
                        value={editing.style.tpColor || '#26a69a'}
                        onChange={(e) =>
                          patchDrawingStyle(editing, { tpColor: e.target.value })
                        }
                        className="w-6 h-5 rounded bg-transparent border-0 cursor-pointer"
                      />
                    </label>
                    <label className="flex items-center justify-between px-2 py-1 rounded bg-[var(--vt-bg)] border border-[var(--vt-border)]">
                      <span>Stop Box Color</span>
                      <input
                        type="color"
                        value={editing.style.slColor || '#ef5350'}
                        onChange={(e) =>
                          patchDrawingStyle(editing, { slColor: e.target.value })
                        }
                        className="w-6 h-5 rounded bg-transparent border-0 cursor-pointer"
                      />
                    </label>
                  </div>
                  <label className="flex items-center justify-between cursor-pointer pt-1">
                    <span>Extend Boxes Right</span>
                    <input
                      type="checkbox"
                      checked={Boolean(editing.style.extendRight)}
                      onChange={(e) =>
                        patchDrawingStyle(editing, { extendRight: e.target.checked })
                      }
                      className="accent-vt-accent"
                    />
                  </label>
                </div>
              )}

              {/* Exact Price Coordinate for HLine / HRay / Cross Line */}
              {(editing.type === 'hline' ||
                editing.type === 'hray' ||
                editing.type === 'cross_line') && (
                <div className="pt-2 border-t border-[var(--vt-border)] flex flex-col gap-2">
                  <label className="flex items-center justify-between gap-2">
                    <span>Exact Price</span>
                    <input
                      type="number"
                      step="any"
                      value={editing.points[0]?.price ?? 0}
                      onChange={(e) =>
                        patchPointPrice(editing, 0, Number(e.target.value))
                      }
                      className="w-32 h-7 px-2 rounded bg-[var(--vt-bg)] border border-[var(--vt-border)] font-mono"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Show Price Label on Axis</span>
                    <input
                      type="checkbox"
                      checked={editing.style.showPriceLabel !== false}
                      onChange={(e) =>
                        patchDrawingStyle(editing, { showPriceLabel: e.target.checked })
                      }
                      className="accent-vt-accent"
                    />
                  </label>
                </div>
              )}

              {/* Text / Label / Font Size */}
              {(editing.type === 'text' ||
                editing.type === 'callout' ||
                editing.type === 'price_label' ||
                editing.type === 'hline' ||
                editing.type === 'hray' ||
                editing.type === 'vline' ||
                editing.type === 'rectangle') && (
                <div className="pt-2 border-t border-[var(--vt-border)] flex flex-col gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-[var(--vt-muted)]">Text Label</span>
                    <input
                      type="text"
                      value={editing.style.text ?? ''}
                      onChange={(e) =>
                        patchDrawingStyle(editing, { text: e.target.value })
                      }
                      placeholder="Optional label..."
                      className="h-8 px-2.5 rounded bg-[var(--vt-bg)] border border-[var(--vt-border)] text-[var(--vt-text)]"
                    />
                  </label>
                  {(editing.type === 'text' ||
                    editing.type === 'callout' ||
                    editing.type === 'price_label') && (
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2">
                        <span>Font Size</span>
                        <input
                          type="number"
                          min={9}
                          max={28}
                          value={editing.style.fontSize ?? 13}
                          onChange={(e) =>
                            patchDrawingStyle(editing, {
                              fontSize: Math.max(9, Math.min(28, Number(e.target.value) || 13)),
                            })
                          }
                          className="w-16 h-7 px-2 rounded bg-[var(--vt-bg)] border border-[var(--vt-border)] font-mono"
                        />
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <span>Background</span>
                        <input
                          type="checkbox"
                          checked={editing.style.showBackground !== false}
                          onChange={(e) =>
                            patchDrawingStyle(editing, { showBackground: e.target.checked })
                          }
                          className="accent-vt-accent"
                        />
                      </label>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="px-4 py-3 border-t border-[var(--vt-border)] flex items-center justify-between">
              <button
                type="button"
                onClick={() => saveToolDefault(editing.type, editing.style)}
                className="px-3 py-1.5 rounded-lg border border-[var(--vt-border)] hover:border-vt-accent text-[var(--vt-text)]"
              >
                Save as Tool Default
              </button>
              <button
                type="button"
                onClick={() => setEditingDrawingId(null)}
                className="px-4 py-1.5 rounded-lg bg-vt-accent text-white font-medium"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
