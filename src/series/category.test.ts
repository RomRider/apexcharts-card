import { describe, expect, it } from 'vitest';
import { createCheckers } from 'ts-interface-checker';
import exportedTypeSuite from '../types/types-config-ti';
import {
  barGroup,
  categoryConfigError,
  categoryRange,
  categoryRows,
  categorySlots,
  entrySeries,
  generatedSlots,
  headerName,
  hasSlotAxis,
  headerOrder,
  isCategoryChart,
  isOneRow,
  oneRow,
  oneRowName,
  slotLane,
  treemapGroups,
  treemapSeries,
} from './category';
import { ChartCardExternalConfig } from '../types/types-config';
import { ChartCardSeriesConfig } from '../types/types';

const config = (extra: Record<string, unknown> = {}, series: Record<string, unknown>[] = [{ entity: 'sensor.a' }]) =>
  ({ type: 'custom:apexcharts-card', chart_type: 'bar', series, ...extra }) as ChartCardExternalConfig;

const rooms = {
  name: 'Temperature',
  entities: [
    { entity: 'sensor.kitchen', name: 'Kitchen' },
    { entity: 'sensor.bedroom', name: 'Bedroom' },
  ],
};

describe('isCategoryChart', () => {
  it('knows the charts whose x axis has slots', () => {
    for (const type of ['bar', 'radar', 'polarArea', 'treemap', 'funnel', 'heatmap'] as const) expect(isCategoryChart(type)).toBe(true);
    for (const type of [undefined, 'line', 'scatter', 'pie', 'donut', 'radialBar', 'timeline'] as const) {
      expect(isCategoryChart(type)).toBe(false);
    }
  });
});

describe('category options in the config', () => {
  const check = createCheckers(exportedTypeSuite).ChartCardExternalConfig;

  it('accepts the new chart types, horizontal, categories and entities', () => {
    for (const chart_type of ['bar', 'radar', 'polarArea', 'treemap', 'funnel', 'heatmap']) {
      expect(() => check.strictCheck(config({ chart_type }))).not.toThrow();
    }
    expect(() =>
      check.strictCheck(
        config({ horizontal: true, categories: ['Kitchen', 'Bedroom'] }, [
          {
            ...rooms,
            type: 'scatter',
            entities: [
              { entity: 'sensor.kitchen', name: 'Kitchen', show: { in_header: 'raw' } },
              {
                entity: 'sensor.bedroom',
                attribute: 'temperature',
                statistics: { type: 'mean', period: 'day' },
                group_by: { func: 'max' },
                transform: 'return x;',
                offset: '-1d',
                invert: true,
                state_map: { on: { value: 1 } },
                fill_raw: 'last',
                data_generator: 'return [];',
                data_action: { action: 'weather.get_forecasts' },
              },
            ],
          },
        ]),
      ),
    ).not.toThrow();
  });

  it('refuses drawing options in an entry: they belong to the series', () => {
    for (const option of [{ color: 'red' }, { type: 'line' }, { unit: '°C' }, { show: { in_legend: false } }]) {
      expect(() => check.strictCheck(config({}, [{ name: 'T', entities: [{ entity: 'sensor.a', ...option }] }]))).toThrow();
    }
  });
});

