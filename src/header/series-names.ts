import { ChartCardConfig, ChartCardSeriesConfig } from '../types/types';
import { hasSlotAxis, hasSlots } from '../series/category';

/**
 * The series the header shows by their name only, on the bar charts, radars and xy charts whose legend it stands for:
 * those of several slots or of pairs, which have no value of their own. Not the chart's only series, which needs no legend, nor compared
 * periods, as on time charts, nor a series with an entry in the header, whose state names it too.
 */
export function namedInHeader(config: ChartCardConfig, graphs?: Parameters<typeof hasSlots>[1]): ChartCardSeriesConfig[] {
  if (!hasSlotAxis(config.chart_type) && config.chart_type !== 'xy') return [];
  if (config.layout !== 'modern' || !config.header?.show || !config.header.show_states) return [];
  // Entries are out of the chart: their series draws them. A trend line goes with its series
  const drawn = config.series.filter((serie) => serie.show?.in_chart !== false && serie.compare_of === undefined && serie.trend_of === undefined);
  if (drawn.length < 2) return [];
  const byEntry = new Set(config.series.filter((serie) => serie.show?.in_header).map((serie) => serie.entry_of));
  return drawn.filter((serie) => {
    const index = config.series.indexOf(serie);
    if (serie.show?.in_header === false || serie.show?.name_in_header === false || byEntry.has(index)) return false;
    return hasSlots({ ...serie, index }, graphs);
  });
}

/** The header the states are drawn with: one that names series (see namedInHeader) reads as a legend, on a line from the left */
export function withNames(header: ChartCardConfig['header'], names: boolean): ChartCardConfig['header'] {
  if (!names) return header;
  return { ...header, mode: header?.mode ?? 'compact', states_align: header?.states_align ?? 'start' };
}
