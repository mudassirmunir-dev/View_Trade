import type { Candle } from '@view-trade/shared';

export interface IndicatorPoint {
  time: number;
  value: number;
}

export interface MacdPoint {
  time: number;
  macd: number;
  signal: number;
  histogram: number;
}

export interface BollingerPoint {
  time: number;
  upper: number;
  middle: number;
  lower: number;
}

/**
 * Simple Moving Average over candle closes.
 */
export function calculateSMA(candles: readonly Candle[], length: number): IndicatorPoint[] {
  if (length <= 0 || candles.length < length) return [];
  const result: IndicatorPoint[] = [];
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i]!.close;
    if (i >= length) {
      sum -= candles[i - length]!.close;
    }
    if (i >= length - 1) {
      result.push({
        time: candles[i]!.time,
        value: sum / length,
      });
    }
  }
  return result;
}

/**
 * Exponential Moving Average seeded by initial SMA of first `length` closes.
 */
export function calculateEMA(candles: readonly Candle[], length: number): IndicatorPoint[] {
  if (length <= 0 || candles.length < length) return [];
  const result: IndicatorPoint[] = [];
  const k = 2 / (length + 1);

  let sum = 0;
  for (let i = 0; i < length; i++) {
    sum += candles[i]!.close;
  }
  let ema = sum / length;
  result.push({ time: candles[length - 1]!.time, value: ema });

  for (let i = length; i < candles.length; i++) {
    ema = (candles[i]!.close - ema) * k + ema;
    result.push({ time: candles[i]!.time, value: ema });
  }
  return result;
}

/**
 * Wilder's Relative Strength Index (RSI).
 * Matches standard Trading/Binance RSI calculation.
 */
export function calculateRSI(candles: readonly Candle[], length = 14): IndicatorPoint[] {
  if (length <= 0 || candles.length <= length) return [];
  const result: IndicatorPoint[] = [];

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= length; i++) {
    const diff = candles[i]!.close - candles[i - 1]!.close;
    if (diff >= 0) gainSum += diff;
    else lossSum += -diff;
  }

  let avgGain = gainSum / length;
  let avgLoss = lossSum / length;

  const computeRsi = (ag: number, al: number): number => {
    if (al === 0) return ag === 0 ? 50 : 100;
    if (ag === 0) return 0;
    const rs = ag / al;
    return 100 - 100 / (1 + rs);
  };

  result.push({
    time: candles[length]!.time,
    value: computeRsi(avgGain, avgLoss),
  });

  for (let i = length + 1; i < candles.length; i++) {
    const diff = candles[i]!.close - candles[i - 1]!.close;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;

    avgGain = (avgGain * (length - 1) + gain) / length;
    avgLoss = (avgLoss * (length - 1) + loss) / length;

    result.push({
      time: candles[i]!.time,
      value: computeRsi(avgGain, avgLoss),
    });
  }

  return result;
}

/**
 * MACD (fast EMA - slow EMA, signal EMA of MACD, histogram).
 */
export function calculateMACD(
  candles: readonly Candle[],
  fast = 12,
  slow = 26,
  signalPeriod = 9,
): MacdPoint[] {
  if (fast <= 0 || slow <= 0 || signalPeriod <= 0 || candles.length < slow) {
    return [];
  }
  const fastEma = calculateEMA(candles, fast);
  const slowEma = calculateEMA(candles, slow);

  const fastMap = new Map<number, number>();
  for (const p of fastEma) fastMap.set(p.time, p.value);

  const macdLine: IndicatorPoint[] = [];
  for (const sp of slowEma) {
    const fv = fastMap.get(sp.time);
    if (fv !== undefined) {
      macdLine.push({ time: sp.time, value: fv - sp.value });
    }
  }

  if (macdLine.length < signalPeriod) return [];

  const k = 2 / (signalPeriod + 1);
  let sum = 0;
  for (let i = 0; i < signalPeriod; i++) {
    sum += macdLine[i]!.value;
  }
  let signal = sum / signalPeriod;

  const result: MacdPoint[] = [
    {
      time: macdLine[signalPeriod - 1]!.time,
      macd: macdLine[signalPeriod - 1]!.value,
      signal,
      histogram: macdLine[signalPeriod - 1]!.value - signal,
    },
  ];

  for (let i = signalPeriod; i < macdLine.length; i++) {
    const m = macdLine[i]!.value;
    signal = (m - signal) * k + signal;
    result.push({
      time: macdLine[i]!.time,
      macd: m,
      signal,
      histogram: m - signal,
    });
  }

  return result;
}