describe('categoryConfigError', () => {
  it('accepts a bar chart of series, with and without entities', () => {
    expect(categoryConfigError(config())).toBeUndefined();
    expect(categoryConfigError(config({ horizontal: true, categories: ['Kitchen'] }, [rooms, { entity: 'sensor.a' }]))).toBeUndefined();
    expect(categoryConfigError(config({}, [{ ...rooms, type: 'line' }, { entity: 'sensor.a', type: 'scatter' }]))).toBeUndefined();
  });

  it('leaves the other charts alone', () => {
    expect(categoryConfigError(config({ chart_type: undefined }, [{ entity: 'sensor.a', show: { extremas: true } }]))).toBeUndefined();
  });

  it('keeps scatter series to bar and xy charts: chart_type: scatter draws the time charts of points', () => {
    for (const chart_type of [undefined, 'line', 'scatter']) {
      expect(categoryConfigError(config({ chart_type }, [{ entity: 'sensor.a', type: 'scatter' }]))).toBe(
        'series[0].type: scatter is only supported with chart_type: bar or xy',
      );
    }
    expect(categoryConfigError(config({ chart_type: 'xy' }, [{ entity: 'sensor.a', type: 'scatter' }]))).toBeUndefined();
  });

  it('keeps entities, horizontal and categories to category charts', () => {
    for (const chart_type of [undefined, 'line', 'pie', 'timeline']) {
      expect(categoryConfigError(config({ chart_type }, [rooms]))).toBe(
        'series[0].entities is only supported with chart_type: bar, radar, polarArea, treemap, funnel, heatmap',
      );
      expect(categoryConfigError(config({ chart_type, categories: ['a'] }))).toBe(
        'categories is only supported with chart_type: bar, radar, polarArea, treemap, funnel, heatmap',
      );
    }
    expect(categoryConfigError(config({ chart_type: 'radar', horizontal: true }))).toBe(
      'horizontal is only supported with chart_type: bar',
    );
    // The default, which the editor writes when its switch is turned off
    for (const chart_type of [undefined, 'line', 'radar']) expect(categoryConfigError(config({ chart_type, horizontal: false }))).toBeUndefined();
  });

  it('refuses what needs a time axis', () => {
    const cases: [Record<string, unknown>, Record<string, unknown>, string][] = [
      [{ now: { show: true } }, {}, 'now'],
      [{ downsample: true }, {}, 'downsample'],
      [{ zoom: true }, {}, 'zoom'],
      [{}, { show: { in_brush: true } }, 'brush'],
      [{}, { show: { extremas: true } }, 'series[0].show.extremas'],
      [{}, { show: { chart_stats: ['min'] } }, 'series[0].show.chart_stats'],
      [{}, { extend_to: 'now' }, 'series[0].extend_to'],
      [{}, { time_delta: '1h' }, 'series[0].time_delta'],
      [{}, { min: 0 }, 'series[0].min'],
      [{}, { max: 100 }, 'series[0].max'],
      [{}, { range: { low: 'sensor.b' } }, 'series[0].range'],
    ];
    for (const [card, serie, name] of cases) {
      expect(categoryConfigError(config(card, [{ entity: 'sensor.a', ...serie }]))).toBe(
        `${name} is not supported with chart_type: bar`,
      );
    }
    expect(categoryConfigError(config({ now: { show: false } }))).toBeUndefined();
  });

  it('mixes columns, lines, areas and scatter on bar charts only', () => {
    expect(categoryConfigError(config({}, [{ entity: 'sensor.a', type: 'rangeArea' }]))).toBe(
      'series[0].type: rangeArea is not supported with chart_type: bar',
    );
    for (const chart_type of ['radar', 'polarArea', 'treemap', 'funnel']) {
      expect(categoryConfigError(config({ chart_type }, [{ entity: 'sensor.a', type: 'column' }]))).toBe(
        `series[0].type is not supported with chart_type: ${chart_type}`,
      );
    }
    // ApexCharts draws no columns at all when a horizontal chart has a line
    expect(categoryConfigError(config({ horizontal: true }, [{ entity: 'sensor.a', type: 'line' }]))).toBe(
      'series[0].type: line is not supported with horizontal: true',
    );
    expect(categoryConfigError(config({ horizontal: true }, [{ entity: 'sensor.a', type: 'column' }]))).toBeUndefined();
    // ApexCharts draws one value axis on horizontal bars, and sizes every bar with it
    const twoAxes = { horizontal: true, yaxis: [{ id: 'a' }, { id: 'b' }] };
    expect(categoryConfigError(config(twoAxes, [{ entity: 'sensor.a', yaxis_id: 'a' }]))).toBe('a second yaxis is not supported with horizontal: true');
    expect(categoryConfigError(config({ horizontal: true, yaxis: [{ min: 0 }] }))).toBeUndefined();
  });

  it('stacks columns of bar charts only', () => {
    expect(categoryConfigError(config({ stacked: true }))).toBeUndefined();
    expect(categoryConfigError(config({ chart_type: 'radar', stacked: true }))).toBe(
      'stacked is not supported with chart_type: radar',
    );
    expect(categoryConfigError(config({ chart_type: 'treemap' }, [{ entity: 'sensor.a', stack_group: 'a' }]))).toBe(
      'series[0].stack_group is not supported with chart_type: treemap',
    );
  });

  it('compares periods on bar and radar charts only', () => {
    expect(categoryConfigError(config({}, [{ entity: 'sensor.a', compare: true }]))).toBeUndefined();
    expect(categoryConfigError(config({ chart_type: 'radar' }, [{ entity: 'sensor.a', compare: true }]))).toBeUndefined();
    expect(categoryConfigError(config({ chart_type: 'funnel' }, [{ entity: 'sensor.a', compare: true }]))).toBe(
      'series[0].compare is not supported with chart_type: funnel',
    );
    // The range selector's compare control too: it would show, and do nothing
    const control = { range_selector: { presets: ['today'], compare: true } };
    expect(categoryConfigError(config({ chart_type: 'treemap', ...control }))).toBe('range_selector.compare is not supported with chart_type: treemap');
    expect(categoryConfigError(config({ chart_type: 'treemap', range_selector: { presets: ['today'], compare: false } }))).toBeUndefined();
    expect(categoryConfigError(config({ chart_type: 'radar', ...control }))).toBeUndefined();
  });

  it('colors by color_threshold the columns of a bar chart only, the shapes without a value of their own would vanish', () => {
    const color_threshold = [{ value: 0, color: 'red' }];
    expect(categoryConfigError(config({}, [{ ...rooms, color_threshold }]))).toBeUndefined();
    expect(categoryConfigError(config({}, [{ ...rooms, type: 'column', color_threshold }]))).toBeUndefined();
    expect(categoryConfigError(config({}, [{ ...rooms, type: 'line', color_threshold }]))).toBe(
      'series[0].color_threshold is only supported on the columns of chart_type: bar',
    );
    for (const chart_type of ['radar', 'polarArea', 'funnel', 'treemap'])
      expect(categoryConfigError(config({ chart_type }, [{ ...rooms, color_threshold }]))).toBe(
        `series[0].color_threshold is not supported with chart_type: ${chart_type}`,
      );
  });

  it("names an entry in its errors of offset and group_by.duration, not the series it becomes", () => {
    const entry = (options: Record<string, unknown>) => config({}, [{ name: 'T', entities: [{ entity: 'sensor.a' }, { entity: 'sensor.b', ...options }] }]);
    expect(categoryConfigError(entry({ offset: '1d' }))).toBe("'series[0].entities[1].offset: 1d' should start with a '+' or a '-'");
    expect(categoryConfigError(entry({ group_by: { duration: '1x' } }))).toBe("'series[0].entities[1].group_by.duration: 1x' is not a valid range of time");
    expect(categoryConfigError(entry({ offset: '-1d', group_by: { duration: '1h' } }))).toBeUndefined();
  });

  it('needs a name, entries and an entity for each entry', () => {
    expect(categoryConfigError(config({}, [{ entities: rooms.entities }]))).toBe(
      'series[0].name: a series with entities needs a name',
    );
    expect(categoryConfigError(config({}, [{ name: 'T', entities: [] }]))).toBe(
      'series[0].entities: needs at least one entry',
    );
    expect(categoryConfigError(config({}, [{ name: 'T', entities: [{ name: 'Kitchen' }] }]))).toBe(
      'series[0].entities[0].entity: needed, unless the series has one',
    );
    // The series' entity for every entry, at another offset each
    expect(
      categoryConfigError(
        config({}, [{ name: 'Energy', entity: 'sensor.energy', entities: [{ name: 'This year' }, { name: 'Last year', offset: '-1y' }] }]),
      ),
    ).toBeUndefined();
    expect(categoryConfigError(config({}, [{ name: 'T', entities: [{ name: 'Kitchen', data_generator: 'return [];' }] }]))).toBe(
      'series[0].entities[0].entity: needed, unless the series has one',
    );
    expect(categoryConfigError(config({}, [{ name: 'T', entities: [{ entity: 'sensor.a', data_action: { action: 'x.y' } }] }]))).toBe(
      'series[0].entities[0]: data_action needs a data_generator, which makes the points from its answer',
    );
  });

  it('gives each slot of a series its own label', () => {
    expect(
      categoryConfigError(config({}, [{ name: 'T', entities: [{ entity: 'sensor.a', name: 'K' }, { entity: 'sensor.b', name: 'K' }] }])),
    ).toBe("series[0].entities[1].name: 'K' is already the label of entities[0]");
    // Without names, the same entity twice would have the same friendly name
    expect(categoryConfigError(config({}, [{ name: 'T', entities: [{ entity: 'sensor.a' }, { entity: 'sensor.a' }] }]))).toBe(
      "series[0].entities[1].name: 'sensor.a' is already the label of entities[0]",
    );
  });

  it('keeps data_generator and data_action of a series with entities to its entries', () => {
    for (const option of [{ data_generator: 'return [];' }, { data_action: { action: 'x.y' } }]) {
      expect(categoryConfigError(config({}, [{ ...rooms, ...option }]))).toBe(
        `series[0].${Object.keys(option)[0]} is not supported with entities: give it to the entries`,
      );
    }
  });

  it('shows the header states of entries until the last one, not before or after now', () => {
    for (const in_header of ['before_now', 'after_now']) {
      expect(categoryConfigError(config({}, [{ ...rooms, show: { in_header } }]))).toBe(
        `series[0].show.in_header: ${in_header} is not supported with chart_type: bar`,
      );
    }
  });

  it('draws polarArea and funnel charts from one row of values', () => {
    for (const chart_type of ['polarArea', 'funnel']) {
      expect(categoryConfigError(config({ chart_type }, [rooms]))).toBeUndefined();
      expect(categoryConfigError(config({ chart_type }, [{ entity: 'sensor.a' }, { entity: 'sensor.b' }]))).toBeUndefined();
      const twoRows = `chart_type: ${chart_type} draws one series with entities or a cycle, or series of one value`;
      expect(categoryConfigError(config({ chart_type }, [rooms, { entity: 'sensor.a' }]))).toBe(twoRows);
      expect(categoryConfigError(config({ chart_type }, [rooms, rooms]))).toBe(twoRows);
      // A series out of the chart, in the header only, adds no row
      const headerOnly = { entity: 'sensor.total', show: { in_chart: false, in_header: true } };
      expect(categoryConfigError(config({ chart_type }, [rooms, headerOnly]))).toBeUndefined();
    }
    expect(categoryConfigError(config({ chart_type: 'treemap' }, [rooms, rooms, { entity: 'sensor.a' }]))).toBeUndefined();
  });
});

