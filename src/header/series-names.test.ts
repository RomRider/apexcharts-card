import { describe, expect, it } from 'vitest';
import { ChartCardConfig } from '../types/types';
import { headerIsLegend, namedInHeader, withNames } from './series-names';

type Graphs = Parameters<typeof namedInHeader>[1];

describe('namedInHeader', () => {
  const rooms = { name: 'Rooms', entities: [{}] };
  const target = { name: 'Target', entities: [{}] };
  const names = (series: object[], card: object = {}, graphs?: Graphs) =>
    namedInHeader(
      { chart_type: 'bar', layout: 'modern', header: { show: true, show_states: true }, series, ...card } as unknown as ChartCardConfig,
      graphs,
    ).map((serie) => serie.name);

  it('is the series of several slots of a bar chart or a radar', () => {
    expect(names([rooms, target])).toEqual(['Rooms', 'Target']);
    expect(names([rooms, target], { chart_type: 'radar' })).toEqual(['Rooms', 'Target']);
    // One of a single slot shows its value
    expect(names([rooms, { name: 'Outside', entity: 'sensor.a' }])).toEqual(['Rooms']);
    // The legend of the others names their slices and stages, a time chart's series have a value
    for (const chart_type of ['polarArea', 'funnel', 'treemap', undefined]) expect(names([rooms, target], { chart_type })).toEqual([]);
  });

  it('is a series whose data_generator names its slots, once it has', () => {
    const generated = { name: 'To do', entity: 'todo.list', data_generator: 'return [];' };
    expect(names([rooms, generated], {}, [undefined, { slots: [['A', 1]] }] as Graphs)).toEqual(['Rooms', 'To do']);
    expect(names([rooms, generated], {}, [undefined, {}] as Graphs)).toEqual(['Rooms']);
  });

  it('is a series of an xy chart that gives its own points, not its trend line nor a sensor', () => {
    const [days, curve] = [{ name: 'Days', only_name: true }, { name: 'Curve', only_name: true }];
    const line = { trend_of: 0, show: { in_header: false } };
    expect(names([days, curve, line], { chart_type: 'xy' })).toEqual(['Days', 'Curve']);
    expect(names([{ name: 'Flow', entity: 'sensor.a' }, curve], { chart_type: 'xy' })).toEqual(['Curve']);
    // Alone, with its trend line: the axis has its name
    expect(names([days, line], { chart_type: 'xy' })).toEqual([]);
  });

  it('is not the only series of the chart, with its compared periods or not', () => {
    expect(names([rooms])).toEqual([]);
    expect(names([rooms, { ...rooms, compare_of: 0 }])).toEqual([]);
    expect(names([rooms, target, { ...rooms, compare_of: 0 }])).toEqual(['Rooms', 'Target']);
    // Nor with one that is only in the header
    expect(names([rooms, { name: 'Total', entity: 'sensor.a', show: { in_chart: false } }])).toEqual([]);
  });

  it('is not one with an entry in the header, whose state names it', () => {
    const entry = (in_header: unknown) => ({ name: 'Kitchen', entry_of: 0, show: { in_chart: false, in_header } });
    expect(names([rooms, target, entry(true)])).toEqual(['Target']);
    expect(names([rooms, target, entry('raw')])).toEqual(['Target']);
    expect(names([rooms, target, entry(false)])).toEqual(['Rooms', 'Target']);
  });

  it('is not one left out of the header, nor without its name', () => {
    expect(names([rooms, { ...target, show: { in_header: false } }])).toEqual(['Rooms']);
    expect(names([rooms, { ...target, show: { name_in_header: false } }])).toEqual(['Rooms']);
  });

  it('is none where the header is not the legend', () => {
    expect(names([rooms, target], { layout: 'classic' })).toEqual([]);
    for (const header of [undefined, { show: false }, { show: true }]) expect(names([rooms, target], { header })).toEqual([]);
  });

  it('is there without dots too', () => {
    expect(names([rooms, target], { header: { show: true, show_states: true, show_dots: false } })).toEqual(['Rooms', 'Target']);
  });
});

describe('headerIsLegend', () => {
  const rooms = { name: 'Rooms', entities: [{}] };
  const entry = { entry_of: 0, show: { in_chart: false, in_header: true } };
  const legend = (series: object[], card: object = {}) =>
    headerIsLegend({ chart_type: 'polarArea', layout: 'modern', header: { show: true, show_states: true }, series, ...card } as unknown as ChartCardConfig);

  it('is one with the slices of a series, or with names', () => {
    expect(legend([rooms, entry])).toBe(true);
    expect(legend([rooms, entry], { chart_type: 'funnel' })).toBe(true);
    expect(legend([rooms, { ...rooms, name: 'Target' }], { chart_type: 'bar' })).toBe(true);
    // Those of a cycle, or that a data_generator names, once it has
    expect(legend([{ entity: 'sensor.a', cycle: 'week' }])).toBe(true);
    const generated = { entity: 'sensor.a', data_generator: 'return [];' };
    expect([legend([generated]), headerIsLegend({ chart_type: 'polarArea', layout: 'modern', series: [generated] } as unknown as ChartCardConfig, [{ slots: [['A', 1]] }])]).toEqual([false, true]);
  });

  it('is not one with the values of the series, as on time charts', () => {
    expect(legend([{ entity: 'sensor.a' }, { entity: 'sensor.b' }])).toBe(false);
    expect(legend([rooms, { ...entry, show: { in_header: false } }])).toBe(false);
    expect(legend([rooms, entry], { layout: 'classic' })).toBe(false);
    expect(legend([rooms, entry], { chart_type: 'bar' })).toBe(false);
  });
});

describe('withNames', () => {
  it('makes a header with names compact, on the left', () => {
    expect(withNames({ show: true }, true)).toEqual({ show: true, mode: 'compact', states_align: 'start' });
    expect(withNames({ show: true }, false)).toEqual({ show: true });
  });

  it("leaves the card's own mode and states_align", () => {
    expect(withNames({ mode: 'stacked', states_align: 'end' }, true)).toEqual({ mode: 'stacked', states_align: 'end' });
    expect(withNames({ mode: 'table' }, true)).toEqual({ mode: 'table', states_align: 'start' });
  });
});
