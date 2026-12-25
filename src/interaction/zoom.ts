import { ChartCardConfig } from '../types/types';
import { isCategoryChart } from '../series/category';
import { ChartCardExternalConfig } from '../types/types-config';

// Whether a drag on the chart zooms into it (a held touch on phones). On by default with the modern layout, but not
// with a brush, which already zooms the chart.
export function zoomOn(config: ChartCardConfig): boolean {
  // A category chart's slots are no window of time, nor the axis of an xy chart
  return config.zoom ?? (config.layout === 'modern' && !config.series_in_brush?.length && !isCategoryChart(config.chart_type) && config.chart_type !== 'xy');
}

export function zoomConfigError(config: ChartCardExternalConfig): string | undefined {
  if (config.zoom === true && config.series?.some((serie) => serie.show?.in_brush)) {
    return `zoom: the brush already zooms the chart, remove 'zoom: true' or the brush`;
  }
  return undefined;
}
