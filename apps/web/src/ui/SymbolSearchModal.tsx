import React, { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { SymbolInfo } from '@view-trade/shared';
import { api } from '../api/client.js';
import { useTerminalStore } from '../store/useTerminalStore.js';

export const SymbolSearchModal: React.FC = () => {
  const open = useTerminalStore((s) => s.showSymbolSearch);
  const setPanel = useTerminalStore((s) => s.setPanel);
  const setSymbolAndTf = useTerminalStore((s) => s.setSymbolAndTf);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SymbolInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setError(null);
    setHighlightIdx(0);
    setTimeout(() => inputRef.current?.focus(), 20);

    setLoading(true);
    api
      .searchSymbols('', 40)
      .then((res) => {
        setResults(res.symbols);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Search failed');
        setLoading(false);
      });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handle = setTimeout(() => {
      setLoading(true);
      setError(null);
      api
        .searchSymbols(query, 40)
        .then((res) => {
          setResults(res.symbols);
          setHighlightIdx(0);
          setLoading(false);
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : 'Search failed');
          setLoading(false);
        });
    }, 150);
    return () => clearTimeout(handle);
  }, [open, query]);

  if (!open) return null;

  const selectSymbol = async (sym: string) => {
    const clean = sym.trim().toUpperCase();
    if (!clean) return;
    setPanel('showSymbolSearch', false);
    await setSymbolAndTf(clean);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 bg-black/70 backdrop-blur-xs p-3"
      onClick={() => setPanel('showSymbolSearch', false)}
    >
      <div
        className="w-full max-w-lg rounded-2xl vt-glass-floating overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-3 py-2.5 border-b border-[var(--vt-border)]">
          <Search className="w-4 h-4 text-[var(--vt-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setHighlightIdx((i) => Math.min(i + 1, Math.max(0, results.length - 1)));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setHighlightIdx((i) => Math.max(i - 1, 0));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                const picked = results[highlightIdx]?.symbol ?? query.trim().toUpperCase();
                if (picked) void selectSymbol(picked);
              }
            }}
            placeholder="Type symbol (e.g. BTCUSDT, ETHUSDT, SOL)..."
            className="flex-1 bg-transparent text-sm font-mono text-[var(--vt-text)] placeholder:text-[var(--vt-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setPanel('showSymbolSearch', false)}
            className="p-1 text-[var(--vt-muted)] hover:text-[var(--vt-text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-[var(--vt-border)]/50">
          {loading && (
            <div className="p-4 text-center text-xs text-[var(--vt-muted)]">
              Searching Binance Spot symbols...
            </div>
          )}

          {error && (
            <div className="p-4 text-center text-xs text-vt-down">{error}</div>
          )}

          {!loading && !error && results.length === 0 && (
            <div className="p-4 text-center text-xs text-[var(--vt-muted)]">
              No matching Binance Spot symbols found for "{query}".
            </div>
          )}

          {!loading &&
            results.map((item, idx) => (
              <button
                key={item.symbol}
                type="button"
                onClick={() => void selectSymbol(item.symbol)}
                className={`w-full px-3.5 py-2 flex items-center justify-between text-left transition-colors ${
                  idx === highlightIdx
                    ? 'bg-vt-accent/15'
                    : 'hover:bg-[var(--vt-elevated)]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-semibold text-[var(--vt-text)]">
                    {item.symbol}
                  </span>
                  <span className="text-[11px] text-[var(--vt-muted)] truncate max-w-[200px]">
                    {item.displayName ?? `${item.baseAsset} / ${item.quoteAsset}`}
                  </span>
                </div>
                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[var(--vt-elevated)] text-[var(--vt-muted)] border border-[var(--vt-border)]">
                  {item.category ?? item.provider}
                </span>
              </button>
            ))}
        </div>
      </div>
    </div>
  );
};
