import { describe, expect, it } from 'vitest';
import {
  atLeastVersion,
  interpolateColor,
  invertData,
  mergeConfigTemplates,
  mergeDeep,
  mergeDeepConfig,
  myFormatNumber,
  objectPoints,
  offsetData,
  pointFromObject,
  seriesShowWithDefaults,
  seriesUpdates,
  uniqueSeriesNames,
} from './utils';
import { evalApexConfig } from '../layouts/apex-layouts';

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

describe('seriesShowWithDefaults', () => {
  const DEFAULTS = {
    in_legend: true,
    in_tooltip: true,
    legend_value: true,
    in_chart: true,
    in_header: true,
    unit: true,
    name_in_header: true,
    highlight_on_hover: true,
    null_in_header: true,
    zero_in_header: true,
    offset_in_name: true,
  };

  it('applies every default to a series without a show: block', () => {
    expect(seriesShowWithDefaults(undefined)).toEqual(DEFAULTS);
  });

  it('applies the same defaults to a series with a show: block (#1157)', () => {
    expect(seriesShowWithDefaults({ legend_value: true })).toEqual(DEFAULTS);
    expect(seriesShowWithDefaults({ legend_value: false }).unit).toBe(true);
  });

  it('keeps the values the user set', () => {
    expect(seriesShowWithDefaults({ unit: false }).unit).toBe(false);
    expect(seriesShowWithDefaults({ unit: 'before_value' }).unit).toBe('before_value');
    expect(seriesShowWithDefaults({ in_header: 'raw', in_legend: false })).toMatchObject({
      in_header: 'raw',
      in_legend: false,
    });
  });

  it('keeps the options that have no default', () => {
    const result = seriesShowWithDefaults({ as_duration: 'hour', in_brush: true, extremas: 'min' });
    expect(result).toMatchObject({ as_duration: 'hour', in_brush: true, extremas: 'min' });
  });

  it('hides a series shown only in the brush from the header, unless asked for', () => {
    expect(seriesShowWithDefaults({ in_chart: false, in_brush: true }).in_header).toBe(false);
    expect(seriesShowWithDefaults({ in_chart: false, in_brush: true, in_header: true }).in_header).toBe(true);
    expect(seriesShowWithDefaults({ in_chart: false }).in_header).toBe(true);
  });

  it('does not change the object it is given', () => {
    const show = { legend_value: false };
    seriesShowWithDefaults(show);
    expect(show).toEqual({ legend_value: false });
  });
});

describe('uniqueSeriesNames', () => {
  it('keeps unique names as they are', () => {
    expect(uniqueSeriesNames(['a', 'b'])).toEqual(['a', 'b']);
  });

  it('makes repeated names unique without changing how they look', () => {
    const names = uniqueSeriesNames(['a', 'b', 'a', 'a']);
    expect(new Set(names).size).toBe(4);
    expect(names.map((name) => name.replace(/\u200B/g, ''))).toEqual(['a', 'b', 'a', 'a']);
    expect(names[0]).toBe('a');
  });

  it('does not collide with a name that already ends with the suffix', () => {
    const names = uniqueSeriesNames(['a\u200B', 'a', 'a']);
    expect(new Set(names).size).toBe(3);
  });
});

describe('seriesUpdates', () => {
  const data: [number, number | null][] = [[1, 2]];

  it('names each series', () => {
    expect(seriesUpdates([{ data }, { data: [] }], ['A', 'B'], [])).toEqual([
      { data, name: 'A', hidden: false },
      { data: [], name: 'B', hidden: false },
    ]);
  });

  it('keeps the series hidden in the chart hidden, and the others shown', () => {
    // Without `hidden`, ApexCharts falls back to the series' first `hidden` (from `hidden_by_default`): a series
    // shown again from the legend would be hidden at the next update
    expect(seriesUpdates([{ data }, { data }, { data }], ['A', 'B', 'C'], [1]).map((serie) => serie.hidden)).toEqual([
      false,
      true,
      false,
    ]);
  });
});

describe('interpolateColor', () => {
  it('blends two opaque colors, as before', () => {
    expect(interpolateColor('#000000', '#ffffff', 0)).toBe('#000000');
    expect(interpolateColor('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(interpolateColor('#ff0000', '#0000ff', 0.5)).toBe('#7f007f');
  });

  it('blends the transparency too', () => {
    expect(interpolateColor('#ff000000', '#0000ffff', 0.5)).toBe('#7f007f7f');
    expect(interpolateColor('#ff0000', '#ff000000', 0.5)).toBe('#ff00007f');
  });

  it('returns 6-digit hex when the blend is opaque', () => {
    expect(interpolateColor('#ff0000ff', '#0000ff', 0.5)).toBe('#7f007f');
  });

  it('returns the first color when one is not a hex color', () => {
    expect(interpolateColor('red', '#0000ff', 0.5)).toBe('red');
    expect(interpolateColor('#ff0000', 'var(--x)', 0.5)).toBe('#ff0000');
  });
});

describe('atLeastVersion', () => {
  it('compares the major and minor versions', () => {
    expect(atLeastVersion('2025.11.0', 2025, 11)).toBe(true);
    expect(atLeastVersion('2025.12.0b1', 2025, 11)).toBe(true);
    expect(atLeastVersion('2026.1.0', 2025, 11)).toBe(true);
    expect(atLeastVersion('2025.10.4', 2025, 11)).toBe(false);
    expect(atLeastVersion('2024.12.0', 2025, 11)).toBe(false);
  });

  it('works with dev versions', () => {
    expect(atLeastVersion('2026.1.0.dev0', 2025, 11)).toBe(true);
  });
});

// data_generator points may carry extra elements after the value, for a custom tooltip or formatter (#1237)
describe('objectPoints', () => {
  it('gives the points a data_generator returned as objects back as objects, with their new x and y', () => {
    const moved = invertData(
      offsetData<number | null>([pointFromObject({ x: 1000, y: 5, fillColor: '#f00' }), [2000, 6, { label: 'a' }]] as never, (ts) => ts + 10),
    );
    expect(objectPoints(moved)).toEqual([
      { x: 1010, y: -5, fillColor: '#f00' },
      [2010, -6, { label: 'a' }],
    ]);
  });
});

describe('offsetData', () => {
  it('moves each point and keeps what follows its value', () => {
    expect(offsetData<number | null>([[1000, 5, { label: 'a' }] as never, [2000, 6]], (ts) => ts + 10)).toEqual([
      [1010, 5, { label: 'a' }],
      [2010, 6],
    ]);
  });

  it('drops a point drawnAt places nowhere', () => {
    expect(offsetData([[1000, 5], [2000, 6]], (ts) => (ts === 1000 ? undefined : ts))).toEqual([[2000, 6]]);
  });
});

describe('invertData', () => {
  it('negates each value and keeps what follows it', () => {
    expect(invertData([[1000, 5, 'x'] as never, [2000, null], [3000, -2]])).toEqual([
      [1000, -5, 'x'],
      [2000, null],
      [3000, 2],
    ]);
  });
});
