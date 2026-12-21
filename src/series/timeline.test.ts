import { describe, expect, it } from 'vitest';
import {
  findStateEntry,
  resumeStateCache,
  StateColors,
  stateLabel,
  StatePoint,
  timelineAxisRange,
  timelineConfigError,
  timelineRowEnd,
  timelineSeries,
  timelineTooltip,
  timelineState,
  toSegments,
  UNAVAILABLE_COLOR,
  UNKNOWN_COLOR,
} from './timeline';
import { ChartCardExternalConfig, ChartCardStateMap } from '../types/types-config';

const H = 3600e3;

describe('toSegments', () => {
  it('is empty without points', () => {
    expect(toSegments([], 0, 10 * H)).toEqual([]);
  });

  it('runs each state until the next change, and the last one until the end', () => {
    const points: StatePoint[] = [
      [1 * H, 'on'],
      [3 * H, 'off'],
      [5 * H, 'on'],
    ];
    expect(toSegments(points, 0, 10 * H)).toEqual([
      { start: 1 * H, end: 3 * H, state: 'on' },
      { start: 3 * H, end: 5 * H, state: 'off' },
      { start: 5 * H, end: 10 * H, state: 'on' },
    ]);
  });

  it('merges consecutive equal states', () => {
    const points: StatePoint[] = [
      [1 * H, 'on'],
      [2 * H, 'on'],
      [3 * H, 'off'],
      [4 * H, 'off'],
    ];
    expect(toSegments(points, 0, 10 * H)).toEqual([
      { start: 1 * H, end: 3 * H, state: 'on' },
      { start: 3 * H, end: 10 * H, state: 'off' },
    ]);
  });

  it('leaves a gap for null states', () => {
    const points: StatePoint[] = [
      [1 * H, 'on'],
      [2 * H, null],
      [4 * H, 'on'],
    ];
    expect(toSegments(points, 0, 10 * H)).toEqual([
      { start: 1 * H, end: 2 * H, state: 'on' },
      { start: 4 * H, end: 10 * H, state: 'on' },
    ]);
  });

  it('keeps unavailable and unknown as states of their own', () => {
    const points: StatePoint[] = [
      [1 * H, 'on'],
      [2 * H, 'unavailable'],
      [3 * H, 'unknown'],
    ];
    expect(toSegments(points, 0, 4 * H).map((s) => s.state)).toEqual(['on', 'unavailable', 'unknown']);
  });

  it('clips segments to the displayed range', () => {
    const points: StatePoint[] = [
      [-5 * H, 'on'],
      [2 * H, 'off'],
      [12 * H, 'on'],
    ];
    expect(toSegments(points, 0, 10 * H)).toEqual([
      { start: 0, end: 2 * H, state: 'on' },
      { start: 2 * H, end: 10 * H, state: 'off' },
    ]);
  });

  it('drops the last state when the end is its own timestamp (extend_to: false)', () => {
    const points: StatePoint[] = [
      [1 * H, 'on'],
      [3 * H, 'off'],
    ];
    expect(toSegments(points, 0, 3 * H)).toEqual([{ start: 1 * H, end: 3 * H, state: 'on' }]);
  });

  it('sorts unordered points', () => {
    const points: StatePoint[] = [
      [3 * H, 'off'],
      [1 * H, 'on'],
    ];
    expect(toSegments(points, 0, 4 * H)).toEqual([
      { start: 1 * H, end: 3 * H, state: 'on' },
      { start: 3 * H, end: 4 * H, state: 'off' },
    ]);
  });
});

