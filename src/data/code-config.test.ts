import { describe, expect, it } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';
import { hasCode, resolveCode } from './code-config';

const hassWith = (states: Record<string, string>, user = 'Ann') =>
  ({
    states: Object.fromEntries(Object.entries(states).map(([id, state]) => [id, { entity_id: id, state }])),
    user: { name: user },
  }) as unknown as HomeAssistant;

describe('resolveCode', () => {
  const hass = hassWith({ 'input_select.span': '12h', 'input_boolean.dark': 'on' });

  it('replaces each [[[ ]]] value by what it returns, anywhere in the config', () => {
    const { config } = resolveCode(
      {
        graph_span: "[[[ return states['input_select.span'].state; ]]]",
        header: { show: '[[[ return true; ]]]', title: '[[[ return `Hello ${user.name}`; ]]]' },
        series: [{ entity: 'sensor.a', stroke_width: '[[[ return 2 + 1; ]]]' }],
        color_list: ['red', "[[[ return hass.states['input_boolean.dark'].state === 'on' ? 'black' : 'white'; ]]]"],
      },
      () => hass,
    );
    expect(config).toEqual({
      graph_span: '12h',
      header: { show: true, title: 'Hello Ann' },
      series: [{ entity: 'sensor.a', stroke_width: 3 }],
      color_list: ['red', 'black'],
    });
  });

  it('leaves an option unset when its code returns nothing', () => {
    const { config } = resolveCode({ graph_span: '[[[ return; ]]]', header: { title: '[[[ return null; ]]]' } }, () => hass);
    expect(config).toEqual({ header: {} });
  });

  it('records the entities the code read', () => {
    const { read } = resolveCode(
      { graph_span: "[[[ return states['input_select.span'].state; ]]]", title: 'input_boolean.dark' },
      () => hass,
    );
    expect([...read]).toEqual(['input_select.span']);
  });

  it('leaves the options that run their code themselves, and EVAL:', () => {
    const own = {
      apex_config: { title: { text: '[[[ return 1; ]]]' } },
      brush: { apex_config: { chart: { height: '[[[ return 1; ]]]' } } },
      yaxis: [{ min: '[[[ return value; ]]]', max: '[[[ return value; ]]]', apex_config: { x: '[[[ return 1; ]]]' } }],
      series: [
        {
          transform: 'return x;',
          data_generator: '[[[ return []; ]]]',
          data_action: { action: '[[[ return 1; ]]]', data: { start_date_time: '[[[ return start; ]]]' } },
          color_threshold: [{ value: '[[[ return min; ]]]', color: 'red' }],
        },
      ],
      now: { label: '[[[ return 1; ]]]', color: '[[[ return 1; ]]]' },
      modern_tooltip: { time_format: '[[[ return 1; ]]]', custom: '[[[ return 1; ]]]' },
      range_selector: {
        presets: [{ name: 'a', skip: '[[[ return 1; ]]]', range_label: '[[[ return 1; ]]]', config: { yaxis: [{ max: '[[[ return value; ]]]' }] } }],
      },
      graph_span: 'EVAL:"1h"',
    };
    expect(resolveCode(own, () => hass).config).toEqual(own);
    expect(hasCode(own)).toBe(false);
  });

  it("resolves the code in a range_selector preset's config", () => {
    const { config } = resolveCode(
      { range_selector: { presets: [{ name: 'a', config: { graph_span: '[[[ return "1h"; ]]]' } }] } },
      () => hass,
    );
    expect(config).toEqual({ range_selector: { presets: [{ name: 'a', config: { graph_span: '1h' } }] } });
  });

  it('names the option whose code fails', () => {
    expect(() => resolveCode({ series: [{ name: '[[[ return states.x.y; ]]]' }] }, () => hass)).toThrow(/^series\[0\]\.name: /);
  });

  it('leaves the original config alone', () => {
    const original = { graph_span: '[[[ return "1h"; ]]]' };
    resolveCode(original, () => hass);
    expect(original.graph_span).toBe('[[[ return "1h"; ]]]');
  });
});

describe('resolveCode with variables', () => {
  it('leaves the variables as written, and gives them to the code', () => {
    const config = { variables: { span: '[[[ return "1h"; ]]]' }, graph_span: '[[[ return variables.span; ]]]' };
    const resolved = resolveCode(config, () => hassWith({}));
    expect(resolved.config).toEqual({ variables: config.variables, graph_span: '1h' });
  });

  it('gives the card as `this`', () => {
    const card = { name: 'the card' };
    expect(resolveCode({ title: '[[[ return this.name; ]]]' }, () => hassWith({}), card).config).toEqual({ title: 'the card' });
  });

  it('has no code for the card to run in the variables', () => {
    expect(hasCode({ variables: { a: '[[[ return 1; ]]]' } })).toBe(false);
  });
});

describe('hasCode', () => {
  it('finds a [[[ ]]] value outside the options that run their code themselves', () => {
    expect(hasCode({ series: [{ entity: 'sensor.a', name: '[[[ return 1; ]]]' }] })).toBe(true);
    expect(hasCode({ graph_span: '1h', series: [{ entity: 'sensor.a' }] })).toBe(false);
  });
});
