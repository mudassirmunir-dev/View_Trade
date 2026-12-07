import { describe, expect, it } from 'vitest';
import {
  alignTimestampToTimeframe,
  formatCountdown,
  getCandleCloseRemainingSeconds,
} from '@view-trade/shared';

describe('Timeframe alignment and candle countdown', () => {
  it('aligns unaligned quote timestamps to canonical period opens', () => {
    // 2026-12-07T15:12:09Z (Monday)
    const ts = Math.floor(Date.UTC(2026, 11, 7, 15, 12, 9) / 1000);
    expect(alignTimestampToTimeframe(ts, '15m')).toBe(
      Math.floor(Date.UTC(2026, 11, 7, 15, 0, 0) / 1000),
    );
    expect(alignTimestampToTimeframe(ts, '1h')).toBe(
      Math.floor(Date.UTC(2026, 11, 7, 15, 0, 0) / 1000),
    );
    expect(alignTimestampToTimeframe(ts, '4h')).toBe(
      Math.floor(Date.UTC(2026, 11, 7, 12, 0, 0) / 1000),
    );
    expect(alignTimestampToTimeframe(ts, '1d')).toBe(
      Math.floor(Date.UTC(2026, 11, 7, 0, 0, 0) / 1000),
    );
    expect(alignTimestampToTimeframe(ts, '1w')).toBe(
      Math.floor(Date.UTC(2026, 11, 7, 0, 0, 0) / 1000),
    );
    expect(alignTimestampToTimeframe(ts, '1M')).toBe(
      Math.floor(Date.UTC(2026, 11, 1, 0, 0, 0) / 1000),
    );
    expect(alignTimestampToTimeframe(ts, '1y')).toBe(
      Math.floor(Date.UTC(2026, 0, 1, 0, 0, 0) / 1000),
    );
  });

  it('computes and formats remaining time until candle close', () => {
    const nowMs = Date.UTC(2026, 11, 7, 15, 12, 10);
    expect(getCandleCloseRemainingSeconds('15m', nowMs)).toBe(170);
    expect(formatCountdown(170)).toBe('02:50');
    expect(getCandleCloseRemainingSeconds('1h', nowMs)).toBe(47 * 60 + 50);
    expect(formatCountdown(47 * 60 + 50)).toBe('47:50');
    expect(formatCountdown(3665)).toBe('01:01:05');
  });
});
