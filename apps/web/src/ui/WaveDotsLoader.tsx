import React from 'react';

interface WaveDotsLoaderProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const DOT_COUNT = 8;

/**
 * GPU-accelerated 3D orbital wave-dots loader matching a twin-arc
 * diamond/helix motion (solid large dots in front, subtle small dots behind).
 */
export const WaveDotsLoader: React.FC<WaveDotsLoaderProps> = ({
  size = 'md',
  className = '',
}) => {
  const dims =
    size === 'sm'
      ? { w: 72, h: 28, dot: 5.5, rx: 28, ry: 9 }
      : size === 'lg'
        ? { w: 128, h: 48, dot: 10.5, rx: 50, ry: 17 }
        : { w: 104, h: 38, dot: 8, rx: 40, ry: 13 };

  const indices = Array.from({ length: DOT_COUNT }, (_, i) => i);

  return (
    <div
      aria-hidden="true"
      style={{
        width: dims.w,
        height: dims.h,
        ['--vt-rx' as string]: `${dims.rx}px`,
        ['--vt-ry' as string]: `${dims.ry}px`,
      }}
      className={`relative flex items-center justify-center shrink-0 ${className}`}
    >
      {indices.map((i) => (
        <span
          key={`a-${i}`}
          style={{
            width: dims.dot,
            height: dims.dot,
            animationDelay: `${-(i * (1.8 / DOT_COUNT)).toFixed(3)}s`,
          }}
          className="vt-wave-dot-a absolute rounded-full bg-current will-change-transform"
        />
      ))}
      {indices.map((i) => (
        <span
          key={`b-${i}`}
          style={{
            width: dims.dot,
            height: dims.dot,
            animationDelay: `${-(i * (1.8 / DOT_COUNT) + 0.45).toFixed(3)}s`,
          }}
          className="vt-wave-dot-b absolute rounded-full bg-current will-change-transform"
        />
      ))}
    </div>
  );
};