describe('findStateEntry', () => {
  const map: ChartCardStateMap = {
    on: { color: 'red', label: 'Open' },
    off: { color: 'green' },
  };

  it('finds the entry of a state', () => {
    expect(findStateEntry('on', map)).toEqual({ color: 'red', label: 'Open' });
    expect(findStateEntry('off', map)).toEqual({ color: 'green' });
  });

  it('is undefined without a map or an entry', () => {
    expect(findStateEntry('on', undefined)).toBeUndefined();
    expect(findStateEntry('heat', map)).toBeUndefined();
  });

  // HA's YAML-mode dashboards read unquoted on/off/yes/no keys as booleans
  it('matches the keys true and false to on/yes and off/no (unquoted YAML keys)', () => {
    const unquoted: ChartCardStateMap = { true: { color: 'red' }, false: { color: 'green' } };
    expect(findStateEntry('on', unquoted)).toEqual({ color: 'red' });
    expect(findStateEntry('yes', unquoted)).toEqual({ color: 'red' });
    expect(findStateEntry('true', unquoted)).toEqual({ color: 'red' });
    expect(findStateEntry('off', unquoted)).toEqual({ color: 'green' });
    expect(findStateEntry('no', unquoted)).toEqual({ color: 'green' });
    expect(findStateEntry('false', unquoted)).toEqual({ color: 'green' });
  });

  it('prefers an exact key over the true/false alias', () => {
    const both: ChartCardStateMap = { true: { color: 'red' }, on: { color: 'blue' } };
    expect(findStateEntry('on', both)).toEqual({ color: 'blue' });
    expect(findStateEntry('yes', both)).toEqual({ color: 'red' });
  });
});

describe('StateColors', () => {
  const palette = ['#111111', '#222222', '#333333'];

  it('uses the color from the state_map', () => {
    const colors = new StateColors(palette);
    expect(colors.color('on', { on: { color: 'red' } })).toBe('red');
  });

  it('gives each new state the next palette color, the same one on every row', () => {
    const colors = new StateColors(palette);
    expect(colors.color('on')).toBe('#111111');
    expect(colors.color('off')).toBe('#222222');
    expect(colors.color('on')).toBe('#111111');
    expect(colors.color('heat')).toBe('#333333');
    expect(colors.color('cool')).toBe('#111111');
  });

  it('does not use up a palette color for states colored by the state_map', () => {
    const colors = new StateColors(palette);
    expect(colors.color('on', { on: { color: 'red' } })).toBe('red');
    expect(colors.color('off')).toBe('#111111');
  });

  // Same as Home Assistant's history-graph: unavailable is a gap, unknown is dark grey
  it("uses Home Assistant's history colors for unavailable and unknown", () => {
    expect(UNAVAILABLE_COLOR).toBe('var(--history-unavailable-color, transparent)');
    expect(UNKNOWN_COLOR).toBe('var(--history-unknown-color, #9e9e9e)');
    const colors = new StateColors(palette);
    expect(colors.color('unavailable')).toBe(UNAVAILABLE_COLOR);
    expect(colors.color('unknown')).toBe(UNKNOWN_COLOR);
    expect(colors.color('on')).toBe('#111111');
  });

  it('lets the state_map color unavailable and unknown', () => {
    const colors = new StateColors(palette);
    expect(colors.color('unavailable', { unavailable: { color: 'black' } })).toBe('black');
    expect(colors.color('unknown', { unknown: { color: 'white' } })).toBe('white');
  });

  it('skips palette colors already given to a state by a state_map', () => {
    const colors = new StateColors(palette, [{ on: { color: '#111111' } }, undefined, { open: { color: '#333333' } }]);
    expect(colors.color('off')).toBe('#222222');
    expect(colors.color('closed')).toBe('#222222');
  });

  it('uses the whole palette when the state_maps use all of it', () => {
    const colors = new StateColors(['#111111'], [{ on: { color: '#111111' } }]);
    expect(colors.color('off')).toBe('#111111');
  });

  it('falls back to the palette when a state_map entry has no color', () => {
    const colors = new StateColors(palette);
    expect(colors.color('on', { on: { label: 'Open' } })).toBe('#111111');
  });
});

