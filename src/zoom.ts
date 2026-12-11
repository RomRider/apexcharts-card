import { ChartCardConfig } from './types';
import { ChartCardExternalConfig } from './types-config';

// Same hold as the card's hold actions
export const HOLD_TIME = 500;
// How far a held finger may shake, in px, before it counts as a sweep
export const HOLD_MOVE = 10;

// Whether a drag on the chart zooms into it (a held touch on phones). On by default with the modern layout, but not
// with a brush, which already zooms the chart.
export function zoomOn(config: ChartCardConfig): boolean {
  return config.zoom ?? (config.layout === 'modern' && !config.series_in_brush?.length);
}

export function zoomConfigError(config: ChartCardExternalConfig): string | undefined {
  if (config.zoom === true && config.series?.some((serie) => serie.show?.in_brush)) {
    return `zoom: the brush already zooms the chart, remove 'zoom: true' or the brush`;
  }
  return undefined;
}

// A touch held still for HOLD_TIME. A sweep (a move past HOLD_MOVE first) or a lift cancels it.
export function longPress(onHold: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let start = { x: 0, y: 0 };
  let held = false;
  const cancel = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  return {
    get held() {
      return held;
    },
    start(x: number, y: number) {
      cancel();
      held = false;
      start = { x, y };
      timer = setTimeout(() => {
        timer = undefined;
        held = true;
        onHold();
      }, HOLD_TIME);
    },
    move(x: number, y: number) {
      if (timer && Math.max(Math.abs(x - start.x), Math.abs(y - start.y)) > HOLD_MOVE) cancel();
    },
    end() {
      cancel();
      held = false;
    },
  };
}
