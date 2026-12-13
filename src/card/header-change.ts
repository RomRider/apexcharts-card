import { ChartCardExternalConfig } from '../types/types-config';
import { deepEqual } from '../utils/deep-equal';

// Whether two configs differ by their `header` only: it is the card's HTML, the chart doesn't read it.
// shortcut: false as soon as a range_selector preset sets a header, worth reading the presets if that gets common
export function onlyHeaderChanged(before: ChartCardExternalConfig, after: ChartCardExternalConfig): boolean {
  return (
    !deepEqual(before.header, after.header) &&
    deepEqual({ ...before, header: undefined }, { ...after, header: undefined }) &&
    !JSON.stringify(after.range_selector ?? '').includes('"header":')
  );
}
