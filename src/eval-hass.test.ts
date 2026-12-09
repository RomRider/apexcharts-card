import { describe, expect, it } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';
import { liveHass, trackedEntityChanged } from './eval-hass';
import { evalApexConfig } from './apex-layouts';

const hassWith = (states: Record<string, string>) =>
  ({
    states: Object.fromEntries(Object.entries(states).map(([id, state]) => [id, { entity_id: id, state }])),
    language: 'en',
  }) as unknown as HomeAssistant;

describe('liveHass', () => {
  it('reads the hass of the moment', () => {
    const card: { hass?: HomeAssistant } = {};
    const { hass } = liveHass(() => card.hass);
    expect(hass.states).toBeUndefined();
    card.hass = hassWith({ 'sensor.a': '1' });
    expect(hass.states['sensor.a'].state).toBe('1');
    expect(hass.language).toBe('en');
    card.hass = hassWith({ 'sensor.a': '2' });
    expect(hass.states['sensor.a'].state).toBe('2');
  });

  it('records the entities read through hass.states, when the code reads them', () => {
    const tracked = liveHass(() => hassWith({ 'sensor.a': '1', 'sensor.b': '2' }));
    const result: any = evalApexConfig(
      { f: "EVAL:function () { return hass.states['sensor.a'].state + (hass.states['sensor.missing'] ? 1 : 0); }" },
      tracked.hass,
    );
    expect([...tracked.entities]).toEqual([]);
    expect(result.f()).toBe('10');
    expect([...tracked.entities].sort()).toEqual(['sensor.a', 'sensor.missing']);
  });

  it('records the entities of a states object kept aside', () => {
    const tracked = liveHass(() => hassWith({ 'sensor.a': '1' }));
    const states = tracked.hass.states;
    expect(states['sensor.a'].state).toBe('1');
    expect([...tracked.entities]).toEqual(['sensor.a']);
  });

  it('does not record what is not an entity id', () => {
    const tracked = liveHass(() => hassWith({ 'sensor.a': '1' }));
    const states = tracked.hass.states as any;
    void states.toString;
    void states[Symbol.iterator];
    expect(Object.keys(states)).toEqual(['sensor.a']);
    expect('sensor.a' in states).toBe(true);
    expect('sensor.b' in states).toBe(false);
    expect([...tracked.entities]).toEqual([]);
  });

  it('calls hass methods with the current hass', () => {
    const hass = {
      value: 3,
      double(this: { value: number }) {
        return this.value * 2;
      },
    } as unknown as HomeAssistant;
    const result: any = evalApexConfig(
      { f: 'EVAL:function () { return hass.double(); }' },
      liveHass(() => hass).hass,
    );
    expect(result.f()).toBe(6);
  });

  it('lists the keys of the current hass', () => {
    const result: any = evalApexConfig(
      { f: "EVAL:function () { return Object.keys(hass).join(',') + ('states' in hass); }" },
      liveHass(() => hassWith({})).hass,
    );
    expect(result.f()).toBe('states,languagetrue');
  });
});

describe('trackedEntityChanged', () => {
  const before = hassWith({ 'sensor.a': '1', 'sensor.b': '2' }).states;

  it('is true when a recorded entity changed, appeared or went away', () => {
    expect(trackedEntityChanged(new Set(['sensor.a']), before, { ...before, 'sensor.a': { state: '3' } as any })).toBe(
      true,
    );
    expect(trackedEntityChanged(new Set(['sensor.c']), before, { ...before, 'sensor.c': { state: '3' } as any })).toBe(
      true,
    );
    const without = { ...before };
    delete without['sensor.a'];
    expect(trackedEntityChanged(new Set(['sensor.a']), before, without)).toBe(true);
  });

  it('is false when only other entities changed, or nothing was recorded', () => {
    const after = { ...before, 'sensor.b': { state: '3' } as any };
    expect(trackedEntityChanged(new Set(['sensor.a']), before, after)).toBe(false);
    expect(trackedEntityChanged(new Set(), before, after)).toBe(false);
  });

  it('is false without previous states: the chart is drawn with the first ones', () => {
    expect(trackedEntityChanged(new Set(['sensor.a']), undefined, before)).toBe(false);
  });
});