/**
 * Bollinger Bands (SMA middle +/- stdDev * population standard deviation).
 */
export function calculateBollingerBands(
  candles: readonly Candle[],
  length = 20,
  mult = 2,
): BollingerPoint[] {
  if (length <= 0 || candles.length < length) return [];
  const result: BollingerPoint[] = [];

  for (let i = length - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = i - length + 1; j <= i; j++) {
      sum += candles[j]!.close;
    }
    const mean = sum / length;

    let sqDiffSum = 0;
    for (let j = i - length + 1; j <= i; j++) {
      const diff = candles[j]!.close - mean;
      sqDiffSum += diff * diff;
    }
    const stdDev = Math.sqrt(sqDiffSum / length);
    result.push({
      time: candles[i]!.time,
      upper: mean + mult * stdDev,
      middle: mean,
      lower: mean - mult * stdDev,
    });
  }

  return result;
}

/**
 * Daily-anchored Session VWAP (resets at 00:00 UTC each day).
 */
export function calculateVWAP(candles: readonly Candle[]): IndicatorPoint[] {
  if (candles.length === 0) return [];
  const result: IndicatorPoint[] = [];
  let currentDay = -1;
  let cumPV = 0;
  let cumVol = 0;

  for (const c of candles) {
    const day = Math.floor(c.time / 86400);
    if (day !== currentDay) {
      currentDay = day;
      cumPV = 0;
      cumVol = 0;
    }
    const typical = (c.high + c.low + c.close) / 3;
    cumPV += typical * c.volume;
    cumVol += c.volume;
    result.push({
      time: c.time,
      value: cumVol > 0 ? cumPV / cumVol : typical,
    });
  }

  return result;
}

/**
 * Average True Range (Wilder's smoothed ATR).
 */
export function calculateATR(candles: readonly Candle[], length = 14): IndicatorPoint[] {
  if (length <= 0 || candles.length <= length) return [];

  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const curr = candles[i]!;
    const prevClose = candles[i - 1]!.close;
    const tr = Math.max(
      curr.high - curr.low,
      Math.abs(curr.high - prevClose),
      Math.abs(curr.low - prevClose),
    );
    trs.push(tr);
  }

  if (trs.length < length) return [];

  let sum = 0;
  for (let i = 0; i < length; i++) {
    sum += trs[i]!;
  }
  let atr = sum / length;
  const result: IndicatorPoint[] = [{ time: candles[length]!.time, value: atr }];

  for (let i = length; i < trs.length; i++) {
    atr = (atr * (length - 1) + trs[i]!) / length;
    result.push({ time: candles[i + 1]!.time, value: atr });
  }

  return result;
}

/**
 * Converts standard OHLC candles into Heikin Ashi candles.
 */
export function toHeikinAshi(candles: readonly Candle[]): Candle[] {
  if (candles.length === 0) return [];
  const ha: Candle[] = [];

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i]!;
    const haClose = (c.open + c.high + c.low + c.close) / 4;
    const haOpen =
      i === 0
        ? (c.open + c.close) / 2
        : (ha[i - 1]!.open + ha[i - 1]!.close) / 2;
    const haHigh = Math.max(c.high, haOpen, haClose);
    const haLow = Math.min(c.low, haOpen, haClose);
    ha.push({
      time: c.time,
      open: haOpen,
      high: haHigh,
      low: haLow,
      close: haClose,
      volume: c.volume,
    });
  }

  return ha;
}
