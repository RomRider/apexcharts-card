import { beforeAll, describe, expect, it, vi } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';

// The slots of a bar chart drawn by the card, from the current states (no history). Same browser stubs as card-hass.test.ts
let Card: any;
beforeAll(async () => {
  const g = globalThis as any;
  g.window ??= g;
  g.HTMLElement ??= class {};
  g.Element ??= g.HTMLElement;
  g.document ??= { createElement: () => ({}), createTreeWalker: () => ({}), createComment: () => ({}), querySelector: () => null };
  g.getComputedStyle ??= () => ({ getPropertyValue: () => '' });
  const defined: Record<string, any> = {};
  g.customElements ??= { define: (name: string, c: any) => (defined[name] = c), get: (name: string) => defined[name] };
  await import('../apexcharts-card');
  Card = g.customElements.get('apexcharts-card');
});

const state = (entity_id: string, value: string, friendly_name: string) => ({
  entity_id,
  state: value,
  attributes: { friendly_name },
  last_updated: '2026-12-23T10:00:00Z',
  last_changed: '2026-12-23T10:00:00Z',
});
const hass = {
  states: {
    'sensor.kitchen': state('sensor.kitchen', '21', 'Kitchen'),
    'sensor.bedroom': state('sensor.bedroom', '19', 'Bedroom'),
    'sensor.panel': state('sensor.panel', '7', 'Panel'),
    'binary_sensor.front': state('binary_sensor.front', 'on', 'Front'),
    'binary_sensor.back': state('binary_sensor.back', 'off', 'Back'),
    'sensor.mode': state('sensor.mode', 'eco', 'Mode'),
  },
  language: 'en',
  locale: {},
  config: { time_zone: 'UTC' },
} as unknown as HomeAssistant;

// `previous`: the state of each entity in the history Home Assistant gives, which the series with an offset load
const drawn = async (card: Record<string, unknown>, previous: Record<string, string> = {}) => {
  const c = new Card();
  c._initialLoad = vi.fn();
  c.setConfig({ type: 'custom:apexcharts-card', chart_type: 'bar', cache: false, ...card });
  c.hass = {
    ...hass,
    callApi: async (_method: string, url: string) => {
      const [, from, entity] = /history\/period\/([^?]+)\?filter_entity_id=([^&]+)/.exec(url) ?? [];
      const at = decodeURIComponent(from);
      return [[{ entity_id: entity, state: previous[entity], attributes: {}, last_changed: at, last_updated: at }]];
    },
  };
  const { start, end } = c._getSpanDates();
  await c._loadSeries(start, end, Date.now());
  return { card: c, ...c._categoryData() };
};

// What the card sends ApexCharts once the data is there
const sent = async (config: Record<string, unknown>) => {
  const { card } = await drawn(config);
  const updateOptions = vi.fn();
  card._apexChart = {
    w: { globals: { collapsedSeriesIndices: [], ancillaryCollapsedSeriesIndices: [] } },
    getState: () => ({}),
    updateOptions,
    update: vi.fn(),
  };
  Object.defineProperty(card, 'updateComplete', { value: Promise.resolve(true) });
  card._redrawGradientFills = vi.fn();
  await card._updateData('loaded');
  expect(updateOptions).toHaveBeenCalledTimes(1);
  return updateOptions.mock.calls[0][0];
};

// The names of the states in the header, and whether each has a value
const inHeader = (card: any) =>
  card._config.series.filter((serie: any) => card._stateShown(serie)).map((serie: any) => [card._headerName(serie), !card._onlyName(serie)]);