describe('the cycle of the series of a category chart', () => {
  const error = (series: Record<string, unknown>[], extra: Record<string, unknown> = {}) => categoryConfigError(config(extra, series));
  const power = { entity: 'sensor.a', cycle: 'day' };

  it('is for the category charts, whose slots it makes', () => {
    for (const chart_type of ['bar', 'radar', 'polarArea', 'treemap', 'funnel']) expect(error([power], { chart_type })).toBeUndefined();
    for (const chart_type of [undefined, 'donut', 'timeline']) {
      expect(error([{ entity: 'sensor.b' }, power], { chart_type })).toMatch('series[1].cycle is only supported with chart_type: bar');
    }
  });

  it('refuses one that can not be drawn', () => {
    expect(error([{ ...power, group_by: { duration: '2d' } }])).toMatch("series[0].group_by.duration: 2d doesn't fit in cycle: day");
    expect(error([{ ...rooms, cycle: 'day' }])).toMatch('series[0].cycle is not supported with entities');
  });

  it('has the same slots for all the series', () => {
    const other = (serie: object) => error([{ entity: 'sensor.b' }, power, { ...power, ...serie }]);
    expect(other({ cycle: { length: 'day', periods: 1 } })).toBeUndefined();
    expect(other({ group_by: { duration: '60min' } })).toBeUndefined();
    const message = 'series[2].cycle: its slots are not those of series[1]: the series of a card share the same length and group_by.duration';
    expect(other({ cycle: 'week' })).toBe(message);
    expect(other({ group_by: { duration: '15min' } })).toBe(message);
  });

  it('is alone in a polar area or a funnel, as a series with entities', () => {
    for (const chart_type of ['polarArea', 'funnel']) {
      expect(error([power, { entity: 'sensor.b' }], { chart_type })).toMatch('draws one series with entities or a cycle');
      expect(error([power, { entity: 'sensor.b', show: { in_chart: false } }], { chart_type })).toBeUndefined();
    }
  });
});

