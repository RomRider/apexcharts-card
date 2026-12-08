import { describe, expect, it } from 'vitest';
import { mergeConfigTemplates, mergeDeep, mergeDeepConfig, myFormatNumber } from './utils';
import { evalApexConfig } from './apex-layouts';

describe('mergeDeep', () => {
  it('merges nested objects, replaces arrays and mutates only the target', () => {
    const nested = { b: 1 };
    const target: any = { a: nested, list: [1, 2, 3], keep: 'x' };
    const result = mergeDeep(target, { a: { c: 2 }, list: [4], added: true });
    expect(result).toBe(target);
    expect(result).toEqual({ a: { b: 1, c: 2 }, list: [4], keep: 'x', added: true });
    expect(nested).toEqual({ b: 1 });
  });

  it('returns the source when either side is not an object', () => {
    expect(mergeDeep(undefined, { a: 1 })).toEqual({ a: 1 });
    expect(mergeDeep({ a: 1 }, 'text')).toBe('text');
    expect(mergeDeep({ a: 1 }, [1])).toEqual([1]);
  });
});

describe('mergeDeepConfig', () => {
  it('merges arrays item by item', () => {
    const result = mergeDeepConfig(
      { series: [{ entity: 'sensor.a', color: 'red' }, { entity: 'sensor.b' }] },
      { series: [{ color: 'blue' }] },
    );
    expect(result).toEqual({ series: [{ entity: 'sensor.a', color: 'blue' }, { entity: 'sensor.b' }] });
  });
});

describe('mergeConfigTemplates', () => {
  const lovelace = {
    config: {
      apexcharts_card_templates: {
        base: { graph_span: '2d', header: { show: true } },
        child: { config_templates: 'base', header: { title: 'Child' } },
      },
    },
  };

  it('applies templates, then the card config, recursively', () => {
    const result = mergeConfigTemplates(lovelace, {
      type: 'custom:apexcharts-card',
      config_templates: ['child'],
      series: [{ entity: 'sensor.a' }],
      graph_span: '1d',
    });
    expect(result).toMatchObject({
      graph_span: '1d',
      header: { show: true, title: 'Child' },
      series: [{ entity: 'sensor.a' }],
    });
  });

  it('reports a missing template', () => {
    expect(() =>
      mergeConfigTemplates(lovelace, { type: 'custom:apexcharts-card', config_templates: ['nope'], series: [] }),
    ).toThrow("apexchart-card template 'nope' is missing from your config!");
  });
});

describe('evalApexConfig', () => {
  it('evaluates EVAL: strings, drops null keys, keeps nulls in arrays, and leaves the original alone', () => {
    const original = {
      chart: { height: 300, toolbar: null },
      yaxis: [null, { labels: { formatter: 'EVAL:function (v) { return v * 2; }' } }],
      title: { text: ' EVAL:null' },
    };
    const copy = JSON.parse(JSON.stringify(original));
    const result: any = evalApexConfig(original);
    expect(original).toEqual(copy);
    expect(result.chart).toEqual({ height: 300 });
    expect(result.yaxis[0]).toBeNull();
    expect(result.yaxis[1].labels.formatter(21)).toBe(42);
    expect(result.title).toEqual({ text: null });
  });
});

describe('myFormatNumber', () => {
  const locale = (number_format: string, language = 'de') =>
    ({ language, number_format, time_format: 'language' }) as unknown as Parameters<typeof myFormatNumber>[1];

  it("formats quote_decimal as 1'234.5, whatever the language", () => {
    // The de-CH group separator is ' or ’ depending on the browser's ICU version.
    expect(myFormatNumber(1234.5, locale('quote_decimal'), 1)).toMatch(/^1['’]234\.5$/);
    expect(myFormatNumber(1234567.89, locale('quote_decimal', 'en'), 2)).toMatch(/^1['’]234['’]567\.89$/);
  });

  it('keeps the other formats as they were', () => {
    expect(myFormatNumber(1234.5, locale('language'), 1)).toBe('1.234,5');
    expect(myFormatNumber(1234.5, locale('comma_decimal'), 1)).toBe('1,234.5');
    expect(myFormatNumber(1234.5, locale('none'), 1)).toBe('1234.5');
  });
});