describe('stateLabel', () => {
  const format = (state: string) => `formatted ${state}`;

  it('uses the label from the state_map', () => {
    expect(stateLabel('on', { on: { label: 'Open' } }, format)).toBe('Open');
  });

  it("uses Home Assistant's formatting otherwise", () => {
    expect(stateLabel('on', { on: { color: 'red' } }, format)).toBe('formatted on');
    expect(stateLabel('on', undefined, format)).toBe('formatted on');
  });

  it('falls back to the raw state', () => {
    expect(stateLabel('on', undefined, undefined)).toBe('on');
    expect(stateLabel('on', undefined, () => '')).toBe('on');
  });
});

describe('timelineState', () => {
  it('keeps strings', () => {
    expect(timelineState('on')).toBe('on');
    expect(timelineState('')).toBe('');
  });

  it('turns numbers and booleans into strings', () => {
    expect(timelineState(21.5)).toBe('21.5');
    expect(timelineState(true)).toBe('true');
  });

  it('is null for null and undefined', () => {
    expect(timelineState(null)).toBeNull();
    expect(timelineState(undefined)).toBeNull();
  });
});

describe('resumeStateCache', () => {
  const start = 10 * H;

  it('fetches everything from the start without a cache', () => {
    expect(resumeStateCache(undefined, start)).toEqual({ points: [], fetchStart: start, skipInitialState: false });
    expect(resumeStateCache([], start)).toEqual({ points: [], fetchStart: start, skipInitialState: false });
  });

  it('keeps the state in effect at the start and what follows, and fetches after the last one', () => {
    const cached: StatePoint[] = [
      [1 * H, 'off'],
      [8 * H, 'on'],
      [12 * H, 'off'],
      [14 * H, 'on'],
    ];
    expect(resumeStateCache(cached, start)).toEqual({
      points: [
        [8 * H, 'on'],
        [12 * H, 'off'],
        [14 * H, 'on'],
      ],
      fetchStart: 14 * H + 1,
      skipInitialState: true,
    });
  });

  // A row where only an attribute changed keeps the last_changed of its state: resuming from the last point would
  // fetch it again
  it('fetches after the last row fetched, when it knows it', () => {
    const cached: StatePoint[] = [
      [8 * H, 'on'],
      [12 * H, 'off'],
    ];
    expect(resumeStateCache(cached, start, 13 * H).fetchStart).toBe(13 * H + 1);
  });

  it('keeps everything when the cache starts after the start', () => {
    const cached: StatePoint[] = [
      [11 * H, 'on'],
      [12 * H, 'off'],
    ];
    expect(resumeStateCache(cached, start).points).toEqual(cached);
  });

  it('fetches everything again when the whole cache is before the start', () => {
    const cached: StatePoint[] = [
      [1 * H, 'off'],
      [8 * H, 'on'],
    ];
    expect(resumeStateCache(cached, start)).toEqual({ points: [], fetchStart: start, skipInitialState: false });
  });
});