describe('entrySeries', () => {
  it('leaves series without entities as they are', () => {
    const series = [{ entity: 'sensor.a' }];
    expect(entrySeries(config({}, series))).toEqual(series);
  });

  it('adds a series for each entry after the series, out of the chart', () => {
    const series = entrySeries(config({}, [{ ...rooms, id: 't', color: 'red', unit: '°C' }, { entity: 'sensor.a' }]));
    expect(series).toHaveLength(4);
    // The series itself draws the entries' values: it has no value of its own in the header
    expect(series[0]).toMatchObject({ name: 'Temperature', id: 't', show: { in_header: true, legend_value: false } });
    expect(series[1]).toEqual({ entity: 'sensor.a' });
    expect(series[2]).toEqual({
      entity: 'sensor.kitchen',
      name: 'Kitchen',
      color: 'red',
      unit: '°C',
      entry_of: 0,
      slot: 0,
      show: { in_chart: false, in_brush: false, in_legend: false, offset_in_name: false, in_header: false },
    });
    expect(series[3]).toMatchObject({ entity: 'sensor.bedroom', name: 'Bedroom', entry_of: 0, slot: 1 });
  });

  it('gives each entry the options of its series, which the entry overrides', () => {
    const [, entry] = entrySeries(
      config({}, [
        {
          name: 'Energy',
          entity: 'sensor.energy',
          attribute: 'total',
          group_by: { func: 'max', duration: '1d' },
          transform: 'return x;',
          entities: [{ name: 'Last year', offset: '-1y', group_by: { func: 'min' } }],
        },
      ]),
    );
    expect(entry).toMatchObject({
      entity: 'sensor.energy',
      attribute: 'total',
      transform: 'return x;',
      offset: '-1y',
      group_by: { func: 'min', duration: '1d' },
    });
  });

  it('names an entry without a name after its entity, not after its series', () => {
    const [, entry] = entrySeries(config({}, [{ name: 'T', entities: [{ entity: 'sensor.a' }] }]));
    expect(entry.name).toBeUndefined();
  });

  it("keeps the series' own in_header: false, which hides its name", () => {
    const own = (show?: object) => entrySeries(config({}, [{ ...rooms, show }] as never))[0].show?.in_header;
    expect([own(), own({ in_header: 'raw' }), own({ in_header: true }), own({ in_header: false })]).toEqual([true, true, true, false]);
  });

  it('shows entries in the header with show.in_header, of the series or the entry', () => {
    const series = entrySeries(
      config({}, [
        {
          name: 'T',
          show: { in_header: true, datalabels: true },
          entities: [{ entity: 'sensor.a' }, { entity: 'sensor.b', show: { in_header: false } }, { entity: 'sensor.c', show: { in_header: 'raw' } }],
        },
      ]),
    );
    expect(series[0].show).toMatchObject({ in_header: true, datalabels: true });
    expect(series.slice(1).map((serie) => serie.show?.in_header)).toEqual([true, false, 'raw']);
  });

  it('keeps no compare, id or entities in an entry', () => {
    const [, entry] = entrySeries(config({}, [{ ...rooms, id: 't', compare: true }]));
    expect(entry).not.toHaveProperty('id');
    expect(entry).not.toHaveProperty('compare');
    expect(entry).not.toHaveProperty('entities');
  });
});

describe('the entries of a polar area or a funnel in the header', () => {
  const inHeader = (card: Record<string, unknown>, serie: object = {}) =>
    entrySeries(config(card, [{ ...rooms, ...serie }] as never)).filter((own) => (own as { entry_of?: number }).entry_of !== undefined).map((own) => own.show?.in_header);

  it('are there by default in the modern layout, whose header is the legend', () => {
    for (const chart_type of ['polarArea', 'funnel']) {
      expect(new Set(inHeader({ chart_type }))).toEqual(new Set([true]));
      expect(new Set(inHeader({ chart_type, layout: 'modern' }))).toEqual(new Set([true]));
      // The legend of the others names them
      for (const layout of ['classic', 'minimal', 'default']) expect(new Set(inHeader({ chart_type, layout }))).toEqual(new Set([false]));
    }
    for (const chart_type of ['bar', 'radar', 'treemap']) expect(new Set(inHeader({ chart_type }))).toEqual(new Set([false]));
  });

  it('are not when the series says so, nor those of a series that is not drawn', () => {
    expect(new Set(inHeader({ chart_type: 'polarArea' }, { show: { in_header: false } }))).toEqual(new Set([false]));
    expect(new Set(inHeader({ chart_type: 'polarArea' }, { show: { in_header: 'raw' } }))).toEqual(new Set(['raw']));
    expect(new Set(inHeader({ chart_type: 'polarArea' }, { show: { in_chart: false } }))).toEqual(new Set([false]));
  });
});

