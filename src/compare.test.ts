import { describe, expect, it } from 'vitest';
import { compareChange, compareOffsets, compareSeries, periodSpan } from './compare';
import { DEFAULT_COLORS, moment } from './const';
import { ChartCardConfig } from './types';
import { ChartCardExternalConfig } from './types-config';
import { headerIsLegend } from './layouts/modern';

const TZ = 'Europe/Paris';
// Set on the copies only, see ChartCardSeriesConfig
const compareOf = (serie: object) => (serie as { compare_of?: number }).compare_of;
const at = (date: string) => moment.tz(date, TZ).valueOf();

describe('periodSpan, the graph_span of a period: in the calendar when it fits', () => {
  it('counts in the largest calendar unit that fits', () => {
    expect(periodSpan(at('2026-12-12'), at('2026-12-13'), TZ)).toBe('1d');
    expect(periodSpan(at('2026-12-07'), at('2026-12-14'), TZ)).toBe('1w');
    expect(periodSpan(at('2026-12-01'), at('2027-01-01'), TZ)).toBe('1month');
    expect(periodSpan(at('2026-01-01'), at('2027-01-01'), TZ)).toBe('1y');
    expect(periodSpan(at('2026-11-11'), at('2026-12-01'), TZ)).toBe('20d');
  });

  it('follows the calendar over a DST change', () => {
    expect(periodSpan(at('2026-10-25'), at('2026-10-26'), TZ)).toBe('1d');
  });

  it('is hours or minutes otherwise', () => {
    expect(periodSpan(at('2026-12-12 06:00'), at('2026-12-12 10:00'), TZ)).toBe('4h');
    expect(periodSpan(at('2026-12-12 09:30'), at('2026-12-12 10:00'), TZ)).toBe('30min');
  });
});

describe('compareOffsets, how far back each compared period is', () => {
  it('is 1 to N times the graph_span, in its unit', () => {
    expect(compareOffsets('1d', 2)).toEqual(['-1d', '-2d']);
    expect(compareOffsets('24h', 1)).toEqual(['-24h']);
    expect(compareOffsets('1month', 3)).toEqual(['-1month', '-2month', '-3month']);
    expect(compareOffsets(' 90 min', 2)).toEqual(['-90min', '-180min']);
  });

  it('is in hours or minutes for a graph_span in other words', () => {
    expect(compareOffsets('86400000ms', 2)).toEqual(['-24h', '-48h']);
    expect(compareOffsets('1h30m', 1)).toEqual(['-90min']);
  });
});

