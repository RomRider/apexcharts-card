import { describe, expect, it } from 'vitest';
import { HassEntity } from 'home-assistant-js-websocket';
import { aggregateUntil, historyState, legendStates, rawState } from './series-state';
import { EntityCachePoints } from './types';

// A forecast: a point before now (10) and one after (20), the series ends at 30
const NOW = 1000;
const graph = {
  lastState: 30,
  history: [
    [NOW - 200, 10],
    [NOW, 0],
    [NOW + 200, 30],
  ] as EntityCachePoints,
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

  it('sums or averages the values up to now', () => {
    expect(historyState('sum', graph, NOW)).toBe(10);
    expect(historyState('average', graph, NOW)).toBe(5);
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

describe('aggregateUntil', () => {
  const history: EntityCachePoints = [
    [100, 4],
    [200, null],
    [300, 0],
    [400, 2],
    [500, 100],
  ];

  it('leaves out the points after now', () => {
    expect(aggregateUntil(history, 400, 'sum')).toBe(6);
    expect(aggregateUntil(history, 450, 'sum')).toBe(6);
  });

  it('counts zeros but not missing values in the average', () => {
    expect(aggregateUntil(history, 400, 'average')).toBe(2);
  });

  it('has no value without any point up to now', () => {
    expect(aggregateUntil(history, 50, 'sum')).toBeNull();
    expect(aggregateUntil([[100, null]], 200, 'average')).toBeNull();
    expect(aggregateUntil([], 200, 'sum')).toBeNull();
  });
});

describe('rawState', () => {
  const entity = { state: '12.3456', attributes: { power: 7.891 } } as unknown as HassEntity;

  it("reads the entity's state, rounded to the series' precision", () => {
    expect(rawState(entity, undefined, 2)).toBe(12.35);
  });

  it('reads an attribute', () => {
    expect(rawState(entity, 'power', 1)).toBe(7.9);
  });

  it('has no value for a missing entity or a non-numeric state', () => {
    expect(rawState(undefined, undefined, 2)).toBeNull();
    expect(rawState({ state: 'unavailable', attributes: {} } as unknown as HassEntity, undefined, 2)).toBeNull();
  });
});

describe('legendStates', () => {
  const series = [
    { entity: 'sensor.a', index: 0, show: { legend_value: true } },
    { entity: 'sensor.b', index: 1, float_precision: 1, show: { legend_value: 'raw' } },
    { entity: 'sensor.c', index: 2, show: { legend_value: 'after_now' } },
    { entity: 'sensor.d', index: 3, show: { legend_value: false } },
    { entity: 'sensor.e', index: 4, show: { legend_value: 'sum' } },
  ] as Parameters<typeof legendStates>[0];
  const states = { 'sensor.b': { state: '4.26', attributes: {} } as unknown as HassEntity };

  it('lists the values the card gives the legend: raw states, the values for now and the sums (#828)', () => {
    expect(legendStates(series, [undefined, undefined, 20, undefined, 42], states)).toEqual([
      undefined,
      4.3,
      20,
      undefined,
      42,
    ]);
  });
});
