import { describe, expect, it } from 'vitest';
import { checkRangeBar, isRangeBar } from './range-bar';
import { ChartCardExternalConfig } from '../types/types-config';

const bar = (extra: Partial<ChartCardExternalConfig> = {}): ChartCardExternalConfig =>
  ({
    type: 'custom:apexcharts-card',
    sync: { group: 'energy' },
    range_selector: { presets: ['today', 'this_week'] },
    ...extra,
  }) as ChartCardExternalConfig;

describe('isRangeBar', () => {
  it('is a card with a range_selector and no series', () => {
    expect(isRangeBar(bar())).toBe(true);
    expect(isRangeBar(bar({ series: [] }))).toBe(true);
  });

  it('is not a card with series, nor one without range_selector', () => {
    expect(isRangeBar(bar({ series: [{ entity: 'sensor.a' }] }))).toBe(false);
    expect(isRangeBar(bar({ range_selector: undefined, series: [] }))).toBe(false);
  });
});

describe('checkRangeBar', () => {
  it('accepts a bar driving its sync group, with presets that set their period', () => {
    expect(() =>
      checkRangeBar(
        bar({
          range_selector: {
            presets: [
              'today',
              { name: 'season', config: { graph_span: '6month', span: { start: 'year', offset: '+9month' } } },
              { name: 'calendar', ranges: [{ name: 'last_90d', config: { graph_span: '90d' } }] },
            ],
          },
        }),
      ),
    ).not.toThrow();
  });

  it('leaves the cards with series alone', () => {
    expect(() => checkRangeBar(bar({ sync: undefined, series: [{ entity: 'sensor.a' }] }))).not.toThrow();
  });

  it('needs a sync group to drive, and does not follow one', () => {
    expect(() => checkRangeBar(bar({ sync: undefined }))).toThrow(
      /without series, the card is a range bar: it needs a sync group to drive \(sync: \{ group: \.\.\. \}\)/,
    );
    expect(() => checkRangeBar(bar({ sync: { group: 'energy', follow: true } }))).toThrow(
      /a range bar drives its sync group: it can't follow it/,
    );
  });

  it('refuses preset options other than the period: a bar has no series to change', () => {
    expect(() =>
      checkRangeBar(bar({ range_selector: { presets: [{ name: 'year', config: { graph_span: '1y', header: { title: 'x' } } }] } })),
    ).toThrow(/range_selector.presets\[0\].config: a range bar only takes graph_span and span, not header/);
    expect(() =>
      checkRangeBar(
        bar({ range_selector: { presets: ['today', { name: 'calendar', ranges: [{ name: 'x', config: { chart_type: 'line' } }] }] } }),
      ),
    ).toThrow(/range_selector.presets\[1\].ranges\[0\].config: a range bar only takes graph_span and span, not chart_type/);
    expect(() =>
      checkRangeBar(bar({ range_selector: { presets: ['today', { name: 'calendar', config: { all_series_config: {} } }] } })),
    ).toThrow(/range_selector.presets\[1\].config: a range bar only takes graph_span and span, not all_series_config/);
  });
});
