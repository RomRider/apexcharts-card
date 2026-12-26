import { describe, expect, it } from 'vitest';
import { compareChange, compareConfigError, compareOffsets, compareSeries, periodSpan, spanOffsets } from './compare';
import { DEFAULT_COLORS, moment } from '../card/const';
import { ChartCardExternalConfig } from '../types/types-config';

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

describe('spanOffsets, series offsets in graph_spans', () => {
  const offsets = (graphSpan: string | undefined, ...offset: (string | undefined)[]) =>
    spanOffsets({ graph_span: graphSpan, series: offset.map((o) => ({ entity: 'sensor.a', offset: o })) } as ChartCardExternalConfig).map((s) => s.offset);

  it('is that many graph_spans, in its unit', () => {
    expect(offsets('1w', '-1span', '+2span', ' - 3 SPAN ')).toEqual(['-1w', '+2w', '-3w']);
    expect(offsets('1month', '-1span')).toEqual(['-1month']);
    expect(offsets('86400000ms', '-2span')).toEqual(['-48h']);
    expect(offsets(undefined, '-1span')).toEqual(['-24h']);
  });

  it("is the same in an entry of a category chart's series", () => {
    const series = [{ name: 'Energy', entity: 'sensor.e', entities: [{ name: 'This week' }, { name: 'Last week', offset: '-1span' }] }];
    const [serie] = spanOffsets({ graph_span: '1w', series } as unknown as ChartCardExternalConfig);
    expect(serie.entities?.map((entry) => entry.offset)).toEqual([undefined, '-1w']);
  });

  it('leaves other offsets and the series without one as they are', () => {
    const series = [{ entity: 'sensor.a', offset: '-1d' }, { entity: 'sensor.b' }];
    expect(spanOffsets({ graph_span: '1w', series } as ChartCardExternalConfig)).toBe(series);
    expect(offsets('1w', '-1.5span', undefined)).toEqual(['-1.5span', undefined]);
  });
});

describe('compareConfigError', () => {
  const card = (compare: unknown) => ({ series: [{ entity: 'sensor.a' }, { entity: 'sensor.b', compare }] }) as ChartCardExternalConfig;

  it('takes true or a whole number of periods', () => {
    expect(compareConfigError(card(true))).toBeUndefined();
    expect(compareConfigError(card(3))).toBeUndefined();
    expect(compareConfigError(card(undefined))).toBeUndefined();
  });

  it('takes an offset, or a list of them: in graph_spans too', () => {
    expect(compareConfigError(card('-1y'))).toBeUndefined();
    expect(compareConfigError(card(['-1span', '-1y']))).toBeUndefined();
    expect(compareConfigError(card('-52w'))).toBeUndefined();
  });

  it('refuses anything else', () => {
    expect(compareConfigError(card(0))).toMatch(/series\[1\]\.compare/);
    expect(compareConfigError(card(1.5))).toMatch(/series\[1\]\.compare/);
    expect(compareConfigError(card('1y'))).toMatch(/series\[1\]\.compare/);
    expect(compareConfigError(card('last year'))).toMatch(/series\[1\]\.compare/);
    expect(compareConfigError(card([]))).toMatch(/series\[1\]\.compare/);
    expect(compareConfigError(card(['-1y', 2]))).toMatch(/series\[1\]\.compare/);
  });

  it('refuses offsets of nothing, and offsets written wrong', () => {
    ['-0span', '-0d', '+0h', '-0', '--1d', '-1span1', '-1y-'].forEach((offset) =>
      expect(compareConfigError(card(offset)), offset).toMatch(/series\[1\]\.compare/),
    );
  });
});

