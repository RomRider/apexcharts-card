import { ChartCardConfig } from '../types/types';

export const DOWNSAMPLE_THRESHOLD = 1000;
export const DOWNSAMPLE_POINTS = 500;

// ApexCharts' zoom-aware reducer for the `downsample` option. Only the non-timeline layout uses it: on a timeline it
// merges the bars of a row and drops their colours and labels.
export function dataReducer(config: ChartCardConfig): { enabled: boolean; threshold: number; targetPoints: number } {
  const options = typeof config.downsample === 'object' ? config.downsample : {};
  return {
    enabled: true,
    threshold: options.threshold ?? DOWNSAMPLE_THRESHOLD,
    targetPoints: options.points ?? DOWNSAMPLE_POINTS,
  };
}
