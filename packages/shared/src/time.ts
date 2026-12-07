import { TIMEFRAME_SECONDS, type Timeframe } from './types.js';

/**
 * Maps any UTC seconds timestamp to the canonical bucket open timestamp for `tf`.
 */
export function alignTimestampToTimeframe(utcSec: number, tf: Timeframe): number {
  const d = new Date(utcSec * 1000);
  switch (tf) {
    case '1d':
      return Math.floor(
        Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 1000,
      );
    case '1w': {
      const daysSinceMonday = (d.getUTCDay() + 6) % 7;
      return Math.floor(
        Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - daysSinceMonday) /
          1000,
      );
    }
    case '1M':
      return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000);
    case '1y':
      return Math.floor(Date.UTC(d.getUTCFullYear(), 0, 1) / 1000);
    default: {
      const sec = TIMEFRAME_SECONDS[tf];
      return Math.floor(utcSec / sec) * sec;
    }
  }
}

/**
 * Returns remaining seconds until the current candle closes for `tf`.
 */
export function getCandleCloseRemainingSeconds(
  tf: Timeframe,
  nowMs = Date.now(),
): number {
  const nowSec = Math.floor(nowMs / 1000);
  const d = new Date(nowMs);
  let nextCloseSec: number;

  switch (tf) {
    case '1d':
      nextCloseSec = Math.floor(
        Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1) / 1000,
      );
      break;
    case '1w': {
      const daysSinceMonday = (d.getUTCDay() + 6) % 7;
      nextCloseSec = Math.floor(
        Date.UTC(
          d.getUTCFullYear(),
          d.getUTCMonth(),
          d.getUTCDate() - daysSinceMonday + 7,
        ) / 1000,
      );
      break;
    }
    case '1M':
      nextCloseSec = Math.floor(
        Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 1000,
      );
      break;
    case '1y':
      nextCloseSec = Math.floor(Date.UTC(d.getUTCFullYear() + 1, 0, 1) / 1000);
      break;
    default: {
      const sec = TIMEFRAME_SECONDS[tf];
      nextCloseSec = (Math.floor(nowSec / sec) + 1) * sec;
      break;
    }
  }

  return Math.max(0, nextCloseSec - nowSec);
}

export function formatCountdown(remainingSec: number): string {
  const total = Math.max(0, Math.floor(remainingSec));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  if (days > 0) {
    return `${days}d ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }
  if (hours > 0) {
    return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatDateTimeInZone(
  utcSec: number,
  timezone = 'Asia/Karachi',
  hour12 = true,
): string {
  if (!utcSec || !Number.isFinite(utcSec)) return '--';
  const tz = timezone === 'local' ? undefined : timezone;
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12,
    }).format(new Date(utcSec * 1000));
  } catch {
    return new Date(utcSec * 1000).toLocaleString('en-US', { hour12 });
  }
}