describe('a bar chart', () => {
  it('draws a series with entities and a series of its own in their slots', async () => {
    const { slots, card } = await drawn({
      series: [
        { name: 'Temperature', entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom', name: 'Room' }] },
        { entity: 'sensor.panel' },
      ],
    });
    expect(slots).toEqual({
      labels: ['Kitchen', 'Room', 'Panel'],
      data: [
        [21, 19, null],
        [null, null, 7],
      ],
      sources: [
        [2, 3, undefined],
        [undefined, undefined, 1],
      ],
    });
    // The unit and the states of a value are those of its entry
    expect(card._slotSerie(0, 1)).toBe(card._config.series[3]);
    expect(card._slotSerie(1, 2)).toBe(card._config.series[1]);
    expect(card._slotSerie(1, 0)).toBeUndefined();
    // The series with entities loads nothing of its own
    expect(card._graphs.map((graph: unknown) => !!graph)).toEqual([false, true, true, true]);
  });

  it("warns of no missing entity for a series with entities, which takes its first entry's", async () => {
    const { card } = await drawn({ series: [{ name: 'T', entities: [{ entity: 'sensor.kitchen' }] }] });
    expect(card._warning).toBe(false);
    expect(card._entities[0]).toBe(hass.states['sensor.kitchen']);
    const missing = await drawn({ series: [{ name: 'T', entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.none' }] }] });
    expect(missing.card._warning).toBe(true);
  });

  it("shows the states of the entries in the header with show.in_header, in their series' colour", async () => {
    const { card } = await drawn({
      header: { show: true, show_states: true },
      series: [
        {
          name: 'Temperature',
          show: { in_header: true },
          entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom', show: { in_header: false } }],
        },
        { entity: 'sensor.panel', color: 'red' },
        { name: 'Raw', entities: [{ entity: 'sensor.panel', show: { in_header: 'raw' } }] },
      ],
    });
    const shown = card._config.series.filter((serie: any) => card._stateShown(serie)).map((serie: any) => serie.index);
    // Kitchen and the panel's entry: not the series with entities, not Bedroom
    expect(shown).toEqual([1, 3, 5]);
    expect(card._headerState[3]).toBe(21);
    expect(card._headerState[5]).toBe(7);
    expect(card._headerName(card._config.series[3])).toBe('Temperature · Kitchen');
    expect(card._headerName(card._config.series[5])).toBe('Raw · Panel');
    expect(card._headerName(card._config.series[1])).toBe('Panel');
    // An entry has the colour its series draws it with
    expect(card._headerColors[3]).toBe(card._headerColors[0]);
    expect(card._headerColors[4]).toBe(card._headerColors[0]);
    expect(card._headerColors[5]).toBe(card._headerColors[2]);
    expect(card._headerColors[1]).not.toBe(card._headerColors[0]);
  });

  it('shows the names of the series with entities in the header, which a tap hides', async () => {
    const entities = [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom' }];
    const { card } = await drawn({ series: [{ name: 'T', entities }, { entity: 'sensor.panel' }, { name: 'U', entities }] });
    expect(inHeader(card)).toEqual([
      ['T', false],
      ['Panel', true],
      ['U', false],
    ]);
    const handle = vi.spyOn(card, '_handleAction').mockImplementation(() => undefined);
    card._stateEntry(card._config.series[2]).onAction({ detail: { action: 'tap' } });
    // No entity of its own: no more-info either
    expect(handle).toHaveBeenCalledWith(expect.anything(), { tap_action: { action: 'toggle-series' } }, undefined, 2, 2);
    // The header of names is compact, on the left, unless the card sets it
    expect(card._statesHeader()).toMatchObject({ mode: 'compact', states_align: 'start' });
    const { card: own } = await drawn({ header: { mode: 'stacked' }, series: [{ name: 'T', entities }, { entity: 'sensor.panel' }] });
    expect(own._statesHeader()).toMatchObject({ mode: 'stacked', states_align: 'start' });
    const { card: values } = await drawn({ series: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.panel' }] });
    expect(values._statesHeader().mode).toBeUndefined();
  });

  it('hides, shows and highlights the series of an entry from its state in the header', async () => {
    const { card } = await drawn({
      series: [{ name: 'T', show: { in_header: true }, entities: [{ entity: 'sensor.kitchen' }] }, { entity: 'sensor.panel' }],
    });
    const kitchen = card._config.series[2];
    expect(card._stateEntry(kitchen).classes).not.toContain('hidden');
    card._hiddenInChart = [0];
    expect(card._stateEntry(kitchen).classes).toContain('hidden');
    const handle = vi.spyOn(card, '_handleAction').mockImplementation(() => undefined);
    card._stateEntry(kitchen).onAction({ detail: { action: 'tap' } });
    // Its own entity for the other actions, its series in the chart, the series' compared periods
    expect(handle).toHaveBeenCalledWith(expect.anything(), expect.anything(), 'sensor.kitchen', 0, 0);
  });

  it('counts the entries in the header in the minimum rows of the card, not their series', () => {
    const minRows = (series: unknown[]) => {
      const c = new Card();
      c.setConfig({ type: 'custom:apexcharts-card', chart_type: 'bar', grid_options: { columns: 6 }, header: { show: true, show_states: true }, series });
      return c.getGridOptions().min_rows;
    };
    const entities = ['sensor.kitchen', 'sensor.bedroom', 'sensor.panel', 'sensor.none'].map((entity, index) => ({ entity, name: `E${index}` }));
    const none = minRows([{ entity: 'sensor.panel', show: { in_header: false } }]);
    expect(minRows([{ name: 'T', entities }])).toBe(none);
    expect(minRows([{ name: 'T', show: { in_header: true }, entities }])).toBeGreaterThan(minRows([{ entity: 'sensor.panel' }]));
    // Two such series are named in the header, on a line
    expect(minRows([{ name: 'T', entities }, { name: 'U', entities }])).toBeGreaterThan(none);
    expect(minRows([{ name: 'T', entities }, { name: 'U', entities }])).toBeLessThan(minRows([{ name: 'T', show: { in_header: true }, entities }]));
  });

  it('draws the previous period of each slot beside it, and compares the header with it', async () => {
    const { slots, card } = await drawn(
      {
        header: { show: true, show_states: true },
        series: [
          {
            name: 'Temperature',
            compare: true,
            show: { in_header: true },
            entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom', name: 'Room' }],
          },
          { entity: 'sensor.panel', compare: true },
        ],
      },
      { 'sensor.kitchen': '20', 'sensor.bedroom': '18', 'sensor.panel': '6' },
    );
    // The series, their copies over the 24h before, the entries of the series, then those of its copy
    expect(card._config.series.map((serie: any) => [serie.entity, serie.compare_of, serie.entry_of])).toEqual([
      [undefined, undefined, undefined],
      ['sensor.panel', undefined, undefined],
      [undefined, 0, undefined],
      ['sensor.panel', 1, undefined],
      ['sensor.kitchen', undefined, 0],
      ['sensor.bedroom', undefined, 0],
      ['sensor.kitchen', 4, 2],
      ['sensor.bedroom', 5, 2],
    ]);
    expect(slots).toEqual({
      labels: ['Kitchen', 'Room', 'Panel'],
      data: [
        [21, 19, null],
        [null, null, 7],
        [20, 18, null],
        [null, null, 6],
      ],
      sources: [
        [4, 5, undefined],
        [undefined, undefined, 1],
        [6, 7, undefined],
        [undefined, undefined, 3],
      ],
    });
    // The header compares each state with its previous period's
    expect(card._comparedValues[4]).toBe(20);
    expect(card._comparedValues[5]).toBe(18);
    expect(card._comparedValues[1]).toBe(6);
    expect(card._renderCompared(card._config.series[4])?.offset).toBe('-24h');
  });

  it('starts with the categories', async () => {
    const { slots } = await drawn({ categories: ['Garage', 'Room'], series: [{ name: 'T', entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom', name: 'Room' }] }] });
    expect(slots).toEqual({ labels: ['Garage', 'Room', 'Kitchen'], data: [[null, 19, 21]], sources: [[undefined, 2, 1]] });
  });
});

describe('the slots of entries with an offset', () => {
  it("are those of their names, without the offset, which the series' name in the header shows once", async () => {
    const rooms = [
      { entity: 'sensor.kitchen', name: 'Kitchen' },
      { entity: 'sensor.bedroom', name: 'Bedroom' },
    ];
    const { slots, card } = await drawn(
      {
        categories: ['Kitchen', 'Bedroom'],
        series: [
          { name: 'Today', entities: rooms },
          { name: 'Yesterday', offset: '-1d', show: { in_header: true }, entities: rooms },
        ],
      },
      { 'sensor.kitchen': '18', 'sensor.bedroom': '17' },
    );
    expect(slots.labels).toEqual(['Kitchen', 'Bedroom']);
    expect(slots.data).toEqual([
      [21, 19],
      [18, 17],
    ]);
    expect(card._headerName(card._config.series[4])).toBe('Yesterday (-1d) · Kitchen');
  });
});

describe('the legend of a bar chart', () => {
  it('shows the value of a series of its own, whatever its slot', async () => {
    const { card } = await drawn({ series: [{ entity: 'sensor.panel' }, { name: 'T', entities: [{ entity: 'sensor.kitchen' }] }] });
    expect(card._legendNow[0]).toBe(7);
  });
});

describe('color_threshold in a bar chart', () => {
  const steps = [
    { value: 0, color: '#00ff00' },
    { value: 20, color: '#ff0000' },
  ];
  // The color of each slot of the chart's first series, as ApexCharts asks for it: with the value drawn
  const colors = (card: any, slots: (number | null)[][]) => {
    const { start, end } = card._getSpanDates();
    card._resolveThresholds(start, end);
    const color = card._computeChartColors(false)[0];
    return slots[0].map((value, dataPointIndex) => color({ value, seriesIndex: 0, dataPointIndex }));
  };

  it("compares the value, not the opposite that invert draws, of the series or of the entry", async () => {
    const kitchen = { entity: 'sensor.kitchen' };
    const bedroom = { entity: 'sensor.bedroom' };
    const inverted = await drawn({ series: [{ name: 'T', invert: true, color_threshold: steps, entities: [kitchen, bedroom] }] });
    expect(inverted.slots.data[0]).toEqual([-21, -19]);
    expect(colors(inverted.card, inverted.slots.data)).toEqual(['#ff0000', '#00ff00']);
    const entry = await drawn({ series: [{ name: 'T', color_threshold: steps, entities: [{ ...kitchen, invert: true }, bedroom] }] });
    expect(colors(entry.card, entry.slots.data)).toEqual(['#ff0000', '#00ff00']);
  });

  it('gives percentages the range of the values of the entries', async () => {
    const color_threshold = [
      { value: '0%', color: '#00ff00' },
      { value: '50%', color: '#ff0000' },
    ];
    // 7 to 21: 50% is 14
    const { card, slots } = await drawn({
      series: [{ name: 'T', color_threshold, entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom' }, { entity: 'sensor.panel' }] }],
    });
    expect(colors(card, slots.data)).toEqual(['#ff0000', '#ff0000', '#00ff00']);
  });
});

describe('a polar area or a funnel', () => {
  it('draws one row of values: the entries of its series, or a slot per series', async () => {
    const entries = await drawn({
      chart_type: 'polarArea',
      series: [{ name: 'T', entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom', name: 'Room' }] }],
    });
    expect(entries.slots).toEqual({ labels: ['Kitchen', 'Room'], data: [[21, 19]], sources: [[1, 2]] });
    const plain = await drawn({ chart_type: 'funnel', categories: ['Garage'], series: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.panel' }] });
    expect(plain.slots).toEqual({ labels: ['Garage', 'Kitchen', 'Panel'], data: [[null, 21, 7]], sources: [[undefined, 0, 1]] });
    expect(plain.card._slotSerie(0, 2)).toBe(plain.card._config.series[1]);
  });

  it('gives an empty slot of the categories no colour of the palette, which the next slot has', async () => {
    for (const chart_type of ['polarArea', 'funnel']) {
      const { card } = await drawn({ chart_type, categories: ['Garage'], series: [{ name: 'T', entities: [{ entity: 'sensor.kitchen' }] }] });
      expect(card._computeChartColors(false)).toEqual(['var(--divider-color)', 'var(--accent-color)']);
    }
  });

  it('gives each slot its colour, an entry its own as a series has, in the header too', async () => {
    const { card } = await drawn({
      chart_type: 'funnel',
      series: [{ name: 'T', entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom' }] }],
    });
    const colors = card._computeChartColors(false);
    expect(colors).toEqual([card._headerColors[1], card._headerColors[2]]);
    expect(colors[0]).not.toEqual(colors[1]);
    // In a bar chart, an entry has its series' colour
    const bar = await drawn({ series: [{ name: 'T', entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom' }] }] });
    expect(bar.card._headerColors[1]).toEqual(bar.card._headerColors[2]);
  });
});

describe('a treemap', () => {
  it("draws a group of tiles per series with entities, one for the series of their own, each tile its series'", async () => {
    const { card, groups } = await drawn({
      chart_type: 'treemap',
      series: [{ entity: 'sensor.panel' }, { name: 'T', entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom', name: 'Room' }] }],
    });
    expect(groups).toEqual([
      { name: '', labels: ['Panel'], values: [7], sources: [0] },
      { name: 'T', labels: ['Kitchen', 'Room'], values: [21, 19], sources: [2, 3] },
    ]);
    expect(card._slotSerie(1, 1)).toBe(card._config.series[3]);
    // A group in its series' colour, which ApexCharts shades
    expect(card._computeChartColors(false)).toEqual([card._headerColors[0], card._headerColors[1]]);
  });
});

describe('the chart series a state of the header acts on', () => {
  const entries = { name: 'T', entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom', name: 'Room' }] };

  it("is an entry's series in a bar chart", async () => {
    const { card } = await drawn({ series: [{ entity: 'sensor.panel' }, entries] });
    expect(card._inChart(card._config.series[3])).toBe(1);
    expect(card._inChart(card._config.series[0])).toBe(0);
  });

  it("is a polar area's slice of the series or the entry", async () => {
    const own = await drawn({ chart_type: 'polarArea', categories: ['Garage'], series: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.panel' }] });
    expect(own.card._inChart(own.card._config.series[1])).toBe(2);
    const entry = await drawn({ chart_type: 'polarArea', series: [entries] });
    expect(entry.card._inChart(entry.card._config.series[2])).toBe(1);
  });

  it("is none in a funnel, whose stages are the points of one series", async () => {
    const { card } = await drawn({ chart_type: 'funnel', series: [entries] });
    expect(card._inChart(card._config.series[1])).toBe(-1);
  });

  it("is an entry's group in a treemap, none for a series of its own, whose group the others share", async () => {
    const { card } = await drawn({ chart_type: 'treemap', series: [{ entity: 'sensor.panel' }, entries] });
    expect(card._inChart(card._config.series[3])).toBe(1);
    expect(card._inChart(card._config.series[0])).toBe(-1);
  });
});

describe('in a sync group', () => {
  it("doesn't take the group's zoom, a window of time its slots don't have", async () => {
    const { card } = await drawn({ sync: { group: 'g' }, series: [{ name: 'Temperature', entities: [{ entity: 'sensor.kitchen' }] }] });
    card._apexChart = { zoomX: vi.fn() };
    card._syncMember.zoom({ min: 1, max: 2 });
    expect(card._apexChart.zoomX).not.toHaveBeenCalled();
  });
});

describe('the buttons of other cards', () => {
  // ApexCharts' internals that hide and show its series, with the positions hidden
  const fakeApex = () => {
    const collapsed: number[] = [];
    return {
      collapsed,
      w: { globals: { axisCharts: false, collapsedSeriesIndices: collapsed, ancillaryCollapsedSeriesIndices: [], seriesYAxisReverseMap: {} }, dom: {} },
      legend: {
        legendHelpers: {
          toggleDataSeries: (index: number, isHidden: boolean) => {
            if (isHidden) collapsed.splice(collapsed.indexOf(index), 1);
            else collapsed.push(index);
          },
        },
      },
    };
  };
  // The positions each command hides, one after the other from all shown
  const hiddenBy = async (card: Record<string, unknown>, ...commands: Record<string, unknown>[]) => {
    const { runCommand, readCommand } = await import('../interaction/series-command');
    const { card: c } = await drawn(card);
    return commands.map((command) => {
      c._apexChart = fakeApex();
      const read = readCommand({ apexcharts_card: command });
      if (read) runCommand(read, [c._seriesChart()]);
      return [...c._apexChart.collapsed].sort();
    });
  };
  const hide = (series: Record<string, unknown>) => ({ action: 'hide-series', series });
  const entries = { name: 'T', id: 't', entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom', name: 'Room' }] };

  it("reach a polar area's slices, an entry's and those of a series with entities by its id or index", async () => {
    const own = { chart_type: 'polarArea', categories: ['Garage'], series: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.panel' }] };
    expect(await hiddenBy(own, hide({ entity: 'sensor.panel' }), { action: 'isolate-series', series: { entity: 'sensor.kitchen' } })).toEqual([[2], [0, 2]]);
    const one = { chart_type: 'polarArea', series: [entries] };
    expect(await hiddenBy(one, hide({ entity: 'sensor.bedroom' }), hide({ id: 't' }), hide({ index: 0 }))).toEqual([[1], [0, 1], [0, 1]]);
  });

  it("reach a treemap's group of entries, not the group the series of their own share, nor a funnel's stages", async () => {
    const treemap = { chart_type: 'treemap', series: [{ entity: 'sensor.panel' }, entries] };
    expect(await hiddenBy(treemap, hide({ entity: 'sensor.panel' }), hide({ entity: 'sensor.bedroom' }), hide({ index: 1 }))).toEqual([[], [1], [1]]);
    expect(await hiddenBy({ chart_type: 'funnel', series: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.panel' }] }, hide({ entity: 'sensor.kitchen' }))).toEqual([[]]);
  });

  it("reach an entry's series in a bar chart, as a tap on its state does", async () => {
    expect(await hiddenBy({ series: [{ entity: 'sensor.panel' }, entries] }, hide({ entity: 'sensor.bedroom' }))).toEqual([[1]]);
  });
});

describe('the header of a polar area', () => {
  it('dims a hidden slice, past the number of series too', async () => {
    const { card } = await drawn({
      chart_type: 'polarArea',
      series: [{ name: 'T', show: { in_header: true }, entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom' }] }],
    });
    card._apexChart = { w: { globals: { collapsedSeriesIndices: [1], ancillaryCollapsedSeriesIndices: [] } } };
    card._onChartUpdated(card._apexChart);
    expect(card._hiddenInChart).toEqual([1]);
  });
});

describe('the y axis of a bar chart with yaxis', () => {
  it('is drawn again from the slots when a series is hidden or shown, not from the time charts\' history', async () => {
    vi.useFakeTimers();
    try {
      const { card, series, rows } = await drawn({
        yaxis: [{ min: 0 }],
        series: [{ name: 'T', entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom' }] }, { entity: 'sensor.panel' }],
      });
      const collapsed: number[] = [];
      card._apexChart = { w: { globals: { collapsedSeriesIndices: collapsed, ancillaryCollapsedSeriesIndices: [] } } };
      card._categoryYAxis(series, rows, card._seriesNames());
      // Drawn: nothing changed since
      expect(card._rangeHiddenSeries).toEqual([]);
      card._updateData = vi.fn();
      collapsed.push(1);
      card._onChartUpdated(card._apexChart);
      vi.runAllTimers();
      expect(card._updateData).toHaveBeenCalledWith('loaded');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('the y axis of the states of entries', () => {
  const doors = { name: 'Doors', entities: [{ entity: 'binary_sensor.front' }, { entity: 'binary_sensor.back' }] };

  it('shows the states of the entries, as for series of their own', async () => {
    const { card } = await drawn({ series: [doors] });
    expect([card._axisStateLabel(0, 1), card._axisStateLabel(0, 0), card._axisStateLabel(0, 0.5)]).toEqual(['on', 'off', '']);
  });

  it('goes from the lowest to the highest state, also those the chart shows none of', async () => {
    const mode = { entity: 'sensor.mode', state_map: { away: { value: 0 }, eco: { value: 1 }, comfort: { value: 2 } } };
    // Without yaxis: the card's own axis
    const { card } = await drawn({ series: [doors] });
    const axis = card._defaultStateYAxis({ axis: {} });
    expect([axis.min(0.5), axis.max(0.5)]).toEqual([0, 1]);
    // With yaxis: each series' range
    const own = await drawn({ yaxis: [{}], series: [mode] });
    const [yaxis] = own.card._categoryYAxis(own.series, own.rows, own.card._seriesNames());
    expect([yaxis.min, yaxis.max]).toEqual([0, 2]);
    const entries = await drawn({ yaxis: [{}], series: [{ name: 'Modes', entities: [mode] }] });
    const [entriesAxis] = entries.card._categoryYAxis(entries.series, entries.rows, entries.card._seriesNames());
    expect([entriesAxis.min, entriesAxis.max]).toEqual([0, 2]);
  });
});

describe('the y axis range of a bar chart with yaxis', () => {
  const axis = async (card: Record<string, unknown>) => {
    const { card: c, series, rows } = await drawn({ yaxis: [{}], ...card });
    const [yaxis] = c._categoryYAxis(series, rows, c._seriesNames());
    // An inverted 0 is -0, the same to ApexCharts
    return [yaxis.min + 0, yaxis.max + 0];
  };

  it('reaches the top of the stacked columns of a slot', async () => {
    const rooms = { name: 'T', entities: [{ entity: 'sensor.kitchen', name: 'Kitchen' }, { entity: 'sensor.bedroom', name: 'Bedroom' }] };
    expect(await axis({ stacked: true, series: [rooms, { entity: 'sensor.panel', name: 'Kitchen' }] })).toEqual([0, 28]);
  });

  it('counts a line beside the columns, and an inverted series below zero', async () => {
    const line = { entity: 'sensor.kitchen', name: 'Kitchen', type: 'line' };
    expect(await axis({ series: [{ entity: 'sensor.panel', name: 'Kitchen' }, line] })).toEqual([0, 21]);
    expect(await axis({ series: [{ entity: 'sensor.kitchen', invert: true }] })).toEqual([-21, 0]);
  });
});

// A data_generator that returns [name, value] pairs: a slot each (see GraphEntry.slots)
describe('a data_generator that names slots', () => {
  const rooms = "return [['Kitchen', 4], ['Office', 2]];";
  const energy = { entity: 'sensor.panel', name: 'Energy', data_generator: rooms };

  it('gives its series a slot per name, shared with the series and entries of that name', async () => {
    const { slots, card } = await drawn({ series: [energy, { name: 'T', entities: [{ entity: 'sensor.kitchen' }] }] });
    expect(slots).toEqual({
      labels: ['Kitchen', 'Office'],
      data: [
        [4, 2],
        [21, null],
      ],
      sources: [
        [0, 0],
        [2, undefined],
      ],
    });
    // Its unit and format
    expect(card._slotSerie(0, 1)).toBe(card._config.series[0]);
  });

  it('sets the columns of the series in their own group, apart from the series of one slot', async () => {
    const { card, series, slots } = await drawn({ series: [energy, { entity: 'sensor.kitchen', name: 'Garage' }] });
    const updates = card._slotSeries(series, slots, card._seriesNames());
    expect(updates.map((serie: any) => serie.group)).toEqual(['series 0', 'slots']);
    expect(updates.map((serie: any) => serie.data)).toEqual([
      [4, 2, null],
      [null, null, 21],
    ]);
  });

  it("shows the series' name in the header, without a value, in place of the legend", async () => {
    const header = { show: true, show_states: true };
    const { card } = await drawn({ header, series: [energy, { entity: 'sensor.kitchen' }] });
    expect(inHeader(card)).toEqual([
      ['Energy', false],
      ['Kitchen', true],
    ]);
    expect(card._headerDots()).toBe(true);
    // Alone, it needs no name
    expect(inHeader((await drawn({ header, series: [energy] })).card)).toEqual([]);
    // A generator of one value has its state
    const one = { entity: 'sensor.panel', data_generator: 'return [[Date.now(), 3]];' };
    expect(inHeader((await drawn({ header, series: [one] })).card)).toEqual([['Panel', true]]);
    // Not in the other layouts, where the legend names it
    const { card: classic } = await drawn({ layout: 'classic', header, series: [energy, { entity: 'sensor.kitchen' }] });
    expect(inHeader(classic)).toEqual([['Kitchen', true]]);
    // Without dots, the names stay
    const { card: plain } = await drawn({ header: { ...header, show_dots: false }, series: [energy, { entity: 'sensor.kitchen' }] });
    expect(inHeader(plain)).toEqual([['Energy', false], ['Kitchen', true]]);
    expect(plain._headerDots()).toBe(false);
  });

  it('has its slices in the header of a polar area or a funnel, in place of the legend', async () => {
    const header = { show: true, show_states: true, colorize_states: true };
    const items = (card: any) => card._stateItems().map(({ slice }: any) => slice && [slice.name, slice.value]);
    for (const chart_type of ['polarArea', 'funnel']) {
      const { card } = await drawn({ chart_type, header, categories: ['Garage', 'Office'], series: [energy] });
      // In the order of the chart, with the slot of `categories` that has no value: the chart keeps its place
      expect(items(card)).toEqual([['Garage', null], ['Office', 2], ['Kitchen', 4]]);
      expect(card._headerDots()).toBe(true);
      expect(card._statesHeader()).toMatchObject({ mode: 'compact', states_align: 'start' });
      // Each in its colour, and hidden by itself: a funnel's stages are the points of one series
      const slices = card._stateItems().map(({ slice }: any) => slice);
      expect(slices.map(({ color }: any) => color)).toEqual(card._computeChartColors(false));
      const [, state] = card._stateItems();
      card._hiddenInChart = [1];
      expect(card._stateEntry(state.serie, state.slice).classes.includes('hidden')).toBe(chart_type === 'polarArea');
    }
  });

  it('shows the values of its slices before `invert`, as their labels and the tooltip', async () => {
    const series = [{ ...energy, invert: true, data_generator: "return [['A', -1], ['B', 2], ['C', null]];" }];
    const { card } = await drawn({ chart_type: 'polarArea', header: { show: true, show_states: true }, series });
    expect(card._stateItems().map(({ slice }: any) => slice.value)).toEqual([-1, 2, null]);
  });

  it('has none of them there when the series is out of the header, nor in the other layouts, whose legend has them', async () => {
    const header = { show: true, show_states: true };
    for (const card of [{ series: [{ ...energy, show: { in_header: false } }] }, { layout: 'classic', series: [energy] }]) {
      expect((await drawn({ chart_type: 'polarArea', header, ...card })).card._stateItems()).toEqual([]);
    }
    // Nor those without a value, or at 0, as any state
    const some = { ...energy, data_generator: "return [['A', 0], ['B', null], ['C', 1]];" };
    const names = async (show: object) =>
      (await drawn({ chart_type: 'polarArea', header, series: [{ ...some, show }] })).card._stateItems().map(({ slice }: any) => slice.name);
    expect(await names({})).toEqual(['A', 'B', 'C']);
    expect(await names({ zero_in_header: false, null_in_header: false })).toEqual(['C']);
    // On a bar chart, the series is one item, its name
    const { card: bar } = await drawn({ header, series: [energy, { entity: 'sensor.kitchen' }] });
    expect(bar._stateItems().map(({ slice }: any) => slice)).toEqual([undefined, undefined]);
  });

  it('lists the slices of a polar area or a funnel in the header, with their own names, in place of the legend', async () => {
    const header = { show: true, show_states: true };
    const slices = { name: 'Rooms', entities: [{ entity: 'sensor.kitchen', name: 'Kitchen' }, { entity: 'sensor.panel', name: 'Panel' }] };
    for (const chart_type of ['polarArea', 'funnel']) {
      const { card } = await drawn({ chart_type, header, series: [slices] });
      expect(inHeader(card)).toEqual([['Kitchen', true], ['Panel', true]]);
      expect(card._headerDots()).toBe(true);
      expect(card._statesHeader()).toMatchObject({ mode: 'compact', states_align: 'start' });
      // Its room in a section
      const rows = (series: object[]) => {
        const c = new Card();
        c.setConfig({ type: 'custom:apexcharts-card', chart_type, header, series });
        return c.getGridOptions().min_rows;
      };
      expect(rows([slices])).toBeGreaterThan(rows([{ ...slices, show: { in_header: false } }]));
      // A tap on a stage, which ApexCharts can't hide, opens its more-info dialog
      const [{ serie }] = card._stateItems();
      const fired: any[] = [];
      card.dispatchEvent = (ev: any) => fired.push(ev.detail);
      card._stateEntry(serie).onAction({ detail: { action: 'tap' } });
      expect(fired).toEqual(chart_type === 'funnel' ? [{ config: { entity: 'sensor.kitchen' }, action: 'tap' }] : []);
    }
    // Without dots, or with a mode of its own
    const { card: plain } = await drawn({ chart_type: 'polarArea', header: { ...header, show_dots: false, mode: 'stacked' }, series: [slices] });
    expect(inHeader(plain)).toHaveLength(2);
    expect([plain._headerDots(), plain._statesHeader().mode]).toEqual([false, 'stacked']);
    // On a bar chart, with the name of their series
    const { card: bar } = await drawn({ header, series: [{ ...slices, show: { in_header: true } }] });
    expect(inHeader(bar)).toEqual([['Rooms · Kitchen', true], ['Rooms · Panel', true]]);
  });

  it('lists the entries in the order `categories` gives the chart, with its empty slots', async () => {
    const entities = [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom' }, { entity: 'sensor.panel' }];
    const { card } = await drawn({
      chart_type: 'funnel',
      header: { show: true, show_states: true },
      categories: ['Panel', 'Garage', 'Bedroom'],
      series: [{ name: 'Rooms', entities }, { entity: 'binary_sensor.front', show: { in_chart: false } }],
    });
    const names = card._stateItems().map(({ serie, slice }: any) => slice?.name ?? card._headerName(serie));
    expect(names).toEqual(['Panel', 'Garage', 'Bedroom', 'Kitchen', 'Front']);
  });

  it('draws a line over its slots without points, as over entries, and one of a single slot as its point', async () => {
    const line = { ...energy, type: 'line' };
    const one = { ...line, data_generator: "return [['Kitchen', 4]];" };
    const time = { ...line, data_generator: 'return [[Date.now(), 4]];' };
    const scatter = { ...energy, type: 'scatter' };
    expect((await sent({ series: [line, one, time, scatter, { entity: 'sensor.kitchen' }] })).markers).toEqual({ size: [0, 6, 6, 6, 0] });
    // Nothing to tell for columns, nor over apex_config's
    expect((await sent({ series: [energy] })).markers).toBeUndefined();
    expect((await sent({ apex_config: { markers: { size: 3 } }, series: [line] })).markers).toBeUndefined();
  });

  it('gives each name of a polar area or a funnel its colour, as entries have, and no slice to hide', async () => {
    const { card, slots } = await drawn({ chart_type: 'polarArea', series: [energy] });
    expect(slots).toEqual({ labels: ['Kitchen', 'Office'], data: [[4, 2]], sources: [[0, 0]] });
    const entries = await drawn({ chart_type: 'polarArea', series: [{ name: 'Energy', entities: [{ entity: 'sensor.kitchen' }, { entity: 'sensor.bedroom' }] }] });
    const colors = card._computeChartColors(false);
    expect(colors).toEqual(entries.card._computeChartColors(false));
    expect(colors[0]).not.toEqual(colors[1]);
    expect(card._inChart(card._config.series[0])).toBe(-1);
    const funnel = await drawn({ chart_type: 'funnel', categories: ['Garage'], series: [energy] });
    expect(funnel.card._computeChartColors(false)).toEqual(['var(--divider-color)', ...colors]);
  });

  it('is a group of tiles in a treemap, which the buttons reach', async () => {
    const { card, groups } = await drawn({ chart_type: 'treemap', series: [{ entity: 'sensor.kitchen' }, energy] });
    expect(groups).toEqual([
      { name: '', labels: ['Kitchen'], values: [21], sources: [0] },
      { name: 'Energy', labels: ['Kitchen', 'Office'], values: [4, 2], sources: [1, 1] },
    ]);
    expect(card._inChart(card._config.series[1])).toBe(1);
  });

  it("shades its group in a treemap, as a series' with entities, beside a series of its own in its colour", async () => {
    const { series } = await sent({
      chart_type: 'treemap',
      series: [energy, { name: 'T', entities: [{ entity: 'sensor.bedroom' }] }, { entity: 'sensor.kitchen', color: '#ff0000' }],
    });
    expect(series.map((group: any) => group.data.map((tile: any) => tile.fillColor))).toEqual([[undefined, undefined], [undefined], ['#ff0000']]);
  });

  it('draws the previous period of a radar as its own shape, over the same slots', async () => {
    const code = "return start.getTime() < Date.now() - 36 * 3600 * 1000 ? [['Office', 1], ['Kitchen', 3]] : [['Kitchen', 4], ['Office', 2]];";
    const { slots } = await drawn({ chart_type: 'radar', series: [{ ...energy, compare: true, data_generator: code }] });
    expect(slots.labels).toEqual(['Kitchen', 'Office']);
    expect(slots.data).toEqual([[4, 2], [3, 1]]);
  });

  it('draws the previous period beside its slots, from the generator run over that period', async () => {
    const before = 'start.getTime() < Date.now() - 36 * 3600 * 1000';
    const { slots } = await drawn({
      series: [{ ...energy, compare: true, data_generator: `return [['Kitchen', ${before} ? 1 : 2]];` }],
    });
    expect(slots.labels).toEqual(['Kitchen']);
    expect(slots.data).toEqual([[2], [1]]);
  });

  it("has no slot of its own for the period its code returns nothing for, when it names slots for the other", async () => {
    const header = { show: true, show_states: true };
    for (const [period, data] of [['<', [[2], [null]]], ['>=', [[null], [2]]]]) {
      const code = `return start.getTime() ${period} Date.now() - 36 * 3600 * 1000 ? [] : [['Kitchen', 2]];`;
      const { card, slots } = await drawn({ header, series: [{ ...energy, compare: true, data_generator: code }] });
      expect(slots.labels).toEqual(['Kitchen']);
      expect(slots.data).toEqual(data);
      expect(card._stateShown(card._config.series[0])).toBe(false);
    }
  });

  it("gives color_threshold's percentages the range of its slots", async () => {
    const color_threshold = [
      { value: '0%', color: '#00ff00' },
      { value: '50%', color: '#ff0000' },
    ];
    // 2 to 10: 50% is 6
    const { card, slots } = await drawn({ series: [{ ...energy, color_threshold, data_generator: "return [['A', 10], ['B', 2], ['C', 7]];" }] });
    const { start, end } = card._getSpanDates();
    card._resolveThresholds(start, end);
    const color = card._computeChartColors(false)[0];
    expect(slots.data[0].map((value: number, dataPointIndex: number) => color({ value, seriesIndex: 0, dataPointIndex }))).toEqual([
      '#ff0000',
      '#00ff00',
      '#ff0000',
    ]);
  });

  it("leaves an entry its one slot, with the last value of its generator, whose text is a time", async () => {
    const at = 'new Date(Date.now() - 3600000).toISOString()';
    const temperature = {
      name: 'T',
      show: { in_header: true },
      entities: [
        { entity: 'sensor.kitchen', data_generator: `return [['2026-01-01T00:00:00Z', 3], [${at}, 5]];` },
        { entity: 'sensor.bedroom' },
      ],
    };
    const { card, slots } = await drawn({ series: [temperature] });
    expect(slots).toEqual({ labels: ['Kitchen', 'Bedroom'], data: [[5, 19]], sources: [[1, 2]] });
    expect(card._stateShown(card._config.series[1])).toBe(true);
    const polar = await drawn({ chart_type: 'polarArea', series: [temperature] });
    expect(polar.slots.data).toEqual([[5, 19]]);
  });

  it('has an axis of the states its state_map names, all of them, as with entries', async () => {
    const state_map = { 0: { label: 'Low' }, 1: { label: 'Mid' }, 2: { label: 'High' } };
    const load = { ...energy, state_map, data_generator: "return [['Kitchen', 0], ['Office', 1], ['Hall', null]];" };
    const { card, series, rows } = await drawn({ yaxis: [{}], series: [load] });
    const [yaxis] = card._categoryYAxis(series, rows, card._seriesNames());
    expect([yaxis.min, yaxis.max]).toEqual([0, 2]);
    expect([0, 0.5, 1].map((value) => card._axisStateLabel(0, value))).toEqual(['Low', '', 'Mid']);
    const numbers = await drawn({ yaxis: [{}], series: [{ ...load, data_generator: "return [['Kitchen', 0], ['Office', 1.5]];" }] });
    expect(numbers.card._graphs[0].onlyNamed).toBe(false);
  });

  it('stacks its columns on those of the series of the same slots, in the range of the y-axis too', async () => {
    const { card, series, rows } = await drawn({ stacked: true, yaxis: [{}], series: [energy, { entity: 'sensor.kitchen' }] });
    const [yaxis] = card._categoryYAxis(series, rows, card._seriesNames());
    expect([yaxis.min, yaxis.max]).toEqual([0, 25]);
  });

  it('loads its slots again for a chart that comes from a pie, whose points are times', async () => {
    const polar = { type: 'custom:apexcharts-card', chart_type: 'polarArea' };
    const serie = { ...energy, group_by: { duration: '1d' } };
    const { card } = await drawn({ chart_type: 'pie', series: [serie] });
    card.setConfig({ ...polar, series: [serie] });
    const [graph] = card._graphs;
    expect(graph.namesSlots).toBe(true);
    const { start, end } = card._getSpanDates();
    await card._loadSeries(start, end, Date.now());
    // The same chart in another colour keeps them
    card.setConfig({ ...polar, series: [{ ...serie, color: 'red' }] });
    expect(card._graphs[0]).toBe(graph);
  });

  it('shows above the chart why it draws nothing', async () => {
    // Once with its compared period, a series of the card's own
    const { card } = await drawn({ series: [{ ...energy, compare: true, group_by: { func: 'avg' } }] });
    expect(card._dataErrors()).toEqual(['series[0].group_by.func: needs times, and the data_generator gives slot names']);
  });

  it('warns that a polar area or a funnel draws it alone, as a series with entities', async () => {
    const other = { entity: 'sensor.kitchen' };
    for (const chart_type of ['polarArea', 'funnel']) {
      const { card } = await drawn({ chart_type, series: [other, energy] });
      expect(card._dataErrors()).toEqual([
        `chart_type: ${chart_type} draws one series whose data_generator names slots, without other series`,
      ]);
      const alone = await drawn({ chart_type, series: [{ ...other, show: { in_chart: false } }, energy] });
      expect(alone.card._dataErrors()).toEqual([]);
      const own = await drawn({ chart_type, series: [other, { entity: 'sensor.bedroom' }] });
      expect(own.card._dataErrors()).toEqual([]);
    }
    const bar = await drawn({ series: [other, energy] });
    expect(bar.card._dataErrors()).toEqual([]);
  });
});

describe('a cycle', () => {
  const HOUR = 3600 * 1000;
  // Two days of one entity: 10 all along the first, 20 the second
  const now = Date.UTC(2026, 5, 10, 9, 30);
  const card = async (config: Record<string, unknown>, down = false) => {
    vi.useFakeTimers({ now, toFake: ['Date'] });
    try {
      const c = new Card();
      c._initialLoad = vi.fn();
      c.setConfig({ type: 'custom:apexcharts-card', chart_type: 'bar', cache: false, graph_span: '2d', header: { show: true, show_states: true }, ...config });
      const at = (ts: number, value: string) => ({ entity_id: 'sensor.kitchen', state: value, attributes: {}, last_changed: new Date(ts).toISOString(), last_updated: new Date(ts).toISOString() });
      c.hass = {
        ...hass,
        locale: { time_zone: 'server', time_format: '12', first_weekday: 'sunday' },
        callApi: async () => [[at(now - 96 * HOUR, '10'), at(now - 24 * HOUR, '20')]],
        // The live feed of a window up to now
        connection: {
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
          subscribeMessage: async (send: (message: unknown) => void) => {
            if (down) throw new Error('down');
            const states = [[now - 96 * HOUR, '10'], [now - 24 * HOUR, '20']].map(([ts, s]) => ({ s, a: {}, lu: (ts as number) / 1000 }));
            queueMicrotask(() => send({ states: { 'sensor.kitchen': states }, start_time: 0, end_time: now / 1000 }));
            return async () => undefined;
          },
        },
      };
      const { start, end } = c._getSpanDates();
      await c._loadSeries(start, end, Date.now());
      return { card: c, ...c._categoryData() };
    } finally {
      vi.useRealTimers();
    }
  };
  const power = { entity: 'sensor.kitchen', name: 'Power', cycle: 'day' };

  it("draws a value per slot of its cycle, named as in the user's profile", async () => {
    const { slots, rows } = await card({ series: [power] });
    expect(slots.labels).toHaveLength(24);
    expect(slots.labels.slice(0, 2)).toEqual(['12 AM', '1 AM']);
    // 9 AM: the whole one of the day before, 10 until 9:30 then 20. 10 AM: 10 two days before, 20 the day before
    expect(slots.data[0].slice(9, 11)).toEqual([15, 15]);
    expect(rows[0].indexes.every((index: number) => index === 0)).toBe(true);
    const week = await card({ series: [{ ...power, cycle: 'week' }] });
    expect(week.slots.labels).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  });

  it('draws no slot named after it when its data does not come', async () => {
    expect((await card({ series: [power] }, true)).slots.labels).toEqual([]);
  });

  it('names its series in the header before its data is there, without a value', async () => {
    const { card: c } = await card({ series: [power, { ...power, name: 'Highest', type: 'line', cycle: { length: 'day', func: 'max' } }] });
    c._graphs.forEach((graph: any) => (graph.slots = undefined));
    expect(inHeader(c)).toEqual([
      ['Power', false],
      ['Highest', false],
    ]);
    // Alone, nor its name nor a value
    const { card: alone } = await card({ series: [power] });
    alone._graphs[0].slots = undefined;
    expect(inHeader(alone)).toEqual([]);
  });

  it('draws a line over its slots without points', async () => {
    const { card: c } = await card({ series: [{ ...power, type: 'line' }, { entity: 'sensor.panel', type: 'line' }] });
    const { barPoints } = await import('../layouts/apex-layouts');
    expect(barPoints(c._config, c._graphs)).toEqual([0, 6]);
    expect(barPoints(c._config)).toEqual([0, 6]);
    // Just after midnight, today has one value: no line to draw yet
    c._graphs[0].slots = c._graphs[0].slots.map(([name]: [string], i: number) => [name, i ? null : 5]);
    expect(barPoints(c._config, c._graphs)).toEqual([6, 6]);
  });

  it('writes its slots in the language and on the clock of a new config', async () => {
    const { card: c } = await card({ series: [power] });
    const names = async (config: Record<string, unknown>) => {
      c.setConfig({ type: 'custom:apexcharts-card', chart_type: 'bar', cache: false, graph_span: '2d', series: [power], ...config });
      const { start, end } = c._getSpanDates();
      await c._loadSeries(start, end, Date.now());
      return c._categoryData().slots.labels.slice(0, 2);
    };
    expect(await names({ hours_12: false })).toEqual(['00:00', '01:00']);
    const graph = c._graphs[0];
    // The same names: its data is kept
    expect(await names({ hours_12: false, stacked: true })).toEqual(['00:00', '01:00']);
    expect(c._graphs[0]).toBe(graph);
    expect(await names({ series: [{ ...power, cycle: 'week' }], locale: 'fr' })).toEqual(['dim.', 'lun.']);
  });

  it('keeps its slots in their order after a series that names some of them', async () => {
    const target = { name: 'Target', type: 'line', entity: 'sensor.kitchen', data_generator: "return [['Fri', 5], ['Sat', 5]];" };
    const { slots } = await card({ series: [target, { ...power, cycle: 'week' }] });
    expect(slots.labels).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    const { slots: sorted } = await card({ categories: ['Sat', 'Other'], series: [target, { ...power, cycle: 'week' }] });
    expect(sorted.labels).toEqual(['Sat', 'Other', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  });

  it('sends the same axis on each update: ApexCharts skips one that changes nothing', async () => {
    const { card: c } = await card({ series: [power] });
    const updateOptions = vi.fn();
    c._apexChart = {
      w: { globals: { collapsedSeriesIndices: [], ancillaryCollapsedSeriesIndices: [] } },
      getState: () => ({}),
      updateOptions,
      update: vi.fn(),
    };
    Object.defineProperty(c, 'updateComplete', { value: Promise.resolve(true) });
    c._redrawGradientFills = vi.fn();
    await c._updateData('loaded');
    await c._updateData('loaded');
    const [first, second] = updateOptions.mock.calls.map(([options]) => options.xaxis.labels.formatter);
    expect(first).toBeInstanceOf(Function);
    expect(second).toBe(first);
  });

  it('names its slices in the header of a polar area, also before they load, for the card not to grow then', async () => {
    const config = { chart_type: 'polarArea', header: { show: true, show_states: true }, series: [{ ...power, cycle: 'week' }] };
    const { card: c } = await card(config);
    const items = () => c._stateItems().map(({ slice }: any) => slice);
    const loaded = items();
    expect(loaded).toHaveLength(7);
    expect(loaded.some(({ value }: any) => value === 20)).toBe(true);
    c._slices = undefined;
    c._graphs[0].slots = undefined;
    expect(items().map(({ name, color }: any) => [name, color])).toEqual(loaded.map(({ name, color }: any) => [name, color]));
    expect(items().every(({ value }: any) => value === null)).toBe(true);
    // And for the room they take in a section
    const rows = (series: object) => {
      const own = new Card();
      own.setConfig({ type: 'custom:apexcharts-card', ...config, series: [series] });
      return own.getGridOptions().min_rows;
    };
    expect(rows({ ...power, cycle: 'day' })).toBeGreaterThan(rows({ ...power, cycle: 'week' }));
    expect(rows({ ...power, cycle: 'day', show: { in_header: false } })).toBe(rows({ ...power, cycle: 'week', show: { in_header: false } }));
    // At most the rows a card has by default: a longer list scrolls
    for (const slots of [{ cycle: 'day' }, { cycle: 'year', group_by: { duration: '1d' } }]) expect(rows({ ...power, ...slots })).toBeLessThanOrEqual(6);
  });

  it('compares the previous period, slot by slot', async () => {
    const { slots } = await card({ graph_span: '1d', series: [{ ...power, compare: true }] });
    expect(slots.data.map((values: number[]) => values[12])).toEqual([20, 10]);
  });

  it('shows only the last day over the others, the hour not over yet too', async () => {
    const { slots } = await card({ series: [power, { ...power, name: 'Today', cycle: { length: 'day', periods: 1 } }] });
    expect(slots.data[1].slice(8, 11)).toEqual([20, 20, null]);
  });

  it('has a 29 February among the days of a year only with a value there: a line would stop at it', async () => {
    const days = { ...power, cycle: 'year', group_by: { duration: '1d' } };
    const { slots, card: c } = await card({ series: [days] });
    expect(slots.labels).toHaveLength(365);
    expect(slots.labels.slice(58, 60)).toEqual(['Feb 28', 'Mar 1']);
    expect([slots.data[0].length, slots.sources[0].length]).toEqual([365, 365]);
    c._graphs[0].slots[59][1] = 4;
    expect(c._categoryData().slots.labels.slice(58, 61)).toEqual(['Feb 28', 'Feb 29', 'Mar 1']);
  });

  it('is a slice per slot of a polar area, a group of tiles in a treemap', async () => {
    const polar = await card({ chart_type: 'polarArea', series: [power] });
    expect(polar.slots.labels).toHaveLength(24);
    expect(new Set(polar.card._slotColors.slice(0, 3)).size).toBe(3);
    const treemap = await card({ chart_type: 'treemap', series: [power] });
    expect(treemap.groups).toHaveLength(1);
  });

  it('counts for a name in the minimum rows, not for a value', () => {
    const minRows = (series: unknown[]) => {
      const c = new Card();
      c.setConfig({ type: 'custom:apexcharts-card', chart_type: 'bar', grid_options: { columns: 6 }, series });
      return c.getGridOptions().min_rows;
    };
    const none = minRows([{ entity: 'sensor.panel', show: { in_header: false } }]);
    expect(minRows([power])).toBe(none);
    expect(minRows([power, { ...power, name: 'Highest' }])).toBeGreaterThan(none);
  });
});
