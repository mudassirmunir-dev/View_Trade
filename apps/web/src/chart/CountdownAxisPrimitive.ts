import type {
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesPrimitive,
  PrimitivePaneViewZOrder,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from 'lightweight-charts';

export interface CountdownAxisState {
  lastPrice: number | null;
  isUp: boolean;
  upColor: string;
  downColor: string;
  countdownText: string;
  showCountdown: boolean;
  precision?: number;
}

function formatAxisPrice(val: number, precision?: number): string {
  if (!Number.isFinite(val)) return '--';
  if (precision !== undefined) return val.toFixed(precision);
  const abs = Math.abs(val);
  if (abs >= 1000) return val.toFixed(2);
  if (abs >= 10) return val.toFixed(2);
  if (abs >= 1) return val.toFixed(4);
  return val.toFixed(6);
}

class CountdownPriceAxisRenderer implements IPrimitivePaneRenderer {
  constructor(
    private readonly y: number | null,
    private readonly state: CountdownAxisState,
  ) {}

  draw(target: Parameters<IPrimitivePaneRenderer['draw']>[0]): void {
    if (this.y === null || !Number.isFinite(this.y) || this.state.lastPrice === null) return;

    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      const axisW = mediaSize.width;
      const axisH = mediaSize.height;
      if (axisW <= 10 || axisH <= 16) return;

      const rowH = 16;
      const hasCountdown = this.state.showCountdown && this.state.countdownText.length > 0;
      const totalH = hasCountdown ? rowH * 2 + 1 : 20;

      // Center price row cleanly on exact series coordinate, clamped inside viewport
      const idealTop = hasCountdown ? this.y! - Math.round(rowH / 2) : this.y! - 10;
      const top = Math.max(1, Math.min(axisH - totalH - 1, Math.round(idealTop)));
      const bg = this.state.isUp ? this.state.upColor : this.state.downColor;
      const radius = 3;

      ctx.save();

      // Unified price + countdown container welded to right edge of chart pane
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(0, top, Math.max(axisW - 2, 46), totalH, [radius, 0, 0, radius]);
      ctx.fill();

      const w = Math.max(axisW - 2, 46);
      const centerX = Math.round(w / 2);

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (hasCountdown) {
        // Price text row (top half)
        ctx.font = '600 11px JetBrains Mono, ui-monospace, monospace';
        const priceLabel = formatAxisPrice(this.state.lastPrice!, this.state.precision);
        ctx.fillText(priceLabel, centerX, top + rowH / 2 + 0.5, w - 4);

        // Subtle divider hairline between price and attached candle closing countdown
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fillRect(4, top + rowH, w - 8, 1);

        // Countdown row (bottom half, fixed directly inside the same price tag container)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.font = '600 10px JetBrains Mono, ui-monospace, monospace';
        ctx.fillText(this.state.countdownText, centerX, top + rowH + 1 + rowH / 2, w - 4);
      } else {
        ctx.font = '600 11px JetBrains Mono, ui-monospace, monospace';
        const priceLabel = formatAxisPrice(this.state.lastPrice!, this.state.precision);
        ctx.fillText(priceLabel, centerX, top + totalH / 2 + 0.5, w - 4);
      }

      ctx.restore();
    });
  }
}

class CountdownPriceAxisView implements IPrimitivePaneView {
  private cachedY: number | null = null;
  private state: CountdownAxisState = {
    lastPrice: null,
    isUp: true,
    upColor: '#26a69a',
    downColor: '#ef5350',
    countdownText: '',
    showCountdown: true,
  };

  update(y: number | null, state: CountdownAxisState): void {
    this.cachedY = y;
    this.state = state;
  }

  zOrder(): PrimitivePaneViewZOrder {
    return 'top';
  }

  renderer(): IPrimitivePaneRenderer {
    return new CountdownPriceAxisRenderer(this.cachedY, this.state);
  }
}

/**
 * Draws the live price tag + candle closing countdown as one unified container
 * inside Lightweight Charts' own price-axis canvas pass (120fps synced on
 * vertical drag, zoom, pan, and 1-second timer updates).
 */
export class CountdownAxisPrimitive implements ISeriesPrimitive<Time> {
  private series: ISeriesApi<SeriesType, Time> | null = null;
  private requestUpdate: (() => void) | null = null;
  private readonly view = new CountdownPriceAxisView();
  private state: CountdownAxisState = {
    lastPrice: null,
    isUp: true,
    upColor: '#26a69a',
    downColor: '#ef5350',
    countdownText: '',
    showCountdown: true,
  };

  attached(param: SeriesAttachedParameter<Time>): void {
    this.series = param.series;
    this.requestUpdate = param.requestUpdate;
    this.updateAllViews();
  }

  detached(): void {
    this.series = null;
    this.requestUpdate = null;
  }

  setData(state: CountdownAxisState): void {
    this.state = state;
    this.updateAllViews();
    this.requestUpdate?.();
  }

  updateAllViews(): void {
    if (!this.series || this.state.lastPrice === null) {
      this.view.update(null, this.state);
      return;
    }
    const coord = this.series.priceToCoordinate(this.state.lastPrice);
    this.view.update(coord !== null && Number.isFinite(coord) ? Number(coord) : null, this.state);
  }

  priceAxisPaneViews(): readonly IPrimitivePaneView[] {
    return [this.view];
  }
}
