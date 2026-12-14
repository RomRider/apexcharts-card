import { describe, expect, it } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';
import { evalString, evalText, isCode, liveHass, trackedEntityChanged, usesEval } from './eval-hass';
import { evalApexConfig } from '../layouts/apex-layouts';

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

describe('evalText', () => {
  const hass = hassWith({ 'sensor.price': '135' });

  it('returns any other text as it is, undefined too', () => {
    expect(evalText('Now', hass, 'now', new Date(0))).toBe('Now');
    expect(evalText(undefined, hass, 'now', new Date(0))).toBeUndefined();
  });

  it('calls the function of `EVAL:` with the arguments and hass, as text', () => {
    const label = "EVAL:(now, hass) => `Now: ${hass.states['sensor.price'].state} @ ${now.getTime()}`";
    expect(evalText(label, hass, 'now', new Date(42))).toBe('Now: 135 @ 42');
    expect(evalText('EVAL:() => 7', hass, '')).toBe('7');
  });

  it('gives undefined when the function returns nothing', () => {
    expect(evalText('EVAL:() => undefined', hass, '')).toBeUndefined();
    expect(evalText('EVAL:() => null', hass, '')).toBeUndefined();
    expect(evalText('[[[ ]]]', hass, '')).toBeUndefined();
  });

  it('runs a `[[[ ]]]` body with the arguments named by `params`, and hass', () => {
    const label = "[[[ return `Now: ${hass.states['sensor.price'].state} @ ${now.getTime()}`; ]]]";
    expect(evalText(label, hass, 'now', new Date(42))).toBe('Now: 135 @ 42');
  });
});

describe('isCode', () => {
  it('tells `EVAL:` and `[[[ ]]]` code from any other value', () => {
    expect(isCode('EVAL:1')).toBe(true);
    expect(isCode('  EVAL:1')).toBe(true);
    expect(isCode('[[[ return 1 ]]]')).toBe(true);
    expect(isCode(' [[[\n  return 1;\n]]]\n')).toBe(true);
    expect(isCode('[[[ return 1')).toBe(false);
    expect(isCode('eval:1')).toBe(false);
    expect(isCode('sensor.a')).toBe(false);
    expect(isCode(5)).toBe(false);
    expect(isCode(undefined)).toBe(false);
  });
});

describe('evalString', () => {
  const hass = hassWith({ 'sensor.a': '4' });

  it('returns any other string as it is', () => {
    expect(evalString('abc', hass)).toBe('abc');
  });

  it('gives what an `EVAL:` expression gives', () => {
    expect(evalString("EVAL:hass.states['sensor.a'].state * 2", hass)).toBe(8);
    expect((evalString('EVAL:function (v) { return v + 1; }', hass) as any)(1)).toBe(2);
  });

  it('without params, gives what a `[[[ ]]]` body returns, like button-card', () => {
    expect(evalString("[[[ return hass.states['sensor.a'].state * 2; ]]]", hass)).toBe(8);
    expect((evalString('[[[ return (v) => v + 1; ]]]', hass) as any)(1)).toBe(2);
    expect(evalString('[[[ const x = 1; ]]]', hass)).toBeUndefined();
  });

  it('with params, gives the function of them whose body the `[[[ ]]]` is', () => {
    const fn = evalString("[[[ return min + max + Number(hass.states['sensor.a'].state); ]]]", hass, 'min, max') as any;
    expect(fn(1, 2)).toBe(7);
    const custom = evalString('[[[ return title + rows.length; ]]]', hass, '{ title, rows }') as any;
    expect(custom({ title: 'T', rows: [1, 2] })).toBe('T2');
  });

  it('ends the body on its own line, so that a comment on its last line does not hide the end', () => {
    expect((evalString('[[[ return 3 // three ]]]', hass, '') as any)()).toBe(3);
  });
});

describe('the names every [[[ ]]] gets', () => {
  it('gives states and user, read from hass each time', () => {
    const card: { hass?: HomeAssistant } = {};
    const tracked = liveHass(() => card.hass);
    const fn = evalString("[[[ return (states['sensor.a']?.state ?? 'none') + ' ' + (user?.name ?? 'nobody'); ]]]", tracked.hass, '') as any;
    expect(fn()).toBe('none nobody');
    card.hass = { ...hassWith({ 'sensor.a': '4' }), user: { name: 'Ann' } } as unknown as HomeAssistant;
    expect(fn()).toBe('4 Ann');
    expect([...tracked.entities]).toEqual(['sensor.a']);
  });

  it('gives them to apex_config code too', () => {
    const hass = { ...hassWith({ 'sensor.a': '4' }), user: { name: 'Ann' } } as unknown as HomeAssistant;
    expect(evalString("[[[ return states['sensor.a'].state + user.name; ]]]", hass)).toBe('4Ann');
    expect(Object.keys(evalString('[[[ return states; ]]]', hass) as object)).toEqual(['sensor.a']);
  });

  it('lets the option name its own values', () => {
    const fn = evalString('[[[ return value + min; ]]]', hassWith({}), 'value, min') as any;
    expect(fn(1, 2)).toBe(3);
  });
});

describe('variables and this', () => {
  const hass = hassWith({ 'sensor.a': '4' });
  const card = { name: 'the card' };

  it('gives the variables, whose own code runs when read, in any order', () => {
    const tracked = liveHass(() => hass, {
      card,
      variables: { unit: 'W', double: "[[[ return variables.base * 2; ]]]", base: "[[[ return Number(states['sensor.a'].state); ]]]" },
    });
    expect(evalString('[[[ return variables.double + variables.unit; ]]]', tracked.hass)).toBe('8W');
    expect([...tracked.entities]).toEqual(['sensor.a']);
  });

  it('gives them to the options that call their code', () => {
    const tracked = liveHass(() => hass, { variables: { offset: 10 } });
    const fn = evalString('[[[ return value + variables.offset; ]]]', tracked.hass, 'value') as any;
    expect(fn(1)).toBe(11);
  });

  it('gives the card as `this`, also in the variables', () => {
    const tracked = liveHass(() => hass, { card, variables: { who: '[[[ return this.name; ]]]' } });
    expect(evalString('[[[ return this.name + variables.who; ]]]', tracked.hass)).toBe('the cardthe card');
    expect((evalString('[[[ return this.name; ]]]', tracked.hass, '') as any)()).toBe('the card');
  });

  it('names the variables that read each other', () => {
    const tracked = liveHass(() => hass, { variables: { a: '[[[ return variables.b; ]]]', b: '[[[ return variables.a; ]]]' } });
    expect(() => evalString('[[[ return variables.a; ]]]', tracked.hass)).toThrow('variables.a reads itself');
  });

  it('has no variables without a card', () => {
    expect(evalString('[[[ return Object.keys(variables).length; ]]]', hass)).toBe(0);
  });
});

describe('usesEval', () => {
  it('finds an `EVAL:` string anywhere in a config', () => {
    expect(usesEval({ apex_config: { yaxis: [{ labels: { formatter: ' EVAL:(v) => v' } }] } })).toBe(true);
    expect(usesEval({ series: [{ color_threshold: [{ value: 'EVAL:1' }] }] })).toBe(true);
    expect(usesEval({ apex_config: { formatter: '[[[ return 1 ]]]' }, name: 'EVAL', series: [null] })).toBe(false);
  });
});