describe('timelineSeries', () => {
  it('gives each bar a readable text color for its label', () => {
    const colors = new StateColors(['#111111']);
    const [row] = timelineSeries(
      [
        {
          name: 'Door',
          segments: [
            { start: 0, end: H, state: 'dark' },
            { start: H, end: 2 * H, state: 'light' },
            { start: 2 * H, end: 3 * H, state: 'unavailable' },
            { start: 3 * H, end: 4 * H, state: 'faint' },
          ],
          stateMap: {
            dark: { color: '#123456' },
            light: { color: '#f1c40f' },
            unavailable: { color: '#00000000' },
            faint: { color: '#ff000033' },
          },
        },
      ],
      colors,
      (color) => color,
      '#abcdef',
    );
    expect(row.data.map((point) => point.textColor)).toEqual(['#fff', '#000', '#abcdef', '#abcdef']);
  });

  it('follows ha_label_contrast, except on a mostly transparent bar', () => {
    const rows = [
      {
        name: 'Door',
        segments: [
          { start: 0, end: H, state: 'off' },
          { start: H, end: 2 * H, state: 'faint' },
        ],
        stateMap: { off: { color: '#9e9e9e' }, faint: { color: '#9e9e9e33' } },
      },
    ];
    const textColors = (haContrast?: boolean) =>
      timelineSeries(rows, new StateColors(['#111111']), (color) => color, '#abcdef', haContrast)[0].data.map(
        (point) => point.textColor,
      );
    expect(textColors()).toEqual(['#000', '#abcdef']);
    expect(textColors(true)).toEqual(['#fff', '#abcdef']);
  });

  it('makes one series per row, one bar per segment, with its color and label', () => {
    const colors = new StateColors(['#111111']);
    const series = timelineSeries(
      [
        {
          name: 'Door',
          segments: [
            { start: 0, end: H, state: 'on' },
            { start: H, end: 2 * H, state: 'off' },
          ],
          stateMap: { on: { color: 'red', label: 'Open' } },
          format: (state) => `fmt ${state}`,
        },
        { name: 'Window', segments: [{ start: 0, end: 2 * H, state: 'off' }] },
      ],
      colors,
      (color) => `resolved ${color}`,
    );
    expect(series).toEqual([
      {
        name: 'Door',
        data: [
          { x: 'Door', y: [0, H], fillColor: 'resolved red', state: 'on', label: 'Open', textColor: expect.any(String) },
          {
            x: 'Door',
            y: [H, 2 * H],
            fillColor: 'resolved #111111',
            state: 'off',
            label: 'fmt off',
            textColor: expect.any(String),
          },
        ],
      },
      {
        name: 'Window',
        data: [
          {
            x: 'Window',
            y: [0, 2 * H],
            fillColor: 'resolved #111111',
            state: 'off',
            label: 'off',
            textColor: expect.any(String),
          },
        ],
      },
    ]);
  });

  it('keeps rows without any bar', () => {
    expect(timelineSeries([{ name: 'Door', segments: [] }], new StateColors(['#111111']))).toEqual([
      { name: 'Door', data: [] },
    ]);
  });
});

describe('timelineTooltip', () => {
  const time = (t: number) => `t${t / H}`;

  it('shows the row, the state, when it started and ended, and for how long', () => {
    const html = timelineTooltip(
      { x: 'Door', y: [H, 3 * H + 15 * 60e3], fillColor: '#ff0000', state: 'on', label: 'Open', textColor: '#fff' },
      time,
    );
    expect(html).toContain('Door');
    expect(html).toContain('<strong>Open</strong>');
    expect(html).toContain('t1');
    expect(html).toContain('t3.25');
    expect(html).toContain('2h 15m');
    expect(html).toContain('#ff0000');
  });

  it('rounds the duration to the second', () => {
    const html = timelineTooltip({ x: 'Door', y: [0, 61_400], fillColor: '#ff0000', state: 'on', label: 'On', textColor: '#fff' }, time);
    expect(html).toContain('1m 1s');
    expect(html).not.toContain('ms');
  });

  it('escapes HTML coming from names and states', () => {
    const html = timelineTooltip(
      { x: '<b>Door</b>', y: [0, H], fillColor: '#ff0000', state: '<i>', label: '<img src=x>', textColor: '#fff' },
      time,
    );
    expect(html).not.toContain('<b>Door');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;b&gt;Door&lt;/b&gt;');
    expect(html).toContain('&lt;img src=x&gt;');
  });
});

