import { describe, expect, it } from 'vitest';
import {
  bandEdgesConfigError,
  chartBand,
  chartSide,
  chartSideValue,
  curveBetween,
  edgeSeriesIndex,
  followedCurves,
  sideYAxes,
} from './band-edges';
import { ChartCardExternalConfig } from '../types/types-config';
import { compareSeries } from '../data/compare';

const line = (points: [number, number | null][], more = {}) => ({ points, ...more });

describe('chartBand', () => {
  it('follows the points of its edges, each interpolated at the times of the other one', () => {
    expect(
      chartBand(
        line([
          [0, 10],
          [10, 20],
        ]),
        line([
          [0, 30],
          [5, 40],
          [10, 30],
        ]),
      ),
    ).toEqual([
      [0, [10, 30]],
      [5, [15, 40]],
      [10, [20, 30]],
    ]);
  });

  it('is drawn only while the value of the series is not 0, from and to the exact time it changes', () => {
    const temperature = line([
      [0, 20],
      [10, 22],
      [20, 24],
      [30, 22],
    ]);
    const bottom = line([
      [0, 0],
      [30, 0],
    ]);
    const heater: [number, number | null][] = [
      [0, 0],
      [5, 1],
      [25, 0],
    ];
    expect(chartBand(bottom, temperature, heater)).toEqual([
      [0, [null, null], 0],
      [5, [0, 21], 1],
      [10, [0, 22], 1],
      [20, [0, 24], 1],
      // Still drawn where it turns off: the band ends there, then a gap
      [25, [0, 23], 0],
      [25, [null, null], 0],
      [30, [null, null], 0],
    ]);
  });

  it('is a gap before the first value of the series and where it is null', () => {
    const edge = line([
      [0, 1],
      [10, 1],
      [20, 1],
    ]);
    expect(
      chartBand(edge, edge, [
        [5, 1],
        [12, null],
      ]),
    ).toEqual([
      [0, [null, null], null],
      [5, [1, 1], 1],
      [10, [1, 1], 1],
      [12, [1, 1], null],
      [12, [null, null], null],
      [20, [null, null], null],
    ]);
  });

  it('is a gap outside the line of a series edge, and holds the last value of an entity edge', () => {
    const series = line([
      [5, 10],
      [10, 12],
    ]);
    const entity = line(
      [
        [0, 1],
        [5, 2],
      ],
      { outside: 'hold' },
    );
    expect(chartBand(entity, series)).toEqual([
      [0, [null, null]],
      [5, [2, 10]],
      [10, [2, 12]],
    ]);
    expect(chartBand(entity, line([[20, 30]]))).toEqual([
      [0, [null, null]],
      [5, [null, null]],
      [20, [2, 30]],
    ]);
  });

  it('is a gap where an edge is null, or between a point and a null one', () => {
    expect(
      chartBand(
        line([
          [0, 0],
          [5, 0],
          [10, 0],
          [20, 0],
        ]),
        line([
          [0, 5],
          [10, null],
          [20, 5],
        ]),
      ),
    ).toEqual([
      [0, [0, 5]],
      [5, [null, null]],
      [10, [null, null]],
      [20, [0, 5]],
    ]);
  });

  it('steps up or down on the step of a stepline or linestep edge, not on the next time of the other edge', () => {
    const steps = (between: 'previous' | 'next') =>
      line(
        [
          [0, 30],
          [10, 40],
        ],
        { between },
      );
    const room = line([
      [0, 20],
      [6, 20],
      [20, 20],
    ]);
    // stepline: 30 until 10, then 40
    expect(chartBand(room, steps('previous'))).toEqual([
      [0, [20, 30]],
      [6, [20, 30]],
      [9, [20, 30]],
      [10, [20, 40]],
      [20, [null, null]],
    ]);
    // linestep: 40 right after 0
    expect(chartBand(room, steps('next'))).toEqual([
      [0, [20, 30]],
      [1, [20, 40]],
      [6, [20, 40]],
      [10, [20, 40]],
      [20, [null, null]],
    ]);
  });

  it('is empty without points', () => {
    expect(chartBand(line([]), line([]))).toEqual([]);
    expect(chartBand(line([]), line([]), [])).toEqual([]);
  });
});

describe('curveBetween', () => {
  it('reads the curve of a series edge', () => {
    expect(curveBetween('stepline')).toBe('previous');
    expect(curveBetween('linestep')).toBe('next');
    expect(curveBetween('smooth')).toBe('linear');
    expect(curveBetween(undefined)).toBe('linear');
  });
});

