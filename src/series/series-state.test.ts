import { describe, expect, it } from 'vitest';
import { HassEntityState } from 'home-assistant-js-websocket';
import { historyState, legendStates, rawState, timelineHeaderState } from './series-state';
import { StatePoint } from './timeline';

// A forecast: a point before now (10) and one after (20), the series ends at 30
const NOW = 1000;
const graph = {
  lastState: 30,
  nowValue: (now: number, before: boolean) => (now !== NOW ? undefined : before ? 10 : 20) as number | null,
};

describe('historyState', () => {
  it('shows the last value with true', () => {
    expect(historyState(true, graph, NOW)).toBe(30);
  });

  it('shows the value just before or just after now (#828)', () => {
    expect(historyState('before_now', graph, NOW)).toBe(10);
    expect(historyState('after_now', graph, NOW)).toBe(20);
  });

  it("doesn't read the history for raw or false", () => {
    expect(historyState('raw', graph, NOW)).toBeUndefined();
    expect(historyState(false, graph, NOW)).toBeUndefined();
  });

  it('has no value without a graph', () => {
    expect(historyState(true, undefined, NOW)).toBeNull();
    expect(historyState('after_now', undefined, NOW)).toBeNull();
  });
});

describe('rawState', () => {
  const entity = { state: '12.3456', attributes: { power: 7.891 } } as unknown as HassEntityState;

  it("reads the entity's state, rounded to the series' precision", () => {
    expect(rawState(entity, undefined, 2)).toBe(12.35);
  });

  it('reads an attribute', () => {
    expect(rawState(entity, 'power', 1)).toBe(7.9);
  });

  it('has no value for a missing entity or a non-numeric state', () => {
    expect(rawState(undefined, undefined, 2)).toBeNull();
    expect(rawState({ state: 'unavailable', attributes: {} } as unknown as HassEntityState, undefined, 2)).toBeNull();
  });
});

describe('legendStates', () => {
  const series = [
    { entity: 'sensor.a', index: 0, show: { legend_value: true } },
    { entity: 'sensor.b', index: 1, float_precision: 1, show: { legend_value: 'raw' } },
    { entity: 'sensor.c', index: 2, show: { legend_value: 'after_now' } },
    { entity: 'sensor.d', index: 3, show: { legend_value: false } },
  ] as Parameters<typeof legendStates>[0];
  const states = { 'sensor.b': { state: '4.26', attributes: {} } as unknown as HassEntityState };

  it("lists the values the card gives the legend: raw states and the values for now (#828)", () => {
    expect(legendStates(series, [undefined, undefined, 20], states)).toEqual([undefined, 4.3, 20, undefined]);
  });

  it('gives the value of a rangeArea series: the chart only has its band', () => {
    const band = [
      { entity: 'sensor.a', index: 0, type: 'rangeArea', show: { legend_value: true } },
      { entity: 'sensor.b', index: 1, type: 'rangeArea', show: { legend_value: false } },
    ] as Parameters<typeof legendStates>[0];
    expect(legendStates(band, [12.5, 3], {})).toEqual([12.5, undefined]);
    // A band without history yet: no value
    expect(legendStates(band, [null, null], {})).toEqual([null, undefined]);
  });

  it('gives the value of a candlestick series: its last close', () => {
    const candles = [{ entity: 'sensor.a', index: 0, type: 'candlestick', show: { legend_value: true } }] as Parameters<
      typeof legendStates
    >[0];
    expect(legendStates(candles, [14], {})).toEqual([14]);
  });

  it("gives the last value of a column series: the chart's empty buckets after it don't count (#1210)", () => {
    const columns = [{ entity: 'sensor.a', index: 0, type: 'column', show: { legend_value: true } }] as Parameters<
      typeof legendStates
    >[0];
    expect(legendStates(columns, [1.2], {})).toEqual([1.2]);
  });
});

// #1386
describe('the raw state of a series with states', () => {
  const boiler = { state: 'on', attributes: {} } as unknown as HassEntityState;

  it('is the number the state is drawn at', () => {
    expect(rawState(boiler, undefined, undefined)).toBe(1);
    expect(rawState(boiler, undefined, undefined, { 'on': { value: 7 } })).toBe(7);
  });

  it('shows in the legend', () => {
    const serie = { entity: 'binary_sensor.b', index: 0, state_map: { 'on': { value: 7 } }, show: { legend_value: 'raw' as const } };
    expect(legendStates([serie], [], { 'binary_sensor.b': boiler })).toEqual([7]);
  });
});

describe('timelineHeaderState', () => {
  const H = 3600e3;
  const states: StatePoint[] = [
    [1 * H, 'cheap'],
    [3 * H, 'expensive'],
    [5 * H, null],
    [7 * H, 'cheap'],
  ];

  it('shows the last state with true', () => {
    expect(timelineHeaderState(true, states, 4 * H, 'on')).toBe('cheap');
    expect(timelineHeaderState(true, states.slice(0, 3), 4 * H, 'on')).toBeNull();
    expect(timelineHeaderState(true, [], 4 * H, 'on')).toBeNull();
  });

  it('shows the state in effect now, or the next one', () => {
    expect(timelineHeaderState('before_now', states, 4 * H, 'on')).toBe('expensive');
    expect(timelineHeaderState('before_now', states, 6 * H, 'on')).toBeNull();
    expect(timelineHeaderState('after_now', states, 2 * H, 'on')).toBe('expensive');
    expect(timelineHeaderState('after_now', states, 8 * H, 'on')).toBeNull();
  });

  it("shows the entity's own state with raw", () => {
    expect(timelineHeaderState('raw', states, 4 * H, 'on')).toBe('on');
    expect(timelineHeaderState('raw', states, 4 * H, undefined)).toBeNull();
  });
});
