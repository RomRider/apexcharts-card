import { ChartCardExternalConfig, ChartCardRangePresetExtConfig } from '../types/types-config';

// What a preset of a range bar may set: the period it shows. The rest would change series it doesn't have
const BAR_PRESET_OPTIONS = ['graph_span', 'span'];

/** A range bar: a card with a range_selector and no series, which only drives the cards of its sync group */
export function isRangeBar(config: ChartCardExternalConfig): boolean {
  return !!config.range_selector && !config.series?.length;
}

/** Throws when a range bar can't work: no sync group to drive, or presets that change more than the period */
export function checkRangeBar(config: ChartCardExternalConfig): void {
  if (!isRangeBar(config)) return;
  if (!config.sync?.group) {
    throw new Error('without series, the card is a range bar: it needs a sync group to drive (sync: { group: ... })');
  }
  if (config.sync.follow) throw new Error("sync.follow: a range bar drives its sync group: it can't follow it");
  const check = (entry: string | ChartCardRangePresetExtConfig, prefix: string) => {
    if (typeof entry === 'string') return;
    const other = Object.keys(entry.config ?? {}).find((key) => !BAR_PRESET_OPTIONS.includes(key));
    if (other) throw new Error(`${prefix}.config: a range bar only takes graph_span and span, not ${other}`);
    if (entry.ranges) entry.ranges.forEach((range, index) => check(range, `${prefix}.ranges[${index}]`));
  };
  config.range_selector?.presets.forEach((entry, index) => check(entry, `range_selector.presets[${index}]`));
}
