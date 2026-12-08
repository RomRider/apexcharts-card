import { ChartCardColorThreshold } from './types-config';
import { computeColor, interpolateColor } from './utils';

/**
 * Index of the threshold that applies to `value`: the last one whose `value` is
 * lower than or equal to it (a threshold applies from its value upward).
 * -1 if `value` is below every threshold. `sorted` must be sorted by ascending value.
 */
export function findThresholdIndex(sorted: ChartCardColorThreshold[], value: number): number {
  let index = -1;
  sorted.forEach((thres, i) => {
    if (value >= thres.value) index = i;
  });
  return index;
}

/**
 * Plain (non-blended) color for `value`, as used for columns, pie, donut, radialBar and scatter.
 * Below the first threshold, the first threshold's color is used.
 */
export function thresholdStepColor(sorted: ChartCardColorThreshold[], value: number, defColor: string): string {
  const index = Math.max(findThresholdIndex(sorted, value), 0);
  return computeColor(sorted[index].color || defColor);
}

/**
 * Color for `value` with the color blended between the two surrounding thresholds,
 * as the line/area gradients do. Below the first or above the last threshold,
 * that threshold's color is used.
 */
export function thresholdBlendedColor(sorted: ChartCardColorThreshold[], value: number, defColor: string): string {
  const index = findThresholdIndex(sorted, value);
  if (index < 0) return computeColor(sorted[0].color || defColor);
  if (index === sorted.length - 1) return computeColor(sorted[index].color || defColor);
  const prev = sorted[index];
  const next = sorted[index + 1];
  return interpolateColor(
    computeColor(prev.color || defColor),
    computeColor(next.color || defColor),
    (value - prev.value) / (next.value - prev.value),
  );
}