describe('compareSeries, the series drawn again over their previous periods', () => {
  const card: ChartCardExternalConfig = {
    type: 'custom:apexcharts-card',
    graph_span: '1w',
    series: [
      { entity: 'sensor.a', type: 'column' },
      { entity: 'sensor.b' },
    ],
  };

  it('puts the copies right after their series, nearest period first, out of the header', () => {
    const series = compareSeries(card, 2);
    expect(series.map((s) => [s.entity, s.offset])).toEqual([
      ['sensor.a', undefined],
      ['sensor.a', '-1w'],
      ['sensor.a', '-2w'],
      ['sensor.b', undefined],
      ['sensor.b', '-1w'],
      ['sensor.b', '-2w'],
    ]);
    expect(series[1]).toEqual({
      entity: 'sensor.a',
      type: 'column',
      offset: '-1w',
      compare_of: 0,
      color: DEFAULT_COLORS[0],
      opacity: 0.35,
      show: { in_header: false, offset_in_name: true },
    });
    expect(compareOf(series[4])).toBe(3);
  });

  it('keeps the colour of each series where the copies move it', () => {
    const series = compareSeries({ ...card, series: [...card.series, { entity: 'sensor.c' }] }, 1);
    expect(series.filter((s) => compareOf(s) === undefined).map((s) => s.color)).toEqual(DEFAULT_COLORS.slice(0, 3));
  });

  it("takes its series' colour, faded more for each period back: a lighter fill, or a dashed line", () => {
    const series = compareSeries(
      {
        ...card,
        color_list: ['blue', 'green', 'pink'],
        series: [
          { entity: 'sensor.a', type: 'column', color: 'red' },
          { entity: 'sensor.b', type: 'line' },
          { entity: 'sensor.c', type: 'area', opacity: 0.6 },
        ],
      },
      2,
    );
    // a, a -1, a -2, b, b -1, b -2, c, c -1, c -2
    expect(series[1]).toMatchObject({ color: 'red', opacity: 0.35 });
    expect(series[2].opacity).toBeLessThan(0.35);
    expect(series[4]).toMatchObject({ color: 'green', stroke_dash: [6, 4] });
    expect(series[4].opacity).toBeUndefined();
    expect(series[7]).toMatchObject({ color: 'pink', stroke_dash: [6, 4] });
    expect(series[7].opacity).toBeCloseTo(0.21);
  });

  it('draws the lines of each period back fainter, thinner, and dashed then dotted', () => {
    const series = compareSeries({ ...card, series: [{ entity: 'sensor.a', color: '#ff9800' }] }, 3);
    expect(series.slice(1).map((s) => [s.color, s.stroke_width, s.stroke_dash])).toEqual([
      ['#ff980099', 1.5, [6, 4]],
      ['#ff98005c', 1, [2, 3]],
      ['#ff980037', 1, [8, 3, 2, 3]],
    ]);
  });

  it("thins the lines from the series' own width, or the layout's", () => {
    const thick = compareSeries({ ...card, series: [{ entity: 'sensor.a', stroke_width: 4 }] }, 1);
    expect(thick[1].stroke_width).toBe(3);
    const classic = compareSeries({ ...card, layout: 'classic', series: [{ entity: 'sensor.a' }] }, 1);
    expect(classic[1].stroke_width).toBe(3.75);
  });

  it('fades a short hex colour too, and keeps any other colour as it is', () => {
    const series = compareSeries(
      { ...card, series: [{ entity: 'sensor.a', color: '#f90' }, { entity: 'sensor.b', color: 'var(--accent-color)' }] },
      1,
    );
    expect(series[1].color).toBe('#ff990099');
    expect(series[3].color).toBe('var(--accent-color)');
  });

  it("keeps the series' own show options", () => {
    const series = compareSeries({ ...card, series: [{ entity: 'sensor.a', show: { in_legend: false } }] }, 1);
    expect(series[1].show).toEqual({ in_legend: false, in_header: false, offset_in_name: true });
  });

  it('leaves out series with an offset of their own, those out of the chart, and charts without a time axis', () => {
    const series = [{ entity: 'sensor.a', offset: '-1d' }, { entity: 'sensor.b', show: { in_chart: false } }, { entity: 'sensor.c' }];
    expect(compareSeries({ ...card, series }, 1).map((s) => s.entity)).toEqual(['sensor.a', 'sensor.b', 'sensor.c', 'sensor.c']);
    expect(compareOf(compareSeries({ ...card, series }, 1)[3])).toBe(2);
    expect(compareSeries({ ...card, chart_type: 'donut', series }, 1)).toHaveLength(3);
  });

  it('goes back by another span than the graph_span when given one', () => {
    expect(compareSeries(card, 2, '1y').map((s) => s.offset)).toEqual([undefined, '-1y', '-2y', undefined, '-1y', '-2y']);
  });

  it('is the series as they are without a period to compare', () => {
    expect(compareSeries(card, 0)).toBe(card.series);
  });
});

describe('compareChange, the change shown in the header against the previous period', () => {
  it('is in percent of the compared value', () => {
    expect(compareChange(12, 10)).toBeCloseTo(20);
    expect(compareChange(5, 10)).toBe(-50);
    expect(compareChange(-5, -10)).toBe(50);
  });

  it('is nothing without both values, or from zero', () => {
    expect(compareChange(null, 10)).toBeNull();
    expect(compareChange(10, null)).toBeNull();
    expect(compareChange(10, undefined)).toBeNull();
    expect(compareChange(10, 0)).toBeNull();
  });
});

describe('headerIsLegend with compared copies', () => {
  it('leaves the copies out: they go with their series', () => {
    const serie = (index: number, extra = {}) => ({ index, entity: 'sensor.a', show: { in_header: true }, ...extra });
    const config = {
      layout: 'modern',
      header: { show: true, show_states: true },
      series_in_graph: [serie(0), serie(1, { compare_of: 0, show: { in_header: false } })],
    } as unknown as ChartCardConfig;
    expect(headerIsLegend(config)).toBe(true);
  });
});