describe('edgeSeriesIndex', () => {
  it('finds a series by its id, not the compared copies that share it', () => {
    const series = [{ id: 'a', compare_of: 1 }, { id: 'a' }, { id: 'b' }];
    expect(edgeSeriesIndex(series, 'a')).toBe(1);
    expect(edgeSeriesIndex(series, 'c')).toBe(-1);
  });
});

describe('bandEdgesConfigError', () => {
  const config = (band: Record<string, unknown>, more: Partial<ChartCardExternalConfig> = {}): ChartCardExternalConfig => ({
    type: 'custom:apexcharts-card',
    series: [
      { entity: 'sensor.temperature', id: 'temperature' },
      { entity: 'switch.heater', type: 'rangeArea', range: { low: { entity: 'sensor.floor' }, high: 'temperature' }, ...band },
      { entity: 'sensor.power', id: 'power', type: 'column' },
    ],
    ...more,
  });

  it('accepts the id of another series as an edge, beside an entity edge or on both', () => {
    expect(bandEdgesConfigError(config({}))).toBeUndefined();
    expect(bandEdgesConfigError(config({ range: { low: 'temperature', high: 'temperature' } }))).toBeUndefined();
  });

  it('refuses an edge that is no series id', () => {
    expect(bandEdgesConfigError(config({ range: { low: 'nope', high: 'temperature' } }))).toBe(
      "series[1]: range.low: 'nope' is not the id of a series",
    );
  });

  it('refuses the series itself', () => {
    expect(bandEdgesConfigError(config({ id: 'band', range: { low: 'band', high: 'temperature' } }))).toBe(
      'series[1]: range.low: a band can not follow its own series',
    );
  });

  it('only follows lines and areas', () => {
    expect(bandEdgesConfigError(config({ range: { low: 'power', high: 'temperature' } }))).toBe(
      "series[1]: range.low: series 'power' is a column: a band can only follow a line or an area",
    );
  });

  it('only follows a series of its own y-axis', () => {
    const yaxis = [{ id: 'a' }, { id: 'b' }];
    const both = (band: string, temperature: string) => {
      const c = config({ yaxis_id: band }, { yaxis });
      c.series[0].yaxis_id = temperature;
      c.series[2].yaxis_id = 'a';
      return bandEdgesConfigError(c);
    };
    expect(both('a', 'a')).toBeUndefined();
    expect(both('a', 'b')).toBe("series[1]: range.high: series 'temperature' is on another y-axis than the band");
    // With one y-axis, yaxis_id isn't needed
    const one = config({}, { yaxis: [{}] });
    one.series[0].yaxis_id = 'x';
    expect(bandEdgesConfigError(one)).toBeUndefined();
  });

  it('refuses what would be drawn at the values of the series and not on its band', () => {
    for (const [option, value] of [
      ['invert', true],
      ['show', { extremas: true }],
      ['show', { chart_stats: ['max'] }],
    ] as const) {
      expect(bandEdgesConfigError(config({ [option]: value }))).toMatch(/^series\[1\]: .* can not be used on a band that follows another series/);
    }
  });

  it('refuses compare, whose copies the card makes before it checks the config', () => {
    const c = config({ compare: '-1d' });
    expect(bandEdgesConfigError({ ...c, series: compareSeries(c) })).toBe(
      'series[1]: compare can not be used on a band that follows another series',
    );
  });

  it('refuses an offset other than the one of the series it follows: its states would be at other times', () => {
    expect(bandEdgesConfigError(config({ offset: '-1d' }))).toBe(
      "series[1]: range.high: series 'temperature' has another offset than the band",
    );
    const both = config({ offset: '-1d' });
    both.series[0].offset = '-1d';
    expect(bandEdgesConfigError(both)).toBeUndefined();
  });

  it('needs the yaxis option of the card when apex_config has several y-axes: which one a series is on is unknown', () => {
    expect(bandEdgesConfigError(config({}, { apex_config: { yaxis: [{}, {}] } }))).toBe(
      'series[1]: range.high: a band along another series or up to the top or bottom needs the yaxis option of the card when apex_config has several y-axes',
    );
    expect(bandEdgesConfigError(config({}, { apex_config: { yaxis: [{}] } }))).toBeUndefined();
  });
});

describe('followedCurves', () => {
  it("draws a band with the curve of the series it follows, unless it has its own", () => {
    const series = [
      { id: 'temperature', curve: 'stepline' as const },
      { type: 'rangeArea' as const, range: { low: { entity: 'sensor.floor' }, high: 'temperature' } },
      { type: 'rangeArea' as const, curve: 'smooth' as const, range: { low: 'temperature', high: 'temperature' } },
      { type: 'rangeArea' as const, range: { low: { entity: 'sensor.a' }, high: { entity: 'sensor.b' } } },
    ];
    followedCurves(series);
    expect(series.map((serie) => serie.curve)).toEqual(['stepline', 'stepline', 'smooth', undefined]);
  });
});

