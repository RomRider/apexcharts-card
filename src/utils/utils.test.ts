import { afterEach, describe, expect, it, vi } from 'vitest';
import { HomeAssistant } from 'custom-card-helpers';
import {
  atLeastVersion,
  computeUom,
  formatApexDate,
  getLang,
  getPercentFromValue,
  getValueFromPercent,
  interpolateColor,
  invertData,
  isUsingServerTimezone,
  is12Hour,
  mergeConfigTemplates,
  mergeDeep,
  mergeDeepConfig,
  myFormatNumber,
  objectPoints,
  offsetData,
  pointFromObject,
  prettyPrintTime,
  seriesShowWithDefaults,
  seriesUpdates,
  serverTimeToChartTime,
  uniqueSeriesNames,
} from './utils';
import { moment } from '../card/const';
import { ChartCardConfig } from '../types/types';
import { ChartCardPrettyTime } from '../types/types-config';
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

  it('applies several templates in their order, and leaves them as they are for the other cards', () => {
    const templates = {
      a: { graph_span: '1d', series: [{ entity: 'sensor.a', color: 'red' }] },
      b: { graph_span: '2d', series: [{ color: 'blue' }] },
    };
    const before = JSON.parse(JSON.stringify(templates));
    const merge = (names: string[], series: object[]) =>
      mergeConfigTemplates({ config: { apexcharts_card_templates: templates } }, {
        type: 'custom:apexcharts-card',
        config_templates: names,
        series,
      } as any);
    expect(merge(['a', 'b'], [])).toMatchObject({ graph_span: '2d', series: [{ entity: 'sensor.a', color: 'blue' }] });
    expect(merge(['b', 'a'], [])).toMatchObject({ graph_span: '1d', series: [{ entity: 'sensor.a', color: 'red' }] });
    expect(merge(['a', 'b'], [{ color: 'green' }]).series).toEqual([{ entity: 'sensor.a', color: 'green' }]);
    expect(templates).toEqual(before);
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

  it('leaves the points it was given as they are: the history keeps them', () => {
    const history: [number, number][] = [[1000, 5]];
    const [point] = invertData(offsetData(history, (ts) => ts));
    point[1] = 99;
    expect(point).not.toBe(history[0]);
    expect(history).toEqual([[1000, 5]]);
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

describe('serverTimeToChartTime', () => {
  afterEach(() => vi.unstubAllEnvs());

  // The chart draws in the machine's time zone: what it shows is the local time of the moved timestamp
  const shown = (ts: number) => moment(ts).format('YYYY-MM-DD HH:mm');
  // Noon in winter and summer, and around the DST changes of New York (10 March) and Paris (31 March) in 2024
  const times = [
    '2024-01-15T12:00Z',
    '2024-07-01T12:00Z',
    '2024-03-10T06:30Z',
    '2024-03-10T07:30Z',
    '2024-03-31T00:30Z',
    '2024-03-31T03:30Z',
  ].map((time) => Date.parse(time));

  for (const local of ['UTC', 'Europe/Paris', 'America/New_York']) {
    for (const server of ['Asia/Tokyo', 'Europe/Paris', 'America/New_York', 'Asia/Kolkata']) {
      it(`shows the time of a server in ${server} on a machine in ${local}`, () => {
        vi.stubEnv('TZ', local);
        // The machine really is there now
        expect(shown(times[0])).toBe(moment.tz(times[0], local).format('YYYY-MM-DD HH:mm'));
        const toChart = serverTimeToChartTime(server);
        expect(times.map((ts) => toChart && shown(toChart(ts)))).toEqual(
          times.map((ts) => moment.tz(ts, server).format('YYYY-MM-DD HH:mm')),
        );
      });
    }
  }

  it('has nothing to convert without a known time zone', () => {
    expect(serverTimeToChartTime(undefined)).toBeUndefined();
    expect(serverTimeToChartTime('Nowhere/Land')).toBeUndefined();
  });
});

describe('12 or 24 hours, and the language', () => {
  const config = (extra: object) => extra as ChartCardConfig;
  const hass = (time_format?: string, language = 'en') =>
    ({ language, locale: { language, time_format } }) as unknown as HomeAssistant;
  afterEach(() => vi.unstubAllGlobals());

  it("follows hours_12 over Home Assistant's profile", () => {
    expect(is12Hour(config({ hours_12: true }), hass('24'))).toBe(true);
    expect(is12Hour(config({ hours_12: false }), hass('12'))).toBe(false);
  });

  it("follows Home Assistant's profile: 12, 24, its language or the browser's", () => {
    expect(is12Hour(config({}), hass('12', 'fr'))).toBe(true);
    expect(is12Hour(config({}), hass('24', 'en'))).toBe(false);
    expect(is12Hour(config({}), hass('language', 'en'))).toBe(true);
    expect(is12Hour(config({}), hass('language', 'fr'))).toBe(false);
    vi.stubGlobal('navigator', { language: 'fr' });
    expect(is12Hour(config({}), hass('system', 'en'))).toBe(false);
    vi.stubGlobal('navigator', { language: 'en-US' });
    expect(is12Hour(config({}), hass('system', 'fr'))).toBe(true);
  });

  it("follows the card's language without a time format in the profile", () => {
    expect(is12Hour(config({ locale: 'fr' }), hass(undefined, 'en'))).toBe(false);
    expect(is12Hour(undefined, undefined)).toBe(true);
  });

  it("uses the card's locale, then Home Assistant's language, then English", () => {
    expect(getLang(config({ locale: 'de' }), hass(undefined, 'fr'))).toBe('de');
    expect(getLang(config({}), hass(undefined, 'fr'))).toBe('fr');
    expect(getLang(undefined, undefined)).toBe('en');
    // As Home Assistant and Linux write it in places: Intl throws on it
    expect(getLang(config({ locale: 'pt_BR' }), undefined)).toBe('pt-BR');
  });

  it('writes a date with them', () => {
    const date = new Date(2024, 0, 5, 15, 4, 5);
    // Intl puts a narrow space before PM
    const format = (extra: object, withDate?: boolean) =>
      formatApexDate(config(extra), hass(), date, withDate).replace(/\s/g, ' ');
    expect(format({ hours_12: true })).toBe('Jan 5, 2024, 3:04:05 PM');
    expect(format({ hours_12: false })).toBe('Jan 5, 2024, 15:04:05');
    expect(format({ hours_12: true }, false)).toBe('3:04:05 PM');
    expect(format({ hours_12: false, locale: 'fr' })).toBe('5 janv. 2024, 15:04:05');
  });
});

describe('computeUom', () => {
  const watts = { attributes: { unit_of_measurement: 'W' } } as any;
  const none = { attributes: {} } as any;
  const series = (...units: (string | undefined)[]) => units.map((unit) => ({ entity: 'sensor.a', unit }));

  it("is the series' unit, else the entity's, else nothing", () => {
    expect(computeUom(0, series('X'), undefined, watts)).toBe('X');
    expect(computeUom(0, series(undefined), undefined, watts)).toBe('W');
    expect(computeUom(0, series(undefined), undefined, none)).toBe('');
    expect(computeUom(0, series('X'))).toBe('');
  });

  it('reads the entity of the series among several', () => {
    expect(computeUom(1, series('X', undefined), [none, watts])).toBe('W');
    expect(computeUom(1, series(undefined, 'X'), [watts, watts])).toBe('X');
    expect(computeUom(0, series(undefined, 'X'), [none, watts])).toBe('');
  });
});

describe('getPercentFromValue', () => {
  it('is from 0 to 100 by default', () => {
    expect(getPercentFromValue(25, undefined, undefined)).toBe(25);
  });

  it("is the value's place between min and max, and back", () => {
    expect(getPercentFromValue(15, 10, 20)).toBe(50);
    expect(getPercentFromValue(0, -50, 50)).toBe(50);
    expect(getPercentFromValue(30, 10, 20)).toBe(200);
    expect(getValueFromPercent(50, 10, 20)).toBe(15);
    expect(getValueFromPercent(25)).toBe(25);
  });
});

describe('isUsingServerTimezone', () => {
  const hass = (time_zone: string, server: string) =>
    ({ locale: { time_zone }, config: { time_zone: server } }) as unknown as HomeAssistant;

  it('follows the profile, unless the browser does not know the zone of the server', () => {
    expect(isUsingServerTimezone(hass('server', 'Europe/Paris'))).toBe(true);
    expect(isUsingServerTimezone(hass('local', 'Europe/Paris'))).toBe(false);
    expect(isUsingServerTimezone(hass('server', 'Nowhere/Land'))).toBe(false);
    expect(isUsingServerTimezone(undefined)).toBe(false);
  });
});

describe('prettyPrintTime', () => {
  const cases: [string | number, ChartCardPrettyTime, string][] = [
    [0, 'second', '0ms'],
    [5, 'second', '5s'],
    [90, 'second', '1m 30s'],
    [3601, 'second', '1h 0m 1s'],
    [90061, 'second', '1d 1h 1m 1s'],
    [1.5, 'hour', '1h 30m'],
    [0.7, 'hour', '42m'],
    [0.5, 'second', '500ms'],
    [0.4, 'millisecond', '0ms'],
    [-0.4, 'millisecond', '0ms'],
    [1234.567, 'millisecond', '1s 235ms'],
    [-90, 'second', '-1m 30s'],
    ['125', 'minute', '2h 5m'],
    ['unavailable', 'second', '0ms'],
    [NaN, 'second', '0ms'],
    ['1:30:00', 'second', '1h 30m'],
    [2.5, 'week', '17d 12h'],
    [2, 'month', '61d'],
    [13, 'month', '1y 31d'],
    [-13, 'month', '-1y 31d'],
    [364, 'day', '364d'],
    [365, 'day', '1y'],
    [1461, 'day', '4y'],
    [8766, 'hour', '1y 0d 6h'],
    [1234, 'year', '1,234y'],
    [123456789.123, 'second', '3y 332d 21h 33m 9s 123ms'],
  ];
  for (const [value, unit, text] of cases) {
    it(`${value} ${unit} is ${text}`, () => expect(prettyPrintTime(value, unit)).toBe(text));
  }
});