describe('compareConfigError, compare_styles', () => {
  const card = (compare_styles: unknown) => ({ series: [{ entity: 'sensor.a' }, { entity: 'sensor.b', compare_styles }] }) as ChartCardExternalConfig;

  it('takes the offsets of `compare`, or none', () => {
    expect(compareConfigError(card([{ offset: '-1span', color: 'grey' }, { offset: '-1y' }, { color: 'red' }]))).toBeUndefined();
    expect(compareConfigError(card([]))).toBeUndefined();
  });

  it('names the style whose offset is wrong', () => {
    ['1y', '-0d', 'last year', ''].forEach((offset) =>
      expect(compareConfigError(card([{ color: 'red' }, { offset }])), offset).toMatch(/series\[1\]\.compare_styles\[1\]\.offset/),
    );
    expect(compareConfigError(card([{ offset: '1y' }]))).toMatch(/series\[1\]\.compare_styles\[0\]\.offset/);
  });
});

describe('compareSeries, series drawn again over their previous periods', () => {
  const card: ChartCardExternalConfig = {
    type: 'custom:apexcharts-card',
    graph_span: '1w',
    series: [
      { entity: 'sensor.a', type: 'column', compare: 2 },
      { entity: 'sensor.b', compare: true },
      { entity: 'sensor.c' },
    ],
  };

  it('puts the copies after all the series, nearest period first, out of the header', () => {
    const series = compareSeries(card);
    expect(series.map((s) => [s.entity, s.offset])).toEqual([
      ['sensor.a', undefined],
      ['sensor.b', undefined],
      ['sensor.c', undefined],
      ['sensor.a', '-1w'],
      ['sensor.a', '-2w'],
      ['sensor.b', '-1w'],
    ]);
    expect(series[3]).toEqual({
      entity: 'sensor.a',
      type: 'column',
      offset: '-1w',
      compare_of: 0,
      color: DEFAULT_COLORS[0],
      opacity: 0.5,
      show: { in_header: false, offset_in_name: true },
    });
    expect(compareOf(series[5])).toBe(1);
  });

  it("takes its series' colour, faded more for each period back: a lighter fill, or a dashed line", () => {
    const series = compareSeries({
      ...card,
      color_list: ['blue', 'green', 'pink'],
      series: [
        { entity: 'sensor.a', type: 'column', color: 'red', compare: 2 },
        { entity: 'sensor.b', type: 'line', compare: 1 },
        { entity: 'sensor.c', type: 'area', opacity: 0.6, compare: 1 },
      ],
    });
    // a, b, c, a -1, a -2, b -1, c -1
    expect(series[3]).toMatchObject({ color: 'red', opacity: 0.5 });
    expect(series[4].opacity).toBeCloseTo(0.375);
    expect(series[5]).toMatchObject({ color: 'green', stroke_dash: [6, 4] });
    expect(series[5].opacity).toBe(0.8);
    expect(series[6]).toMatchObject({ color: 'pink', stroke_dash: [6, 4] });
    expect(series[6].opacity).toBeCloseTo(0.3);

  });

  it('draws the lines of each period back fainter, thinner, and dashed then dotted', () => {
    const series = compareSeries({ ...card, series: [{ entity: 'sensor.a', color: '#ff9800', compare: 3 }] });
    expect(series.slice(1).map((s) => [s.stroke_width, s.stroke_dash])).toEqual([
      [1.5, [6, 4]],
      [1, [2, 3]],
      [1, [8, 3, 2, 3]],
    ]);
    [0.8, 0.6, 0.45].forEach((opacity, i) => expect(series[i + 1].opacity).toBeCloseTo(opacity));
  });

  it("thins the lines from the series' own width, or the layout's", () => {
    const thick = compareSeries({ ...card, series: [{ entity: 'sensor.a', stroke_width: 4, compare: 1 }] });
    expect(thick[1].stroke_width).toBe(3);
    const classic = compareSeries({ ...card, layout: 'classic', series: [{ entity: 'sensor.a', compare: 1 }] });
    expect(classic[1].stroke_width).toBe(3.75);
  });

  it.each(['#ff9800', '#f90', 'var(--accent-color)', 'red', 'rgb(255, 0, 0)'])('fades a line in %s, keeping its colour', (color) => {
    const series = compareSeries({ ...card, series: [{ entity: 'sensor.a', color, compare: 1 }] });
    expect(series[1]).toMatchObject({ color, opacity: 0.8 });
  });

  it("fades a line from its series' own opacity", () => {
    const opacities = (opacity: number) =>
      compareSeries({ ...card, series: [{ entity: 'sensor.a', opacity, compare: 1 }] }).map((s) => s.opacity);
    expect(opacities(0.5)).toEqual([0.5, 0.4]);
    expect(opacities(0)).toEqual([0, 0]);
  });

  it("keeps the series' own show options", () => {
    const series = compareSeries({ ...card, series: [{ entity: 'sensor.a', compare: true, show: { in_legend: false } }] });
    expect(series[1].show).toEqual({ in_legend: false, in_header: false, offset_in_name: true });
  });

  it('leaves out series with an offset of their own, those out of the chart, and charts without a time axis', () => {
    const series = [
      { entity: 'sensor.a', offset: '-1d', compare: true },
      { entity: 'sensor.b', show: { in_chart: false }, compare: true },
      { entity: 'sensor.c', compare: true },
    ];
    expect(compareSeries({ ...card, series }).map((s) => s.entity)).toEqual(['sensor.a', 'sensor.b', 'sensor.c', 'sensor.c']);
    expect(compareOf(compareSeries({ ...card, series })[3])).toBe(2);
    expect(compareSeries({ ...card, chart_type: 'donut', series })).toHaveLength(3);
  });

  describe('in a bar chart', () => {
    const bar = (series: object[], options: object = {}) =>
      compareSeries({ ...card, chart_type: 'bar', ...options, series: series as ChartCardExternalConfig['series'] });

    it('draws the columns again, faded, without dashes: the default of a bar chart', () => {
      const [, copy] = bar([{ entity: 'sensor.a', compare: true }]);
      expect(copy).toMatchObject({ entity: 'sensor.a', offset: '-1w', compare_of: 0, opacity: 0.5 });
      expect(copy.stroke_dash).toBeUndefined();
      const [, line] = bar([{ entity: 'sensor.a', type: 'line', compare: true }]);
      expect(line.stroke_dash).toEqual([6, 4]);
    });

    it('stacks the columns of each period, the default type of a bar chart', () => {
      expect(bar([{ entity: 'sensor.a', compare: true }], { stacked: true })[1].stack_group).toBe('axis  -1w');
    });

    it('copies the entries of a series, out of the header: their own show is only in_header', () => {
      const [, copy] = bar([
        { name: 'T', show: { in_header: true }, compare: true, entities: [{ entity: 'sensor.a', show: { in_header: true } }, { entity: 'sensor.b' }] },
      ]);
      expect(copy).toMatchObject({ name: 'T', offset: '-1w', compare_of: 0, show: { in_header: false } });
      expect(copy.entities).toEqual([{ entity: 'sensor.a' }, { entity: 'sensor.b' }]);
    });

    it('draws no copy of a series whose entries all have an offset of their own', () => {
      expect(bar([{ name: 'T', compare: true, entities: [{ entity: 'sensor.a', offset: '-1d' }] }])).toHaveLength(1);
      expect(bar([{ name: 'T', compare: true, entities: [{ entity: 'sensor.a', offset: '-1d' }, { entity: 'sensor.b' }] }])).toHaveLength(2);
    });

    it('compares on a radar too, not on the other charts without a time axis', () => {
      expect(compareSeries({ ...card, chart_type: 'radar', series: [{ entity: 'sensor.a', compare: true }] })).toHaveLength(2);
      expect(compareSeries({ ...card, chart_type: 'pie', series: [{ entity: 'sensor.a', compare: true }] })).toHaveLength(1);
    });

    it("fades a radar's fill from its own, 0.2 without an opacity, and dashes its outline", () => {
      const [, copy] = compareSeries({ ...card, chart_type: 'radar', series: [{ entity: 'sensor.a', compare: true }] });
      expect(copy.opacity).toBeCloseTo(0.2 * 0.8);
      expect(copy.stroke_dash).toEqual([6, 4]);
      const [, own] = compareSeries({ ...card, chart_type: 'radar', series: [{ entity: 'sensor.a', compare: true, opacity: 0.5 }] });
      expect(own.opacity).toBeCloseTo(0.5 * 0.8);
    });
  });

  describe('in a stacked chart', () => {
    const groups = (series: object[]) =>
      compareSeries({ ...card, stacked: true, series: series as ChartCardExternalConfig['series'] }).map((s) => s.stack_group);

    it('stacks the columns of each period on their own, beside those of the series', () => {
      const [a, b, a1, a2, b1, b2] = groups([
        { entity: 'sensor.a', type: 'column', compare: 2 },
        { entity: 'sensor.b', type: 'column', compare: 2 },
      ]);
      expect([a, b]).toEqual([undefined, undefined]);
      expect([a1, a2]).toEqual([b1, b2]);
      expect(new Set([a, a1, a2]).size).toBe(3);
    });

    it('keeps the stack groups and the y-axes apart', () => {
      const compared = { type: 'column', compare: true };
      const [a, b, a1, b1] = groups([
        { entity: 'sensor.a', stack_group: 'in', ...compared },
        { entity: 'sensor.b', stack_group: 'out', ...compared },
      ]);
      expect([a, b]).toEqual(['in', 'out']);
      expect(new Set([a, b, a1, b1]).size).toBe(4);
      const [, , left, right] = groups([
        { entity: 'sensor.a', yaxis_id: 'left', ...compared },
        { entity: 'sensor.b', yaxis_id: 'right', ...compared },
      ]);
      expect(left).not.toBe(right);
    });

    it('leaves lines and areas out: ApexCharts would stack the previous period on the current one', () => {
      expect(groups([{ entity: 'sensor.a', compare: true }, { entity: 'sensor.b', type: 'area', compare: true }])).toHaveLength(2);
    });

    it('sets no stack group without `stacked`', () => {
      expect(compareSeries({ ...card, series: [{ entity: 'sensor.a', type: 'column', compare: true }] })[1].stack_group).toBeUndefined();
    });
  });

  it('goes back by another span than the graph_span when given one', () => {
    expect(compareSeries(card, '1y').map((s) => s.offset)).toEqual([undefined, undefined, undefined, '-1y', '-2y', '-1y']);
  });

  it('goes back by the offsets given instead: the same period last year', () => {
    const series = [
      { entity: 'sensor.a', type: 'column' as const, compare: '-1y' },
      { entity: 'sensor.b', compare: ['-1span', '-1y'] },
    ];
    const copies = compareSeries({ ...card, series }).slice(2);
    expect(copies.map((s) => [s.entity, s.offset, compareOf(s)])).toEqual([
      ['sensor.a', '-1y', 0],
      ['sensor.b', '-1w', 1],
      ['sensor.b', '-1y', 1],
    ]);
    // Faded by their place in the list
    expect(copies[0].opacity).toBe(0.5);
    expect(copies[1].stroke_dash).toEqual([6, 4]);
    expect(copies[2].stroke_dash).toEqual([2, 3]);
  });

  it('counts the graph_spans of an offset in the span given', () => {
    const series = [{ entity: 'sensor.a', compare: ['-1span', '-2span'] }];
    expect(compareSeries({ ...card, series }, '1month').map((s) => s.offset)).toEqual([undefined, '-1month', '-2month']);
  });

  it('gives back the series without `compare`: a second pass adds nothing', () => {
    const once = compareSeries(card);
    expect(once.some((s) => s.compare !== undefined)).toBe(false);
    expect(compareSeries({ ...card, series: once })).toBe(once);
  });

  it('is the series as they are when none compares', () => {
    const series = [{ entity: 'sensor.a' }, { entity: 'sensor.b', compare: false }];
    expect(compareSeries({ ...card, series })).toBe(series);
  });
});

