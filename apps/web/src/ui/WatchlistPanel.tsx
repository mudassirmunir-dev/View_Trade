import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  ExternalLink,
  FolderPlus,
  List,
  Newspaper,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { formatDateTimeInZone, type SymbolInfo } from '@view-trade/shared';
import { api } from '../api/client.js';
import { useTerminalStore } from '../store/useTerminalStore.js';

function formatPrice(val?: number): string {
  if (val === undefined || !Number.isFinite(val)) return '--';
  if (Math.abs(val) >= 1000) {
    return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (Math.abs(val) >= 1) return val.toFixed(4);
  return val.toFixed(6);
}

function formatEventTime(tsSec: number, timezone: string, hour12: boolean): string {
  return formatDateTimeInZone(tsSec, timezone || 'Asia/Karachi', hour12);
}

function formatRelativeUpcoming(diffSec: number): string {
  if (diffSec <= 60) return 'Now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `In ${mins}m`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) return `In ${hours}h ${remMins}m`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return `In ${days}d ${remHours}h`;
}

const CURRENCY_QUICK_SYMBOL: Record<string, string> = {
  USD: 'NAS100',
  EUR: 'EURUSD',
  GBP: 'GBPUSD',
  JPY: 'USDJPY',
  AUD: 'AUDUSD',
  XAU: 'XAUUSD',
};

export const WatchlistPanel: React.FC = () => {
  const watchlists = useTerminalStore((s) => s.watchlists);
  const activeWatchlistId = useTerminalStore((s) => s.activeWatchlistId);
  const activeSymbol = useTerminalStore((s) => s.symbol);
  const tickers = useTerminalStore((s) => s.tickers);
  const rightPanelTab = useTerminalStore((s) => s.rightPanelTab);
  const calendarEvents = useTerminalStore((s) => s.calendarEvents);
  const newsItems = useTerminalStore((s) => s.newsItems);
  const newsCategory = useTerminalStore((s) => s.newsCategory);
  const loadingIntel = useTerminalStore((s) => s.loadingIntel);
  const timezone = useTerminalStore((s) => s.settings.timezone || 'Asia/Karachi');
  const hour12 = useTerminalStore((s) => s.settings.timeFormat !== '24h');

  const setRightPanelTab = useTerminalStore((s) => s.setRightPanelTab);
  const fetchCalendar = useTerminalStore((s) => s.fetchCalendar);
  const fetchNews = useTerminalStore((s) => s.fetchNews);
  const setActiveWatchlistId = useTerminalStore((s) => s.setActiveWatchlistId);
  const setSymbolAndTf = useTerminalStore((s) => s.setSymbolAndTf);
  const addSymbolToWatchlist = useTerminalStore((s) => s.addSymbolToWatchlist);
  const removeWatchlistItem = useTerminalStore((s) => s.removeWatchlistItem);
  const moveWatchlistItem = useTerminalStore((s) => s.moveWatchlistItem);
  const createWatchlist = useTerminalStore((s) => s.createWatchlist);
  const deleteWatchlist = useTerminalStore((s) => s.deleteWatchlist);
  const pushToast = useTerminalStore((s) => s.pushToast);

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SymbolInfo[]>([]);
  const [addingList, setAddingList] = useState(false);
  const [newListName, setNewListName] = useState('');

  const [impactFilter, setImpactFilter] = useState<'All' | 'High' | 'Medium' | 'Low'>('All');
  const [currencyFilter, setCurrencyFilter] = useState<string>('ALL');
  const [upcomingOnly, setUpcomingOnly] = useState(false);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const timer = setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  const activeList =
    watchlists.find((w) => w.id === activeWatchlistId) ?? watchlists[0];

  const filteredEvents = useMemo(() => {
    return calendarEvents.filter((ev) => {
      if (upcomingOnly && ev.timestamp < nowSec) return false;
      if (impactFilter !== 'All' && ev.impact !== impactFilter) return false;
      if (currencyFilter !== 'ALL' && ev.country !== currencyFilter) return false;
      return true;
    });
  }, [calendarEvents, impactFilter, currencyFilter, upcomingOnly, nowSec]);

  const handleQueryChange = async (value: string) => {
    setQuery(value);
    const trimmed = value.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }
    try {
      const res = await api.searchSymbols(trimmed, 10);
      setSuggestions(res.symbols);
    } catch {
      setSuggestions([]);
    }
  };

  const handleAddSymbol = async (sym: string) => {
    try {
      await addSymbolToWatchlist(sym, activeList?.id);
      setQuery('');
      setSuggestions([]);
    } catch (err) {
      pushToast({
        title: 'Watchlist Error',
        message: err instanceof Error ? err.message : 'Unable to add symbol',
        variant: 'error',
      });
    }
  };

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    await createWatchlist(newListName.trim());
    setNewListName('');
    setAddingList(false);
  };

  return (
    <aside
      aria-label="Market Intelligence Panel"
      className="w-72 shrink-0 vt-glass border-l border-[var(--vt-border)] flex flex-col h-full overflow-hidden max-sm:absolute max-sm:right-0 max-sm:top-11 max-sm:bottom-0 max-sm:z-40"
    >
      {/* Top Tabs: Watchlist | Forex Factory | News */}
      <div className="p-1.5 border-b border-[var(--vt-border)] grid grid-cols-3 gap-1">
        <button
          type="button"
          onClick={() => setRightPanelTab('watchlist')}
          className={`h-7 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1 transition-colors ${
            rightPanelTab === 'watchlist'
              ? 'bg-vt-accent text-white shadow-sm'
              : 'text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)]'
          }`}
        >
          <List className="w-3.5 h-3.5" />
          <span>Watchlist</span>
        </button>
        <button
          type="button"
          onClick={() => setRightPanelTab('calendar')}
          className={`h-7 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1 transition-colors ${
            rightPanelTab === 'calendar'
              ? 'bg-vt-accent text-white shadow-sm'
              : 'text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)]'
          }`}
        >
          <CalendarDays className="w-3.5 h-3.5" />
          <span>FF Cal</span>
        </button>
        <button
          type="button"
          onClick={() => setRightPanelTab('news')}
          className={`h-7 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1 transition-colors ${
            rightPanelTab === 'news'
              ? 'bg-vt-accent text-white shadow-sm'
              : 'text-[var(--vt-muted)] hover:text-[var(--vt-text)] hover:bg-[var(--vt-elevated)]'
          }`}
        >
          <Newspaper className="w-3.5 h-3.5" />
          <span>News</span>
        </button>
      </div>

      {/* TAB 1: WATCHLIST */}
      {rightPanelTab === 'watchlist' && (
        <>
          <div className="p-2.5 border-b border-[var(--vt-border)] flex flex-col gap-2">
            <div className="flex items-center justify-between gap-1">
              <select
                aria-label="Select watchlist"
                value={activeList?.id ?? 'default'}
                onChange={(e) => setActiveWatchlistId(e.target.value)}
                className="flex-1 h-7 px-2 rounded-lg bg-[var(--vt-elevated)] border border-[var(--vt-border)] text-xs font-medium text-[var(--vt-text)]"
              >
                {watchlists.map((wl) => (
                  <option key={wl.id} value={wl.id}>
                    {wl.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setAddingList((v) => !v)}
                title="New Watchlist"
                className="w-7 h-7 rounded-lg border border-[var(--vt-border)] bg-[var(--vt-elevated)] flex items-center justify-center text-[var(--vt-muted)] hover:text-[var(--vt-text)]"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>

              {activeList && activeList.id !== 'default' && activeList.id !== 'macro' && (
                <button
                  type="button"
                  onClick={() => void deleteWatchlist(activeList.id)}
                  title="Delete Watchlist"
                  className="w-7 h-7 rounded-lg border border-[var(--vt-border)] bg-[var(--vt-elevated)] flex items-center justify-center text-[var(--vt-muted)] hover:text-vt-down"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {addingList && (
              <form onSubmit={handleCreateList} className="flex gap-1">
                <input
                  type="text"
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  placeholder="List name..."
                  className="flex-1 h-7 px-2 rounded-lg bg-[var(--vt-bg)] border border-[var(--vt-border)] text-xs text-[var(--vt-text)]"
                />
                <button
                  type="submit"
                  className="px-2 h-7 rounded-lg bg-vt-accent text-white text-xs font-medium"
                >
                  Add
                </button>
              </form>
            )}

            <div className="relative">
              <div className="flex gap-1">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => void handleQueryChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && query.trim()) {
                      e.preventDefault();
                      void handleAddSymbol(suggestions[0]?.symbol ?? query.trim());
                    }
                  }}
                  placeholder="Add BTCUSDT, XAUUSD, NAS100..."
                  className="flex-1 h-7 px-2 rounded-lg bg-[var(--vt-bg)]/80 border border-[var(--vt-border)] text-xs font-mono text-[var(--vt-text)] placeholder:text-[var(--vt-muted)]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (query.trim()) void handleAddSymbol(query.trim());
                  }}
                  title="Add Symbol"
                  className="w-7 h-7 rounded-lg bg-[var(--vt-elevated)] border border-[var(--vt-border)] flex items-center justify-center text-[var(--vt-text)] hover:border-vt-accent"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-8 z-30 rounded-xl vt-glass-floating max-h-48 overflow-y-auto">
                  {suggestions.map((s) => (
                    <button
                      key={s.symbol}
                      type="button"
                      onClick={() => void handleAddSymbol(s.symbol)}
                      className="w-full px-2.5 py-1.5 text-left text-xs font-mono flex items-center justify-between hover:bg-[var(--vt-elevated)]"
                    >
                      <span className="font-semibold text-[var(--vt-text)]">{s.symbol}</span>
                      <span className="text-[10px] text-[var(--vt-muted)]">
                        {s.displayName ?? `${s.baseAsset}/${s.quoteAsset}`}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="px-3 py-1.5 border-b border-[var(--vt-border)] flex items-center justify-between text-[10px] uppercase tracking-wider text-[var(--vt-muted)]">
            <span>Symbol</span>
            <span>Last / 24h</span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--vt-border)]">
            {activeList?.items.map((item, idx) => {
              const t = tickers[item.symbol];
              const isSelected = item.symbol === activeSymbol;
              const pct = t?.priceChangePercent;
              const isUp = (pct ?? 0) >= 0;

              return (
                <div
                  key={item.id}
                  onClick={() => void setSymbolAndTf(item.symbol)}
                  className={`group px-2.5 py-2 flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-vt-accent/15 border-l-2 border-l-vt-accent'
                      : 'hover:bg-[var(--vt-elevated)]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-mono font-semibold text-[var(--vt-text)] truncate">
                      {item.symbol}
                    </div>
                    <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 mt-0.5 transition-opacity">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          void moveWatchlistItem(activeList.id, item.id, -1);
                        }}
                        title="Move Up"
                        className="text-[var(--vt-muted)] hover:text-[var(--vt-text)] disabled:opacity-25"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === activeList.items.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          void moveWatchlistItem(activeList.id, item.id, 1);
                        }}
                        title="Move Down"
                        className="text-[var(--vt-muted)] hover:text-[var(--vt-text)] disabled:opacity-25"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void removeWatchlistItem(item.id);
                        }}
                        title="Remove"
                        className="text-[var(--vt-muted)] hover:text-vt-down ml-1"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div className="text-right font-mono shrink-0">
                    <div className="text-xs text-[var(--vt-text)]">
                      {formatPrice(t?.lastPrice)}
                    </div>
                    <div
                      className={`text-[11px] ${
                        pct === undefined
                          ? 'text-[var(--vt-muted)]'
                          : isUp
                            ? 'text-vt-up'
                            : 'text-vt-down'
                      }`}
                    >
                      {pct === undefined ? '--' : `${isUp ? '+' : ''}${pct.toFixed(2)}%`}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* TAB 2: FOREX FACTORY ECONOMIC CALENDAR */}
      {rightPanelTab === 'calendar' && (
        <>
          <div className="p-2.5 border-b border-[var(--vt-border)] flex flex-col gap-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold text-[var(--vt-text)]">
                Forex Factory ({timezone === 'Asia/Karachi' ? 'PKT 12h' : timezone})
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setUpcomingOnly((v) => !v)}
                  className={`px-1.5 py-0.5 rounded text-[10px] border ${
                    upcomingOnly
                      ? 'border-vt-accent bg-vt-accent/20 text-vt-accent font-semibold'
                      : 'border-[var(--vt-border)] text-[var(--vt-muted)]'
                  }`}
                >
                  Upcoming
                </button>
                <button
                  type="button"
                  onClick={() => void fetchCalendar()}
                  title="Refresh Calendar"
                  className="p-1 rounded hover:bg-[var(--vt-elevated)] text-[var(--vt-muted)] hover:text-[var(--vt-text)]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingIntel ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            <div className="flex gap-1 text-[11px]">
              {(['All', 'High', 'Medium', 'Low'] as const).map((imp) => (
                <button
                  key={imp}
                  type="button"
                  onClick={() => setImpactFilter(imp)}
                  className={`flex-1 py-1 rounded-md border ${
                    impactFilter === imp
                      ? 'border-vt-accent bg-vt-accent/20 text-vt-accent font-semibold'
                      : 'border-[var(--vt-border)] text-[var(--vt-muted)]'
                  }`}
                >
                  {imp}
                </button>
              ))}
            </div>

            <select
              aria-label="Currency filter"
              value={currencyFilter}
              onChange={(e) => setCurrencyFilter(e.target.value)}
              className="h-7 px-2 rounded-lg bg-[var(--vt-elevated)] border border-[var(--vt-border)] text-xs text-[var(--vt-text)]"
            >
              <option value="ALL">All Currencies (USD, EUR, GBP...)</option>
              <option value="USD">USD (Gold & Nasdaq Impact)</option>
              <option value="EUR">EUR</option>
              <option value="GBP">GBP</option>
              <option value="JPY">JPY</option>
              <option value="AUD">AUD</option>
              <option value="CAD">CAD</option>
            </select>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--vt-border)]">
            {filteredEvents.map((ev) => {
              const isPlayed = ev.timestamp > 0 && ev.timestamp < nowSec;
              const impactColor = isPlayed
                ? 'bg-neutral-500/10 text-[var(--vt-muted)] border-[var(--vt-border)]'
                : ev.impact === 'High'
                  ? 'bg-red-500/20 text-red-400 border-red-500/50'
                  : ev.impact === 'Medium'
                    ? 'bg-amber-500/20 text-amber-400 border-amber-500/50'
                    : 'bg-vt-accent/15 text-vt-accent border-vt-accent/40';
              const upcomingStripe = isPlayed
                ? 'opacity-45'
                : ev.impact === 'High'
                  ? 'border-l-2 border-l-red-500 bg-red-500/[0.06]'
                  : ev.impact === 'Medium'
                    ? 'border-l-2 border-l-amber-400 bg-amber-500/[0.05]'
                    : 'border-l-2 border-l-vt-accent bg-vt-accent/[0.04]';
              const quickSym = CURRENCY_QUICK_SYMBOL[ev.country] ?? 'XAUUSD';

              return (
                <div
                  key={ev.id}
                  onClick={() => void setSymbolAndTf(quickSym)}
                  title={`Click to open ${quickSym}`}
                  className={`p-2.5 hover:bg-[var(--vt-elevated)] cursor-pointer transition-colors flex flex-col gap-1 ${upcomingStripe}`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-[var(--vt-text)]">{ev.country}</span>
                      <span className={`px-1.5 py-0.2 rounded border ${impactColor}`}>
                        {ev.impact}
                      </span>
                      {isPlayed ? (
                        <span className="px-1 py-0.2 rounded bg-neutral-500/15 text-[var(--vt-muted)]">
                          Done
                        </span>
                      ) : (
                        <span className="px-1 py-0.2 rounded bg-vt-accent/20 text-vt-accent font-semibold">
                          {formatRelativeUpcoming(ev.timestamp - nowSec)}
                        </span>
                      )}
                    </div>
                    <span className="text-[var(--vt-muted)] shrink-0">
                      {formatEventTime(ev.timestamp, timezone, hour12)}
                    </span>
                  </div>

                  <div
                    className={`text-xs leading-snug ${
                      isPlayed
                        ? 'text-[var(--vt-muted)] line-through decoration-neutral-500/40'
                        : 'font-semibold text-[var(--vt-text)]'
                    }`}
                  >
                    {ev.title}
                  </div>

                  {(ev.forecast || ev.previous || ev.actual) && (
                    <div className="flex items-center gap-2.5 text-[10px] font-mono text-[var(--vt-muted)]">
                      {ev.actual && (
                        <span className="text-vt-accent font-semibold">Act: {ev.actual}</span>
                      )}
                      {ev.forecast && <span>Fcst: {ev.forecast}</span>}
                      {ev.previous && <span>Prev: {ev.previous}</span>}
                    </div>
                  )}
                </div>
              );
            })}
            {filteredEvents.length === 0 && (
              <div className="p-4 text-center text-xs text-[var(--vt-muted)]">
                No Forex Factory events match this filter.
              </div>
            )}
          </div>
        </>
      )}

      {/* TAB 3: MARKET NEWS (GOLD, NASDAQ, CRYPTO) */}
      {rightPanelTab === 'news' && (
        <>
          <div className="p-2.5 border-b border-[var(--vt-border)] flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--vt-text)]">
                Market News ({timezone === 'Asia/Karachi' ? 'PKT 12h' : timezone})
              </span>
              <button
                type="button"
                onClick={() => void fetchNews(newsCategory)}
                title="Refresh News"
                className="p-1 rounded hover:bg-[var(--vt-elevated)] text-[var(--vt-muted)] hover:text-[var(--vt-text)]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingIntel ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1 text-[11px]">
              {(['Markets', 'Gold', 'Nasdaq', 'Crypto'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => void fetchNews(cat)}
                  className={`py-1 rounded-md border ${
                    newsCategory === cat
                      ? 'border-vt-accent bg-vt-accent/20 text-vt-accent font-semibold'
                      : 'border-[var(--vt-border)] text-[var(--vt-muted)]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--vt-border)]">
            {newsItems.map((item) => {
              const ageSec = nowSec - item.timestamp;
              const isFresh = ageSec < 3 * 3600;
              const isOld = ageSec > 8 * 3600;
              return (
                <a
                  key={item.id}
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`block p-2.5 hover:bg-[var(--vt-elevated)] transition-colors ${
                    isFresh
                      ? 'border-l-2 border-l-vt-accent bg-vt-accent/[0.04]'
                      : isOld
                        ? 'opacity-55'
                        : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`text-xs leading-snug ${
                        isFresh
                          ? 'font-semibold text-[var(--vt-text)]'
                          : isOld
                            ? 'text-[var(--vt-muted)]'
                            : 'font-medium text-[var(--vt-text)]'
                      }`}
                    >
                      {item.title}
                    </span>
                    <ExternalLink className="w-3 h-3 text-[var(--vt-muted)] shrink-0 mt-0.5" />
                  </div>
                  <div className="flex items-center justify-between mt-1.5 text-[10px] font-mono text-[var(--vt-muted)]">
                    <span className="flex items-center gap-1.5">
                      <span>{item.source}</span>
                      {isFresh && (
                        <span className="px-1 rounded bg-vt-accent/20 text-vt-accent font-semibold">
                          New
                        </span>
                      )}
                    </span>
                    <span>{formatEventTime(item.timestamp, timezone, hour12)}</span>
                  </div>
                </a>
              );
            })}
            {newsItems.length === 0 && (
              <div className="p-4 text-center text-xs text-[var(--vt-muted)]">
                {loadingIntel ? 'Loading headlines...' : 'No news items available.'}
              </div>
            )}
          </div>
        </>
      )}
    </aside>
  );
};