describe('entrySeries of the compared copies', () => {
  // As compareSeries gives them: the series, then its copy over the previous period
  const compared = (entities: object[]) =>
    entrySeries({
      type: 'custom:apexcharts-card',
      chart_type: 'bar',
      series: [
        { name: 'T', show: { in_header: true }, entities },
        { name: 'T', offset: '-1d', compare_of: 0, show: { in_header: false, offset_in_name: true }, entities },
      ] as ChartCardExternalConfig['series'],
    }) as (ChartCardSeriesConfig & { compare_of?: number })[];

  it('makes the entries of a copy copies of the entries of its series, out of the header', () => {
    const series = compared([{ entity: 'sensor.a' }, { entity: 'sensor.b', show: { in_header: true } }]);
    expect(series.map((serie) => [serie.entity, serie.entry_of, serie.compare_of, serie.offset, serie.show?.in_header])).toEqual([
      [undefined, undefined, undefined, undefined, true],
      [undefined, undefined, 0, '-1d', false],
      ['sensor.a', 0, undefined, undefined, true],
      ['sensor.b', 0, undefined, undefined, true],
      ['sensor.a', 1, 2, '-1d', false],
      ['sensor.b', 1, 3, '-1d', false],
    ]);
  });

  it("leaves out of a copy the entries with an offset of their own, which isn't compared", () => {
    const series = compared([{ entity: 'sensor.a', offset: '-1w' }, { entity: 'sensor.b' }]);
    expect(series.map((serie) => [serie.entity, serie.entry_of, serie.slot, serie.compare_of])).toEqual([
      [undefined, undefined, undefined, undefined],
      [undefined, undefined, undefined, 0],
      ['sensor.a', 0, 0, undefined],
      ['sensor.b', 0, 1, undefined],
      ['sensor.b', 1, 1, 3],
    ]);
  });
});

describe('headerName', () => {
  const names = ['Temperature', 'Panel', 'Kitchen'];
  const name = (index: number) => names[index];

  it("names an entry after its series and its slot, a series after itself", () => {
    expect(headerName({ index: 2, entry_of: 0 } as ChartCardSeriesConfig, name)).toBe('Temperature · Kitchen');
    expect(headerName({ index: 1 } as ChartCardSeriesConfig, name)).toBe('Panel');
  });
});

describe('headerOrder', () => {
  it("puts the entries of a series in its place, in the config's order", () => {
    const series = [{ index: 0 }, { index: 1 }, { index: 2 }, { index: 3, entry_of: 0 }, { index: 4, entry_of: 0 }, { index: 5, entry_of: 2 }];
    const order = headerOrder(series as ChartCardSeriesConfig[]).map((serie) => serie.index);
    expect(order).toEqual([0, 3, 4, 1, 2, 5]);
  });
});

describe('categorySlots', () => {
  it('puts the labels in order of appearance, a row of values each series', () => {
    expect(
      categorySlots(undefined, [
        { labels: ['Kitchen', 'Bedroom'], values: [21, 19], indexes: [2, 3] },
        { labels: ['Bedroom', 'Office'], values: [50, 45], indexes: [4, 5] },
      ]),
    ).toEqual({
      labels: ['Kitchen', 'Bedroom', 'Office'],
      data: [
        [21, 19, null],
        [null, 50, 45],
      ],
      // The series of each value, for its unit and its states
      sources: [
        [2, 3, undefined],
        [undefined, 4, 5],
      ],
    });
  });

  it('starts with `categories`, in their order, kept when empty', () => {
    expect(categorySlots(['Office', 'Garage', 'Kitchen'], [{ labels: ['Kitchen', 'Bedroom'], values: [21, 19], indexes: [1, 2] }])).toEqual({
      labels: ['Office', 'Garage', 'Kitchen', 'Bedroom'],
      data: [[null, null, 21, 19]],
      sources: [[undefined, undefined, 1, 2]],
    });
  });
});

