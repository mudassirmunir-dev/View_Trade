import React from 'react';
import type { ChartType, DrawingType } from '@view-trade/shared';

interface ToolIconProps {
  type: DrawingType | 'select';
  className?: string;
}

export const ToolIcon: React.FC<ToolIconProps> = ({ type, className = 'w-4 h-4' }) => {
  const cls = `shrink-0 ${className}`;
  switch (type) {
    case 'select':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={cls}>
          <path d="M5 3.5v12.5l3.3-3.3 2.4 4.3 1.8-.9-2.4-4.3h4.6L5 3.5z" strokeLinejoin="round" />
        </svg>
      );
    case 'trendline':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={cls}>
          <line x1="4.5" y1="15.5" x2="15.5" y2="4.5" strokeLinecap="round" />
          <circle cx="4.5" cy="15.5" r="2" fill="currentColor" />
          <circle cx="15.5" cy="4.5" r="2" fill="currentColor" />
        </svg>
      );
    case 'ray':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={cls}>
          <line x1="4.5" y1="15.5" x2="17" y2="3" strokeLinecap="round" />
          <circle cx="4.5" cy="15.5" r="2" fill="currentColor" />
          <circle cx="12" cy="8" r="1.5" fill="currentColor" />
        </svg>
      );
    case 'extended_line':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={cls}>
          <line x1="2.5" y1="17.5" x2="17.5" y2="2.5" strokeLinecap="round" />
          <circle cx="7" cy="13" r="1.7" fill="currentColor" />
          <circle cx="13" cy="7" r="1.7" fill="currentColor" />
        </svg>
      );
    case 'hline':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={cls}>
          <line x1="2.5" y1="10" x2="17.5" y2="10" strokeLinecap="round" />
          <circle cx="10" cy="10" r="2" fill="currentColor" />
        </svg>
      );
    case 'hray':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={cls}>
          <line x1="5" y1="10" x2="17.5" y2="10" strokeLinecap="round" />
          <circle cx="5" cy="10" r="2" fill="currentColor" />
        </svg>
      );
    case 'vline':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={cls}>
          <line x1="10" y1="2.5" x2="10" y2="17.5" strokeLinecap="round" />
          <circle cx="10" cy="10" r="2" fill="currentColor" />
        </svg>
      );
    case 'cross_line':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={cls}>
          <line x1="2.5" y1="10" x2="17.5" y2="10" strokeLinecap="round" />
          <line x1="10" y1="2.5" x2="10" y2="17.5" strokeLinecap="round" />
          <circle cx="10" cy="10" r="1.8" fill="currentColor" />
        </svg>
      );
    case 'parallel_channel':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={cls}>
          <line x1="3" y1="12" x2="15" y2="4" strokeLinecap="round" />
          <line x1="5" y1="16" x2="17" y2="8" strokeLinecap="round" />
          <line x1="4" y1="14" x2="16" y2="6" strokeDasharray="2 2" strokeOpacity="0.65" />
          <circle cx="5" cy="16" r="1.4" fill="currentColor" />
          <circle cx="15" cy="4" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'arrow':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={cls}>
          <line x1="4" y1="16" x2="15.5" y2="4.5" strokeLinecap="round" />
          <path d="M10.5 4.5h5v5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'fibonacci':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={cls}>
          <line x1="3" y1="4.5" x2="17" y2="4.5" strokeLinecap="round" />
          <line x1="3" y1="8.5" x2="17" y2="8.5" strokeDasharray="2.5 2" strokeLinecap="round" />
          <line x1="3" y1="12.5" x2="17" y2="12.5" strokeDasharray="2.5 2" strokeLinecap="round" />
          <line x1="3" y1="16" x2="17" y2="16" strokeLinecap="round" />
          <circle cx="5" cy="4.5" r="1.4" fill="currentColor" />
          <circle cx="15" cy="16" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'rectangle':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={cls}>
          <rect x="3.5" y="5" width="13" height="10" rx="1" fill="currentColor" fillOpacity="0.16" />
          <circle cx="3.5" cy="5" r="1.4" fill="currentColor" />
          <circle cx="16.5" cy="15" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'ellipse':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={cls}>
          <ellipse cx="10" cy="10" rx="7" ry="5" fill="currentColor" fillOpacity="0.16" />
          <circle cx="3" cy="10" r="1.3" fill="currentColor" />
          <circle cx="17" cy="10" r="1.3" fill="currentColor" />
        </svg>
      );
    case 'triangle':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={cls}>
          <path d="M10 4L16.5 15.5H3.5L10 4z" fill="currentColor" fillOpacity="0.16" strokeLinejoin="round" />
          <circle cx="10" cy="4" r="1.3" fill="currentColor" />
          <circle cx="3.5" cy="15.5" r="1.3" fill="currentColor" />
          <circle cx="16.5" cy="15.5" r="1.3" fill="currentColor" />
        </svg>
      );
    case 'brush':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={cls}>
          <path d="M3.5 14.5c2-4 5-1 7-5s4-5 6-4" strokeLinecap="round" />
          <path d="M14 3.5l2.5 2.5-4.5 4.5-2.5-2.5L14 3.5z" strokeLinejoin="round" />
        </svg>
      );
    case 'highlighter':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={cls}>
          <path d="M3 16h14" strokeWidth="3" strokeOpacity="0.4" strokeLinecap="round" />
          <path d="M12.5 3.5l4 4-6.5 6.5H6v-4l6.5-6.5z" strokeLinejoin="round" />
        </svg>
      );
    case 'text':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls}>
          <path d="M4.5 5h11M10 5v10.5M7.5 15.5h5" strokeLinecap="round" />
        </svg>
      );
    case 'callout':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={cls}>
          <path d="M4 4.5h12a1 1 0 011 1v7a1 1 0 01-1 1H9l-4 3v-3H4a1 1 0 01-1-1v-7a1 1 0 011-1z" strokeLinejoin="round" />
          <line x1="6.5" y1="8.5" x2="13.5" y2="8.5" strokeLinecap="round" />
        </svg>
      );
    case 'price_label':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={cls}>
          <path d="M3 10l4-4h9.5a1 1 0 011 1v6a1 1 0 01-1 1H7l-4-4z" fill="currentColor" fillOpacity="0.16" strokeLinejoin="round" />
          <circle cx="8" cy="10" r="1.1" fill="currentColor" />
        </svg>
      );
    case 'long_position':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={cls}>
          <rect x="3" y="3.5" width="14" height="6.5" rx="0.8" fill="#26a69a" fillOpacity="0.45" stroke="#26a69a" strokeWidth="1.1" />
          <rect x="3" y="10" width="14" height="6.5" rx="0.8" fill="#ef5350" fillOpacity="0.45" stroke="#ef5350" strokeWidth="1.1" />
          <line x1="2.5" y1="10" x2="17.5" y2="10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="4.5" cy="10" r="1.3" fill="currentColor" />
        </svg>
      );
    case 'short_position':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={cls}>
          <rect x="3" y="3.5" width="14" height="6.5" rx="0.8" fill="#ef5350" fillOpacity="0.45" stroke="#ef5350" strokeWidth="1.1" />
          <rect x="3" y="10" width="14" height="6.5" rx="0.8" fill="#26a69a" fillOpacity="0.45" stroke="#26a69a" strokeWidth="1.1" />
          <line x1="2.5" y1="10" x2="17.5" y2="10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="4.5" cy="10" r="1.3" fill="currentColor" />
        </svg>
      );
    case 'measure':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" className={cls}>
          <g transform="rotate(-32 10 10)">
            <rect x="2.5" y="6.5" width="15" height="7" rx="1" fill="currentColor" fillOpacity="0.12" />
            <path d="M6 6.5v2.5M10 6.5v3.2M14 6.5v2.5" strokeLinecap="round" />
          </g>
        </svg>
      );
  }
};

