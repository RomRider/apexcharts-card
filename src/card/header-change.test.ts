import { describe, expect, it } from 'vitest';
import { ChartCardExternalConfig } from '../types/types-config';
import { onlyHeaderChanged } from './header-change';

const config = (extra: Partial<ChartCardExternalConfig> = {}): ChartCardExternalConfig => ({
  type: 'custom:apexcharts-card',
  series: [{ entity: 'sensor.a', color: 'red' }],
  ...extra,
});

describe('onlyHeaderChanged', () => {
  it('is true when the title, or any option of the header, differs', () => {
    expect(onlyHeaderChanged(config({ header: { title: 'a' } }), config({ header: { title: 'b' } }))).toBe(true);
    expect(onlyHeaderChanged(config(), config({ header: { title: 'b' } }))).toBe(true);
    expect(onlyHeaderChanged(config({ header: { icon: 'mdi:a' } }), config())).toBe(true);
  });

  it('is false for the same config: something else asks for the chart to be built again (the layout)', () => {
    expect(onlyHeaderChanged(config({ header: { title: 'a' } }), config({ header: { title: 'a' } }))).toBe(false);
  });

  it('is false when anything else differs too', () => {
    const after = config({ header: { title: 'b' }, series: [{ entity: 'sensor.a', color: 'blue' }] });
    expect(onlyHeaderChanged(config({ header: { title: 'a' } }), after)).toBe(false);
    expect(onlyHeaderChanged(config(), config({ header: { title: 'b' }, graph_span: '1h' }))).toBe(false);
  });

  it('is false when a preset sets a header: the one shown is a mix of both', () => {
    const range_selector = { presets: [{ name: 'a', config: { header: { title: 'preset' } } }] };
    const before = config({ header: { title: 'a' }, range_selector });
    expect(onlyHeaderChanged(before, config({ header: { title: 'b' }, range_selector }))).toBe(false);
  });
});