describe('categoryRows', () => {
  const filled = (series: Record<string, unknown>[]) => {
    const all = entrySeries(config({}, series));
    return all.map((serie, index) => ({ ...serie, index, show: { in_chart: true, ...serie.show } })) as unknown as Parameters<
      typeof categoryRows
    >[0];
  };

  it('gives a series its entries, in order, and a series without entities its own value', () => {
    const series = filled([rooms, { entity: 'sensor.a', name: 'Panel' }]);
    const values: Record<number, number | null> = { 1: 7, 2: 21, 3: null };
    const rows = categoryRows(series, (index) => values[index] ?? null, (serie) => String(serie.name));
    expect(rows).toEqual([
      { labels: ['Kitchen', 'Bedroom'], values: [21, null], indexes: [2, 3] },
      { labels: ['Panel'], values: [7], indexes: [1] },
    ]);
  });

  it("keeps apart the labels that only repeat once named: two entries of a series, or two series of their own", () => {
    // Entities of the same friendly name, and two series named alike
    const series = filled([
      { name: 'T', entities: [{ entity: 'sensor.a' }, { entity: 'sensor.b' }] },
      { entity: 'sensor.c', name: 'Kitchen' },
      { entity: 'sensor.d', name: 'Kitchen' },
    ]);
    const label = (serie: ChartCardSeriesConfig) => (serie.entry_of === undefined ? String(serie.name) : 'Temperature');
    const rows = categoryRows(series, () => 1, label);
    expect(rows.map((row) => row.labels)).toEqual([['Temperature', 'Temperature\u200B'], ['Kitchen'], ['Kitchen\u200B']]);
    // The slot of a series with entities is shared: an entry and a series of their own may have the same label
    const shared = categoryRows(filled([rooms, { entity: 'sensor.c', name: 'Kitchen' }]), () => 1, (serie) => String(serie.name));
    expect(shared.map((row) => row.labels)).toEqual([['Kitchen', 'Bedroom'], ['Kitchen']]);
  });

  it("puts a previous period in the slot of its series or entry, its label made unique too", () => {
    const series = filled([
      { entity: 'sensor.c', name: 'Kitchen' },
      { entity: 'sensor.d', name: 'Kitchen' },
    ]);
    // compareSeries' copy of the second series, after the series
    const copy = { ...series[1], index: 2, compare_of: 1, offset: '-1d' } as ChartCardSeriesConfig;
    const rows = categoryRows([...series, copy], () => 1, (serie) => String(series[serie.compare_of ?? serie.index].name));
    expect(rows.map((row) => row.labels)).toEqual([['Kitchen'], ['Kitchen\u200B'], ['Kitchen\u200B']]);
  });

  it('draws the opposite of an inverted value, of the series or of an entry', () => {
    const series = filled([
      { name: 'T', invert: true, entities: [{ entity: 'sensor.a', name: 'A' }, { entity: 'sensor.b', name: 'B', invert: false }] },
    ]);
    expect(categoryRows(series, () => 5, (serie) => String(serie.name))).toEqual([{ labels: ['A', 'B'], values: [-5, 5], indexes: [1, 2] }]);
  });

  it('gives a series whose data_generator names slots a slot per name, shared with the others of that name', () => {
    const series = filled([
      { entity: 'sensor.a', name: 'Energy', invert: true },
      { entity: 'sensor.b', name: 'Kitchen' },
    ]);
    const named = (index: number) => (index === 0 ? ([['Kitchen', 4], ['Office', null]] as [string, number | null][]) : undefined);
    expect(categoryRows(series, () => 7, (serie) => String(serie.name), named)).toEqual([
      { labels: ['Kitchen', 'Office'], values: [-4, null], indexes: [0, 0] },
      { labels: ['Kitchen'], values: [7], indexes: [1] },
    ]);
  });
});

describe('generatedSlots', () => {
  it('reads the points named by text as slots, in the order of their names, the last value of a name', () => {
    const points = [
      ['Kitchen', 4],
      ['2026-12-23', 2],
      ['Kitchen', 5],
      ['Office', null],
    ];
    expect(generatedSlots(points, 'series[0]')).toEqual({
      slots: [
        ['Kitchen', 5],
        ['2026-12-23', 2],
        ['Office', null],
      ],
    });
  });

  it('gives nothing for times, numbers or Dates read as numbers, nor for no points', () => {
    expect(generatedSlots([[1, 2], null, [3, 4]], 'series[0]', 'cycle')).toBeUndefined();
    expect(generatedSlots([], 'series[0]', 'cycle')).toBeUndefined();
  });

  it('leaves out the points that are nothing, as among times', () => {
    expect(generatedSlots([['A', 1], null, undefined], 'series[0]')).toEqual({ slots: [['A', 1]] });
  });

  it('refuses names among times, and names with a group_by func, which needs times', () => {
    expect(generatedSlots([['A', 1], [2, 3]], 'series[1]')).toEqual({
      slots: [],
      error: 'series[1].data_generator: gives both slot names and times. On a category chart, a time is a number or a Date, not text',
    });
    expect(generatedSlots([['A', 1]], 'series[1]', 'group_by.func')).toEqual({
      slots: [],
      error: 'series[1].group_by.func: needs times, and the data_generator gives slot names',
    });
  });
});

describe('oneRowName', () => {
  it('names the row after its only series with entities or names, not after series of their own', () => {
    expect(oneRowName([{ index: 0, entities: [] }] as never, ['T'])).toBe('T');
    expect(oneRowName([{ index: 0 }] as never, ['T'], [{ slots: [['A', 1]] }])).toBe('T');
    expect(oneRowName([{ index: 0 }] as never, ['T'], [{}])).toBe('');
    expect(oneRowName([{ index: 0 }, { index: 1 }] as never, ['A', 'B'], [{}, {}])).toBe('');
  });
});

describe('barGroup', () => {
  const card = (extra: Record<string, unknown> = {}) => ({ stacked: false, ...extra }) as Parameters<typeof barGroup>[0];

  it('sets the columns of each series side by side, those of single slots in one group', () => {
    expect(barGroup(card(), { index: 0, type: 'column', entities: [] } as never)).toBe('series 0');
    expect(barGroup(card(), { index: 3, type: 'column' } as never)).toBe('slots');
  });

  it('stacks all the columns with stacked, or by stack_group as in time charts', () => {
    expect(barGroup(card(), { index: 0, type: 'column', stack_group: 'g', entities: [] } as never)).toBe('series 0');
    expect(barGroup(card({ stacked: true }), { index: 0, type: 'column', entities: [] } as never)).toBe('stacked');
    expect(barGroup(card({ stacked: true }), { index: 0, type: 'column', stack_group: 'g' } as never)).toBe('g');
  });

  it('gives a series of several slots its group: with entities, or a data_generator that names them', () => {
    expect(barGroup(card(), { index: 2, type: 'column' } as never, true)).toBe('series 2');
    expect(barGroup(card(), { index: 2, type: 'column', entities: [] } as never, false)).toBe('slots');
    expect(barGroup(card({ stacked: true }), { index: 2, type: 'column' } as never, true)).toBe('stacked');
  });

  it('sets the columns of a previous period beside those of the series, in their slot', () => {
    expect(barGroup(card(), { index: 4, type: 'column', compare_of: 1, offset: '-1d' } as never)).toBe('slots -1d');
    expect(barGroup(card(), { index: 4, type: 'column', compare_of: 1, offset: '-1d', entities: [] } as never)).toBe('series 4');
  });

  it('gives no group to lines, areas and points', () => {
    for (const type of ['line', 'area', 'scatter']) expect(barGroup(card(), { index: 0, type } as never)).toBeUndefined();
  });
});