describe('timelineConfigError', () => {
  const config = (extra: Partial<ChartCardExternalConfig> = {}, serie: Record<string, unknown> = {}) =>
    ({
      type: 'custom:apexcharts-card',
      chart_type: 'timeline',
      series: [{ entity: 'binary_sensor.door', ...serie }],
      ...extra,
    }) as ChartCardExternalConfig;

  it('accepts a timeline with the options it supports', () => {
    expect(timelineConfigError(config())).toBeUndefined();
    expect(
      timelineConfigError(
        config(
          { graph_span: '2d', span: { end: 'day' }, header: { show: true } },
          {
            attribute: 'hvac_action',
            transform: 'return x;',
            state_map: { on: { color: 'red' } },
            extend_to: 'now',
            data_generator: 'return [];',
            offset: '-1d',
            group_by: { func: 'raw' },
          },
        ),
      ),
    ).toBeUndefined();
  });

  it('ignores other chart types', () => {
    expect(timelineConfigError(config({ chart_type: 'line' }, { statistics: {} }))).toBeUndefined();
  });

  it.each([
    [{ group_by: { func: 'avg' } }, 'series[0].group_by'],
    [{ statistics: {} }, 'series[0].statistics'],
    [{ color_threshold: [{ value: 0, color: 'red' }] }, 'series[0].color_threshold'],
    [{ type: 'column' }, 'series[0].type'],
    [{ invert: true }, 'series[0].invert'],
  ])('rejects the series option %j', (serie, name) => {
    const error = timelineConfigError(config({}, serie));
    expect(error).toContain(name);
    expect(error).toContain('chart_type: timeline');
  });

  it('rejects a series in the brush', () => {
    expect(timelineConfigError(config({}, { show: { in_brush: true } }))).toContain('brush');
  });

  it.each([
    [{ yaxis: [{ min: 0 }] }, 'yaxis'],
    [{ stacked: true }, 'stacked'],
  ])('rejects the card option %j', (extra, name) => {
    const error = timelineConfigError(config(extra as Partial<ChartCardExternalConfig>));
    expect(error).toContain(name);
    expect(error).toContain('chart_type: timeline');
  });
});

describe('timelineRowEnd', () => {
  const last = 2 * H;
  const now = 5 * H;
  const end = 10 * H;

  it('ends the last state now with extend_to: now', () => {
    expect(timelineRowEnd('now', last, now, end)).toBe(now);
  });

  it('never goes past the end of the chart', () => {
    expect(timelineRowEnd('now', last, 12 * H, end)).toBe(end);
  });

  it('ends the last state at the end of the chart with extend_to: end', () => {
    expect(timelineRowEnd('end', last, now, end)).toBe(end);
  });

  it('stops at the last change with extend_to: false', () => {
    expect(timelineRowEnd(false, last, now, end)).toBe(last);
  });

  // Like a line, which extend_to never shortens
  it('keeps the bars before a last state that starts after now, with extend_to: now', () => {
    const points: StatePoint[] = [
      [2 * H, 'cheap'],
      [6 * H, 'expensive'],
      [8 * H, 'cheap'],
    ];
    const rowEnd = timelineRowEnd('now', 8 * H, now, end);
    expect(rowEnd).toBe(8 * H);
    expect(toSegments(points, 0, rowEnd)).toEqual([
      { start: 2 * H, end: 6 * H, state: 'cheap' },
      { start: 6 * H, end: 8 * H, state: 'expensive' },
    ]);
  });

  it('never goes past the end of the chart for a last state after it', () => {
    expect(timelineRowEnd('now', 12 * H, now, end)).toBe(end);
    expect(timelineRowEnd(false, 12 * H, now, end)).toBe(end);
  });

  it('ends now by default', () => {
    expect(timelineRowEnd(undefined, last, now, end)).toBe(now);
  });
});

describe('timelineAxisRange', () => {
  // ApexCharts rounds the end of a horizontal bar chart's time axis when its range is not a
  // round number, which left an empty space after now
  it('starts the axis at the exact span when the span starts 1 ms after end - graph_span', () => {
    expect(timelineAxisRange(10 * H - 600000 + 1, 10 * H)).toEqual({ min: 10 * H - 600000, max: 10 * H });
  });

  it('keeps a range that is already whole', () => {
    expect(timelineAxisRange(0, 24 * H)).toEqual({ min: 0, max: 24 * H });
  });

  it('rounds any range up to whole seconds, from the end', () => {
    expect(timelineAxisRange(1500, 10000)).toEqual({ min: 1000, max: 10000 });
  });
});
