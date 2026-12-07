import React, { useEffect } from 'react';
import { TIMEFRAMES } from '@view-trade/shared';
import { ChartContainer } from './chart/ChartContainer.js';
import { useTerminalStore } from './store/useTerminalStore.js';
import { AlertToasts } from './ui/AlertToasts.js';
import { AlertsModal } from './ui/AlertsModal.js';
import { DrawingToolbar } from './ui/DrawingToolbar.js';
import { IndicatorsModal } from './ui/IndicatorsModal.js';
import { LayoutsModal } from './ui/LayoutsModal.js';
import { SettingsDrawer } from './ui/SettingsDrawer.js';
import { StartupSplash } from './ui/StartupSplash.js';
import { SymbolSearchModal } from './ui/SymbolSearchModal.js';
import { TopBar } from './ui/TopBar.js';
import { WatchlistPanel } from './ui/WatchlistPanel.js';

export const App: React.FC = () => {
  const init = useTerminalStore((s) => s.init);
  const dispose = useTerminalStore((s) => s.dispose);
  const theme = useTerminalStore((s) => s.settings.theme);
  const liquidGlass = useTerminalStore((s) => s.settings.liquidGlass);
  const showWatchlist = useTerminalStore((s) => s.showWatchlist);
  const showDrawingBar = useTerminalStore((s) => s.showDrawingBar);

  useEffect(() => {
    void init();
    return () => dispose();
  }, [init, dispose]);

  // Sync theme & liquid glass class on document root
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.remove('dark', 'theme-dark');
      root.classList.add('theme-light');
    } else {
      root.classList.remove('theme-light');
      root.classList.add('dark', 'theme-dark');
    }
    if (liquidGlass) {
      root.classList.remove('no-glass');
    } else {
      root.classList.add('no-glass');
    }
  }, [theme, liquidGlass]);

  // Global keyboard shortcuts (FR-45)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if (e.key === 'Escape') {
        useTerminalStore.getState().closeAllModals();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        useTerminalStore.getState().setPanel('showSymbolSearch', true);
        return;
      }

      if (isInput) return;

      if (e.key === '/') {
        e.preventDefault();
        useTerminalStore.getState().setPanel('showSymbolSearch', true);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        useTerminalStore.getState().undoDrawing();
        return;
      }

      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))
      ) {
        e.preventDefault();
        useTerminalStore.getState().redoDrawing();
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        const state = useTerminalStore.getState();
        if (state.selectedDrawingId) {
          e.preventDefault();
          state.deleteSelectedDrawing();
        }
        return;
      }

      // 1-6 timeframe shortcuts
      const num = Number(e.key);
      if (!e.ctrlKey && !e.metaKey && !e.altKey && num >= 1 && num <= TIMEFRAMES.length) {
        const tf = TIMEFRAMES[num - 1];
        if (tf) {
          const state = useTerminalStore.getState();
          void state.setSymbolAndTf(state.symbol, tf);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[var(--vt-bg)] text-[var(--vt-text)]">
      <TopBar />

      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {showDrawingBar && <DrawingToolbar />}
        <main className="flex-1 min-w-0 h-full relative">
          <ChartContainer />
        </main>
        {showWatchlist && <WatchlistPanel />}
      </div>

      {/* Overlays & Modals */}
      <StartupSplash />
      <SymbolSearchModal />
      <IndicatorsModal />
      <SettingsDrawer />
      <LayoutsModal />
      <AlertsModal />
      <AlertToasts />
    </div>
  );
};