describe('oneRow', () => {
  it('puts the values of all the rows in one, with the series of each: the slices of a polar area, the stages of a funnel', () => {
    const slots = {
      labels: ['Garage', 'Kitchen', 'Panel'],
      data: [
        [null, 21, null],
        [null, null, 7],
      ],
      sources: [
        [undefined, 0, undefined],
        [undefined, undefined, 1],
      ],
    };
    expect(oneRow(slots)).toEqual({ labels: ['Garage', 'Kitchen', 'Panel'], data: [[null, 21, 7]], sources: [[undefined, 0, 1]] });
    expect(['polarArea', 'funnel'].every((type) => isOneRow(type as never))).toBe(true);
    expect(['bar', 'radar', 'pie', undefined].some((type) => isOneRow(type as never))).toBe(false);
  });
});

describe('treemapGroups', () => {
  const rooms = { labels: ['Kitchen', 'Bedroom', 'Hall'], values: [21, null, 9], indexes: [3, 4, 5] };
  const panel = { labels: ['Panel'], values: [7], indexes: [1] };
  const garage = { labels: ['Garage'], values: [12], indexes: [2] };

  it("makes a group of a series' entries, named after it, and one of the series of their own, at the first one's place", () => {
    const groups = treemapGroups(undefined, [panel, rooms, garage], ['Panel', 'Rooms', 'Garage'], [false, true, false]);
    expect(groups).toEqual([
      { name: '', labels: ['Panel', 'Garage'], values: [7, 12], sources: [1, 2] },
      // A slot without a value has no tile
      { name: 'Rooms', labels: ['Kitchen', 'Hall'], values: [21, 9], sources: [3, 5] },
    ]);
  });

  it('lays out the tiles of each group in the order of categories, then the others in theirs', () => {
    const groups = treemapGroups(['Hall', 'Garage'], [rooms, panel, garage], ['Rooms', 'Panel', 'Garage'], [true, false, false]);
    expect(groups.map((group) => group.labels)).toEqual([
      ['Hall', 'Kitchen'],
      ['Garage', 'Panel'],
    ]);
  });

  it('keeps two series of the same name, each its tile', () => {
    const groups = treemapGroups(undefined, [panel, { ...panel, values: [3], indexes: [2] }], ['Panel', 'Panel'], [false, false]);
    expect(groups).toEqual([{ name: '', labels: ['Panel', 'Panel'], values: [7, 3], sources: [1, 2] }]);
  });
});

describe('treemapSeries', () => {
  it('gives ApexCharts a series of tiles per group, a tile its own colour where `fill` gives one', () => {
    const groups = [
      { name: '', labels: ['Panel'], values: [7], sources: [1] },
      { name: 'Rooms', labels: ['Kitchen', 'Hall'], values: [21, 9], sources: [3, 5] },
    ];
    expect(treemapSeries(groups, (source) => (source === 1 ? 'teal' : undefined))).toEqual([
      { name: '', data: [{ x: 'Panel', y: 7, fillColor: 'teal' }] },
      {
        name: 'Rooms',
        data: [
          { x: 'Kitchen', y: 21, fillColor: undefined },
          { x: 'Hall', y: 9, fillColor: undefined },
        ],
      },
    ]);
  });
});

describe('hasSlotAxis', () => {
  it('is true for the charts of series over slots: their axis, or a radar’s axes', () => {
    expect(['bar', 'radar'].every((type) => hasSlotAxis(type as never))).toBe(true);
    expect(['polarArea', 'treemap', 'funnel', 'pie', 'line', undefined].some((type) => hasSlotAxis(type as never))).toBe(false);
  });
});

describe('slotLane', () => {
  // ApexCharts' state as slotLane reads it: the values of each series by slot, their groups, the hidden series
  const chart = (series: (number | null)[][], groups: number[], hidden: number[] = [], lines: number[] = []) => ({
    seriesData: { series },
    labelData: { seriesGroupIndex: groups },
    globals: { barGroups: [...new Set(groups.filter((_, r) => !lines.includes(r)))], collapsedSeriesIndices: hidden },
  });
  // The place of each series in each slot; -1: ApexCharts' own, for a series without a value there
  const places = (w: ReturnType<typeof chart>, order: number[]) =>
    w.seriesData.series.map((data, r) => data.map((_, j) => slotLane(order)(w, r, j, -1)));
  // Avg in Temperature and Humidity, Random alone in its slot, then the 2 previous periods of Avg
  const avg = [15, 54, null];
  const order = [0, 1, 0, 0];

  it('closes up the groups with a value in each slot, in its middle, the previous periods beside their series', () => {
    expect(places(chart([avg, [null, null, 100], avg, avg], [0, 1, 2, 3]), order)).toEqual([
      [0.5, 0.5, -1],
      [-1, -1, 1.5],
      [1.5, 1.5, -1],
      [2.5, 2.5, -1],
    ]);
  });

  it('puts a series after the previous periods of the one before it', () => {
    expect(places(chart([avg, [null, 30, 100], avg, avg], [0, 1, 2, 3]), order).map((data) => data[1])).toEqual([0, 3, 1, 2]);
  });

  it('keeps the place of a zero, not of a hidden series (ApexCharts sets its values to 0)', () => {
    expect(places(chart([avg, [null, 0, 100], avg, avg], [0, 1, 2, 3]), order)[1][1]).toBe(3);
    const hidden = places(chart([avg, [0, 0, 0], avg, avg], [0, 1, 2, 3], [1]), order);
    expect(hidden.map((data) => data[1])).toEqual([0.5, -1, 1.5, 2.5]);
  });

  it('gives one place to the columns stacked in a group', () => {
    expect(places(chart([[1], [2], [3]], [0, 0, 1]), [0, 1, 2])).toEqual([[0], [0], [1]]);
  });

  it('leaves the lines out', () => {
    expect(places(chart([[1, null], [5, 5], [null, 2]], [0, 1, 2], [], [1]), [0, 1, 2])).toEqual([
      [0.5, -1],
      [-1, -1],
      [-1, 0.5],
    ]);
  });
});