export const ChartTypeIcon: React.FC<{ type: ChartType; className?: string }> = ({
  type,
  className = 'w-4 h-4',
}) => {
  const cls = `shrink-0 ${className}`;
  switch (type) {
    case 'candles':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" className={cls}>
          <line x1="6" y1="3" x2="6" y2="17" strokeLinecap="round" />
          <rect x="4" y="6" width="4" height="7" rx="0.6" fill="#26a69a" stroke="#26a69a" />
          <line x1="14" y1="4" x2="14" y2="16" strokeLinecap="round" />
          <rect x="12" y="7" width="4" height="6" rx="0.6" fill="#ef5350" stroke="#ef5350" />
        </svg>
      );
    case 'hollow':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" className={cls}>
          <line x1="6" y1="3" x2="6" y2="6" stroke="#26a69a" strokeLinecap="round" />
          <line x1="6" y1="13" x2="6" y2="17" stroke="#26a69a" strokeLinecap="round" />
          <rect x="4" y="6" width="4" height="7" rx="0.6" stroke="#26a69a" />
          <line x1="14" y1="4" x2="14" y2="16" stroke="#ef5350" strokeLinecap="round" />
          <rect x="12" y="7" width="4" height="6" rx="0.6" fill="#ef5350" stroke="#ef5350" />
        </svg>
      );
    case 'bars':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={cls}>
          <path d="M6 4v12M3.5 12H6M6 7h2.5" strokeLinecap="round" />
          <path d="M14 5v11M11.5 8H14M14 13h2.5" strokeLinecap="round" />
        </svg>
      );
    case 'line':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls}>
          <path d="M2.5 14l4.5-5 4 3 6.5-7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'area':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={cls}>
          <path
            d="M2.5 14l4.5-5 4 3 6.5-7V16.5h-15V14z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="none"
          />
          <path d="M2.5 14l4.5-5 4 3 6.5-7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'heikin-ashi':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" className={cls}>
          <line x1="5" y1="7" x2="5" y2="17" stroke="#26a69a" strokeLinecap="round" />
          <rect x="3.5" y="10" width="3" height="5" fill="#26a69a" stroke="#26a69a" />
          <line x1="10" y1="4" x2="10" y2="14" stroke="#26a69a" strokeLinecap="round" />
          <rect x="8.5" y="6.5" width="3" height="5.5" fill="#26a69a" stroke="#26a69a" />
          <line x1="15" y1="3" x2="15" y2="11" stroke="#26a69a" strokeLinecap="round" />
          <rect x="13.5" y="4.5" width="3" height="4.5" fill="#26a69a" stroke="#26a69a" />
        </svg>
      );
  }
};
