import React, { useEffect, useState } from 'react';
import { useTerminalStore } from '../store/useTerminalStore.js';
import { WaveDotsLoader } from './WaveDotsLoader.js';

export const StartupSplash: React.FC = () => {
  const theme = useTerminalStore((s) => s.settings.theme);
  const isLight = theme === 'light';

  const [fading, setFading] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFading(true), 1650);
    const hideTimer = setTimeout(() => setHidden(true), 2150);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        setFading(true);
        setTimeout(() => setHidden(true), 250);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  if (hidden) return null;

  const dismiss = () => {
    setFading(true);
    setTimeout(() => setHidden(true), 250);
  };

  return (
    <div
      onClick={dismiss}
      role="status"
      aria-label="Loading View Trade"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center backdrop-blur-2xl transition-all duration-500 ease-out cursor-pointer ${
        isLight
          ? 'bg-white/[0.94] text-slate-900'
          : 'bg-[#040508]/[0.94] text-white'
      } ${
        fading ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Breathing ambient glass glow */}
      <div
        className={`vt-anim-glow pointer-events-none absolute w-[420px] h-[200px] rounded-full blur-3xl ${
          isLight ? 'bg-slate-900/[0.06]' : 'bg-white/[0.08]'
        }`}
      />

      <div className="relative flex flex-col items-center gap-5 px-6">
        {/* Transparent VT Logo + VIEW TRADE Wordmark (theme-inverted so always crisp on light & dark) */}
        <div className="vt-anim-logo relative w-72 sm:w-96 select-none">
          <img
            src="/vt-logo.png"
            alt="View Trade"
            className={`w-full h-auto object-contain block ${
              isLight ? 'brightness-0' : ''
            }`}
          />
          <div
            aria-hidden="true"
            style={{
              maskImage: 'url(/vt-logo.png)',
              WebkitMaskImage: 'url(/vt-logo.png)',
              maskSize: 'contain',
              WebkitMaskSize: 'contain',
              maskRepeat: 'no-repeat',
              WebkitMaskRepeat: 'no-repeat',
              maskPosition: 'center',
              WebkitMaskPosition: 'center',
            }}
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div className="vt-anim-sheen h-full w-1/2 bg-gradient-to-r from-transparent via-vt-accent/80 to-transparent" />
          </div>
        </div>

        {/* Twin-arc 3D orbital wave-dots loader */}
        <WaveDotsLoader
          size="md"
          className={isLight ? 'text-slate-900' : 'text-white'}
        />
      </div>
    </div>
  );
};