describe('categoryRange', () => {
  it('gives the lowest and the highest value, with their slots', () => {
    expect(categoryRange([12, null, 7, 15], false, false)).toEqual({ min: [2, 7], max: [3, 15] });
    expect(categoryRange([null, null], false, false)).toBeUndefined();
  });

  it('starts the columns at zero, as ApexCharts does', () => {
    expect(categoryRange([12, 7], false, true)).toEqual({ min: [0, 0], max: [0, 12] });
    expect(categoryRange([-3, -7], false, true)).toEqual({ min: [1, -7], max: [0, 0] });
  });

  it('gives the range of the values before invert, which the y-axis turns over', () => {
    // Drawn at -12 and -7
    expect(categoryRange([-12, -7], true, false)).toEqual({ min: [1, 7], max: [0, 12] });
  });
});

describe('categorySlots with values that are no numbers', () => {
  it('leaves NaN and Infinity empty: 0 / 0, or parseFloat of nothing', () => {
    const rows = [{ labels: ['a', 'b', 'c', 'd'], values: [5, NaN, 1, Infinity], indexes: [0, 0, 0, 0] }];
    expect(categorySlots(undefined, rows).data).toEqual([[5, null, 1, null]]);
  });
});

describe('a heatmap in the config', () => {
  const heatmap = (series: Record<string, unknown>[], extra: Record<string, unknown> = {}) => categoryConfigError(config({ chart_type: 'heatmap', ...extra }, series));
  const usual = { entity: 'sensor.a', cycle: 'day' };

  it('takes series that have columns: a cycle, entities or a data_generator', () => {
    expect(heatmap([usual, usual])).toBeUndefined();
    expect(heatmap([rooms, { ...rooms, name: 'Humidity' }])).toBeUndefined();
    expect(heatmap([{ entity: 'sensor.a', data_generator: 'return [];' }])).toBeUndefined();
    expect(heatmap([usual, { entity: 'sensor.a' }])).toBe('series[1]: a heatmap needs columns, from a cycle, entities or a data_generator');
    // In the header only: no row
    expect(heatmap([usual, { entity: 'sensor.a', show: { in_chart: false } }])).toBeUndefined();
  });

  it('splits its only series into rows, which other charts refuse', () => {
    const rows = { ...usual, rows: 'day' };
    expect(heatmap([rows])).toBeUndefined();
    expect(heatmap([rows, { entity: 'sensor.a', show: { in_chart: false } }])).toBeUndefined();
    expect(heatmap([rows, usual])).toBe('series[0].rows: a heatmap draws one series with rows, or several without');
    expect(categoryConfigError(config({}, [rows]))).toBe('series[0].rows is only supported with chart_type: heatmap');
    expect(categoryConfigError(config({ chart_type: 'line' }, [{ entity: 'sensor.a', rows: 'day' }]))).toBe('series[0].rows is only supported with chart_type: heatmap');
  });

  it('has one scale of colours', () => {
    const warm = [{ value: 20, color: 'red' }];
    expect(heatmap([{ ...usual, color_threshold: warm }, { ...usual, color_threshold: warm }])).toBeUndefined();
    expect(heatmap([{ ...usual, color_threshold: warm }, usual])).toBe(
      'series[1].color_threshold is not that of series[0]: a heatmap has one scale of colors, set it in all_series_config',
    );
  });

  it('refuses what it has not: a value axis, stacks, previous periods, opposite values', () => {
    expect(heatmap([usual], { yaxis: [{ min: 0 }] })).toBe('yaxis is not supported with chart_type: heatmap');
    expect(heatmap([usual], { stacked: true })).toBe('stacked is not supported with chart_type: heatmap');
    expect(heatmap([{ ...usual, compare: true }])).toBe('series[0].compare is not supported with chart_type: heatmap');
    expect(heatmap([{ ...usual, invert: true }])).toBe('series[0].invert is not supported with chart_type: heatmap');
    expect(heatmap([{ ...rooms, entities: [{ entity: 'sensor.a', invert: true }] }])).toBe('series[0].entities[0].invert is not supported with chart_type: heatmap');
    expect(heatmap([{ ...usual, type: 'column' }])).toBe('series[0].type is not supported with chart_type: heatmap');
  });

  it('has no value of its series in the header, but of those out of the chart', () => {
    const all = entrySeries(config({ chart_type: 'heatmap' }, [{ ...usual, show: { in_header: 'raw' } }, { entity: 'sensor.a', show: { in_chart: false } }]));
    expect(all.map((serie) => serie.show?.in_header)).toEqual([false, undefined]);
  });
});