describe('top and bottom edges', () => {
  it('draws an edge at the top or the bottom of the y-axis', () => {
    const temperature = line([
      [0, 20],
      [10, 22],
    ]);
    expect(chartBand(17, temperature)).toEqual([
      [0, [17, 20]],
      [10, [17, 22]],
    ]);
    // The whole height while the series is on
    expect(
      chartBand(17, 23, [
        [0, 1],
        [5, 0],
        [8, 1],
      ]),
    ).toEqual([
      [0, [17, 23], 1],
      [5, [17, 23], 0],
      // Without points between, the band would go on to the next one
      [5, [null, null], 0],
      [8, [17, 23], 1],
    ]);
    // An axis with no range yet: nothing
    expect(chartBand(null, temperature)).toEqual([
      [0, [null, null]],
      [10, [null, null]],
    ]);
  });

  it('reads them on the axis, the other way round on a reversed one', () => {
    expect(chartSideValue({ min: 17, max: 23 }, 'bottom')).toBe(17);
    expect(chartSideValue({ min: 17, max: 23 }, 'top')).toBe(23);
    expect(chartSideValue({ min: 17, max: 23, reversed: true }, 'top')).toBe(17);
    expect(chartSideValue({ max: 23 }, 'bottom')).toBeNull();
    expect(chartSideValue(undefined, 'top')).toBeNull();
  });

  it('are no series ids', () => {
    expect(chartSide('top')).toBe('top');
    expect(chartSide('bottom')).toBe('bottom');
    expect(chartSide('temperature')).toBeUndefined();
    expect(chartSide({ entity: 'sensor.a' })).toBeUndefined();
  });

  const config = (range: Record<string, unknown>, more: Partial<ChartCardExternalConfig> = {}): ChartCardExternalConfig => ({
    type: 'custom:apexcharts-card',
    series: [
      { entity: 'sensor.temperature', id: 'temperature', curve: 'stepline' },
      { entity: 'switch.heater', type: 'rangeArea', range },
    ],
    ...more,
  });

  it('are accepted as edges, but not with several y-axes of apex_config only', () => {
    expect(bandEdgesConfigError(config({ low: 'bottom', high: 'temperature' }))).toBeUndefined();
    expect(bandEdgesConfigError(config({ low: 'bottom', high: 'top' }))).toBeUndefined();
    expect(bandEdgesConfigError(config({ low: 'bottom', high: 'top' }, { apex_config: { yaxis: [{}, {}] } }))).toBe(
      'series[1]: range.low: a band along another series or up to the top or bottom needs the yaxis option of the card when apex_config has several y-axes',
    );
    expect(bandEdgesConfigError(config({ low: 'bottom', high: 'top' }, { apex_config: { yaxis: [{}, {}] }, yaxis: [{}] }))).toBeUndefined();
  });

  it('give no curve: the band takes the one of the series it follows', () => {
    const c = config({ low: 'bottom', high: 'temperature' });
    followedCurves(c.series);
    expect(c.series[1].curve).toBe('stepline');
  });

  it("make the card set the range of the y-axis when the config doesn't, from apex_config's", () => {
    expect(sideYAxes(config({ low: 'bottom', high: 'temperature' }))).toEqual([{ apex_config: { forceNiceScale: true } }]);
    expect(
      sideYAxes(config({ low: 'temperature', high: 'top' }, { apex_config: { yaxis: { min: 0, tickAmount: 4, max: '[[[ x ]]]' } } })),
    ).toEqual([{ min: 0, apex_config: { forceNiceScale: true, tickAmount: 4, max: '[[[ x ]]]' } }]);
    // A list of one y-axis is that axis, and `show` is the card's own too: it would set it otherwise
    expect(
      sideYAxes(config({ low: 'bottom', high: 'top' }, { apex_config: { yaxis: [{ max: 30, show: false, decimalsInFloat: 0 }] } })),
    ).toEqual([{ max: 30, show: false, apex_config: { forceNiceScale: true, decimalsInFloat: 0 } }]);
    // The card's yaxis already does, and series edges need nothing
    expect(sideYAxes(config({ low: 'bottom', high: 'temperature' }, { yaxis: [{}] }))).toBeUndefined();
    expect(sideYAxes(config({ low: 'temperature', high: 'temperature' }))).toBeUndefined();
  });
});
