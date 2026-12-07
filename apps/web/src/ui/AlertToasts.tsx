import React from 'react';
import { AlertCircle, BellRing, Info, X } from 'lucide-react';
import { useTerminalStore } from '../store/useTerminalStore.js';

export const AlertToasts: React.FC = () => {
  const toasts = useTerminalStore((s) => s.toasts);
  const dismissToast = useTerminalStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto p-3 rounded-xl border vt-glass-floating flex items-start gap-2.5 ${
            t.variant === 'alert'
              ? 'border-amber-500/70'
              : t.variant === 'error'
                ? 'border-vt-down/70'
                : 'border-vt-accent/70'
          }`}
        >
          {t.variant === 'alert' ? (
            <BellRing className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          ) : t.variant === 'error' ? (
            <AlertCircle className="w-4 h-4 text-vt-down shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-vt-accent shrink-0 mt-0.5" />
          )}

          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-[var(--vt-text)]">
              {t.title}
            </div>
            <div className="text-[11px] text-[var(--vt-muted)] break-words">
              {t.message}
            </div>
          </div>

          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            className="text-[var(--vt-muted)] hover:text-[var(--vt-text)]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
