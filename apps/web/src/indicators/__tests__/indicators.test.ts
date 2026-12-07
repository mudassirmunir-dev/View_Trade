import { describe, expect, it } from 'vitest';
import type { Candle } from '@view-trade/shared';
import {
  calculateATR,
  calculateBollingerBands,
  calculateEMA,
  calculateMACD,
  calculateRSI,
  calculateSMA,
  calculateVWAP,
  toHeikinAshi,
} from '../calculations.js';

function makeCandles(closes: number[], startTime = 1700000000, step = 3600): Candle[] {
  return closes.map((close, idx) => ({
    time: startTime + idx * step,
    open: close - 0.5,
    high: close + 1,
    low: close - 1,
    close,
    volume: 100 + idx * 10,
  }));
}

describe('Technical Indicators', () => {
  it('computes SMA accurately', () => {
    const candles = makeCandles([10, 20, 30, 40, 50]);
    const sma = calculateSMA(candles, 3);
    expect(sma).toEqual([
      { time: candles[2]!.time, value: 20 },
      { time: candles[3]!.time, value: 30 },
      { time: candles[4]!.time, value: 40 },
    ]);
  });

  it('computes EMA seeded by SMA accurately', () => {
    const candles = makeCandles([10, 20, 30, 40, 50]);
    const ema = calculateEMA(candles, 3);
    // Initial SMA(3) = 20, k = 2/(3+1) = 0.5
    // next: (40 - 20)*0.5 + 20 = 30
    // next: (50 - 30)*0.5 + 30 = 40
    expect(ema).toHaveLength(3);
    expect(ema[0]!.value).toBeCloseTo(20, 6);
    expect(ema[1]!.value).toBeCloseTo(30, 6);
    expect(ema[2]!.value).toBeCloseTo(40, 6);
  });

  it('matches standard Wilder RSI reference series within 0.05', () => {
    // Classic Wilder 14-period RSI textbook dataset
    const closes = [
      44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.10, 45.42, 45.84, 46.08,
      45.89, 46.03, 45.61, 46.28, 46.28, 46.00, 46.03, 46.41, 46.22, 45.64,
    ];
    const candles = makeCandles(closes);
    const rsi = calculateRSI(candles, 14);
    expect(rsi).toHaveLength(closes.length - 14);
    // Reference Wilder RSI values: first = 70.46, second = 66.25, third = 66.48
    expect(rsi[0]!.value).toBeCloseTo(70.46, 1);
    expect(rsi[1]!.value).toBeCloseTo(66.25, 1);
    expect(rsi[2]!.value).toBeCloseTo(66.48, 1);
  });

  it('computes MACD, signal, and histogram', () => {
    const closes = Array.from({ length: 40 }, (_, i) => 100 + Math.sin(i / 3) * 5 + i * 0.4);
    const candles = makeCandles(closes);
    const macd = calculateMACD(candles, 12, 26, 9);
    expect(macd.length).toBe(40 - 26 + 1 - 9 + 1);
    const last = macd[macd.length - 1]!;
    expect(last.histogram).toBeCloseTo(last.macd - last.signal, 8);
  });

  it('computes Bollinger Bands symmetrically around SMA', () => {
    const candles = makeCandles([10, 12, 14, 16, 18, 20]);
    const bb = calculateBollingerBands(candles, 4, 2);
    expect(bb).toHaveLength(3);
    for (const pt of bb) {
      expect(pt.upper - pt.middle).toBeCloseTo(pt.middle - pt.lower, 8);
      expect(pt.upper).toBeGreaterThan(pt.middle);
    }
  });

  it('resets VWAP across UTC day boundaries', () => {
    const day1 = 1700006400; // 2023-11-15T00:00:00Z
    const day2 = day1 + 86400;
    const candles: Candle[] = [
      { time: day1, open: 100, high: 102, low: 98, close: 100, volume: 10 },
      { time: day1 + 3600, open: 110, high: 112, low: 108, close: 110, volume: 10 },
      { time: day2, open: 200, high: 203, low: 197, close: 200, volume: 5 },
    ];
    const vwap = calculateVWAP(candles);
    expect(vwap[0]!.value).toBeCloseTo(100, 6);
    expect(vwap[1]!.value).toBeCloseTo(105, 6);
    expect(vwap[2]!.value).toBeCloseTo(200, 6);
  });

  it('computes ATR and Heikin Ashi cleanly', () => {
    const candles = makeCandles(Array.from({ length: 20 }, (_, i) => 50 + i));
    const atr = calculateATR(candles, 14);
    expect(atr.length).toBe(20 - 14);
    expect(atr[0]!.value).toBeGreaterThan(0);

    const ha = toHeikinAshi(candles);
    expect(ha).toHaveLength(20);
    expect(ha[0]!.close).toBeCloseTo((candles[0]!.open + candles[0]!.high + candles[0]!.low + candles[0]!.close) / 4, 8);
  });
});