describe('compareSeries, the looks of `compare_styles`', () => {
  const copies = (serie: object, options: object = {}, span?: string) =>
    compareSeries({ type: 'custom:apexcharts-card', graph_span: '1w', ...options, series: [{ entity: 'sensor.a', ...serie }] } as ChartCardExternalConfig, span).slice(1);

  it('gives a period its color, opacity, width and dash, in place of the ones the card picks', () => {
    const [copy] = copies({
      color: 'red',
      opacity: 0.5,
      stroke_width: 4,
      compare: true,
      compare_styles: [{ color: 'grey', opacity: 0.6, stroke_width: 5, stroke_dash: 0 }],
    });
    expect(copy).toMatchObject({ color: 'grey', opacity: 0.6, stroke_width: 5, stroke_dash: 0 });
  });

  it('keeps the look the card picks for what a style leaves out', () => {
    const [copy] = copies({ compare: true, compare_styles: [{ color: 'grey' }] });
    expect(copy).toMatchObject({ color: 'grey', opacity: 0.8, stroke_width: 1.5, stroke_dash: [6, 4] });
    expect(copies({ color: 'red', compare: true, compare_styles: [{ opacity: 0, stroke_width: 0 }] })[0]).toMatchObject({ color: 'red', opacity: 0, stroke_width: 0, stroke_dash: [6, 4] });
  });

  it('picks the first style of the period: one without an offset is for any', () => {
    const styles = [{ offset: '-1y', color: 'orange' }, { color: 'grey' }, { offset: '-1span', color: 'never' }];
    expect(copies({ compare: ['-1span', '-1y'], compare_styles: styles }).map((s) => s.color)).toEqual(['grey', 'orange']);
  });

  it('gives every period the look without an offset', () => {
    expect(copies({ compare: 2, compare_styles: [{ color: 'grey' }] }).map((s) => s.color)).toEqual(['grey', 'grey']);
  });

  it("keeps the series' color with an empty one", () => {
    expect(copies({ color: 'red', compare: true, compare_styles: [{ color: '' }] })[0].color).toBe('red');
  });

  it('leaves a period without a style as it is', () => {
    const [week, year] = copies({ color: 'red', compare: ['-1span', '-1y'], compare_styles: [{ offset: '-1y', color: 'orange' }] });
    expect([week.color, year.color]).toEqual(['red', 'orange']);
    expect(week).not.toHaveProperty('compare_style');
  });

  it('knows a period however its offset is written', () => {
    const color = (graph_span: string, compare: unknown, offset: string) =>
      copies({ color: 'red', compare, compare_styles: [{ offset, color: 'grey' }] }, { graph_span })[0].color;
    expect(color('24h', true, '-1d')).toBe('grey');
    expect(color('1d', '-1d', '-1span')).toBe('grey');
    expect(color('1w', true, '-7d')).toBe('grey');
    expect(color('1month', true, '-30d')).toBe('red');
    expect(color('1w', true, '-1d')).toBe('red');
  });

  it("counts a style's graph_spans in the chart's, also when the periods go back by another span", () => {
    const styles = [{ offset: '-1span', color: 'grey' }, { offset: '-1y', color: 'orange' }];
    expect(copies({ compare: 1, compare_styles: styles }, {}, '1y')[0].color).toBe('orange');
    expect(copies({ compare: 1, compare_styles: styles }, {}, '1w')[0].color).toBe('grey');
  });

  it("wins over the series' color_threshold with a color, not without one", () => {
    const serie = { type: 'column', compare: true, color_threshold: [{ value: 0, color: 'red' }] };
    expect(copies({ ...serie, compare_styles: [{ color: 'grey' }] })[0]).not.toHaveProperty('color_threshold');
    expect(copies({ ...serie, compare_styles: [{ opacity: 0.3 }] })[0].color_threshold).toEqual(serie.color_threshold);
  });

  it('gives the copy its style, and not the list', () => {
    const [copy] = copies({ compare: true, compare_styles: [{ color: 'grey' }] });
    expect(copy).toMatchObject({ compare_style: { color: 'grey' } });
    expect(copy).not.toHaveProperty('compare_styles');
  });

  it('draws nothing by itself', () => {
    expect(copies({ compare_styles: [{ offset: '-1d', color: 'grey' }] })).toEqual([]);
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
