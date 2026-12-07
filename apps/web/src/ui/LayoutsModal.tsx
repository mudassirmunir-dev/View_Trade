import React, { useState } from 'react';
import { BookmarkPlus, FolderOpen, Trash2, X } from 'lucide-react';
import { useTerminalStore } from '../store/useTerminalStore.js';

export const LayoutsModal: React.FC = () => {
  const open = useTerminalStore((s) => s.showLayouts);
  const layouts = useTerminalStore((s) => s.layouts);
  const symbol = useTerminalStore((s) => s.symbol);
  const tf = useTerminalStore((s) => s.tf);
  const setPanel = useTerminalStore((s) => s.setPanel);
  const saveCurrentLayout = useTerminalStore((s) => s.saveCurrentLayout);
  const loadLayout = useTerminalStore((s) => s.loadLayout);
  const deleteLayout = useTerminalStore((s) => s.deleteLayout);

  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await saveCurrentLayout(name.trim());
      setName('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
      onClick={() => setPanel('showLayouts', false)}
    >
      <div
        className="w-full max-w-md rounded-2xl vt-glass-floating overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--vt-border)] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--vt-text)]">
            Saved Chart Layouts
          </h2>
          <button
            type="button"
            onClick={() => setPanel('showLayouts', false)}
            className="text-[var(--vt-muted)] hover:text-[var(--vt-text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 flex flex-col gap-4">
          <form onSubmit={handleSave} className="flex gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={`Save current (${symbol} ${tf}) as...`}
              className="flex-1 h-8 px-2.5 rounded bg-[var(--vt-bg)] border border-[var(--vt-border)] text-xs text-[var(--vt-text)] placeholder:text-[var(--vt-muted)]"
            />
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="flex items-center gap-1 h-8 px-3 rounded bg-vt-accent text-white text-xs font-medium disabled:opacity-50"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              Save
            </button>
          </form>

          <div className="max-h-72 overflow-y-auto flex flex-col gap-1.5">
            {layouts.length === 0 && (
              <div className="p-4 text-center text-xs text-[var(--vt-muted)] border border-[var(--vt-border)] rounded">
                No saved layouts yet. Save your active symbol, timeframe, indicators, and drawings above.
              </div>
            )}

            {layouts.map((layout) => (
              <div
                key={layout.id}
                className="p-2.5 rounded border border-[var(--vt-border)] bg-[var(--vt-bg)] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--vt-text)] truncate">
                    {layout.name}
                  </div>
                  <div className="text-[11px] font-mono text-[var(--vt-muted)]">
                    {layout.symbol} • {layout.tf} •{' '}
                    {layout.config.indicators.filter((i) => i.enabled).length} indicators
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void loadLayout(layout)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--vt-elevated)] border border-[var(--vt-border)] hover:border-vt-accent text-xs text-[var(--vt-text)]"
                  >
                    <FolderOpen className="w-3 h-3" />
                    Load
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteLayout(layout.id)}
                    title="Delete Layout"
                    className="p-1.5 text-[var(--vt-muted)] hover:text-vt-down"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
