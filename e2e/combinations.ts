import { Container } from './harness';

// The options that change the card's layout, each value with the name it has in the tests' names

export const CONTAINERS: Record<string, Container> = {
  'section 6 rows': { kind: 'section', rows: 6, columns: 12, width: 492 },
  'section 4 rows': { kind: 'section', rows: 4, columns: 12, width: 492 },
  'section rows auto': { kind: 'section', rows: 'auto', columns: 12, width: 492 },
  'section half width': { kind: 'section', rows: 6, columns: 6, width: 242 },
  masonry: { kind: 'masonry', width: 492 },
};

export const TITLES: Record<string, Record<string, unknown>> = {
  'no title': {},
  title: { title: 'Living room' },
  'standard title': { title: 'Living room', standard_format: true },
};

export const HEADERS: Record<string, Record<string, unknown>> = {
  'no header': { show: false },
  'no states': { show_states: false },
};
for (const position of ['top', 'bottom', 'left', 'right'])
  for (const mode of ['stacked', 'compact', 'table']) HEADERS[`states ${position} ${mode}`] = { position, mode };

export const RANGES: Record<string, Record<string, unknown> | undefined> = {
  'no range': undefined,
  'range in header': { position: 'header' },
  'range top': { position: 'top' },
  'range bottom': { position: 'bottom' },
  // range_selector.layout: the arrows with the states, the rest under the chart (#1328)
  'range split': { layout: { header: { end: ['navigation'] }, bottom: { center: ['presets', 'compare'] } } },
  // On both sides of the states: above and under them in a column beside the chart
  'range header sides': { layout: { header: { start: ['navigation'], end: ['compare'] }, top: { end: ['presets'] } } },
  'range three zones': { layout: { top: { start: ['navigation'], center: ['presets'], end: ['compare'] } } },
};

export const BRUSHES = { 'no brush': false, brush: true };

export const LAYOUTS = { modern: 'modern', classic: 'classic', minimal: 'minimal' };

export const SIZES: Record<string, string | undefined> = { 'default size': undefined, small: 'small', large: 'large' };

// Their own layouts: a time axis (line, column), rows of states (timeline), no axis (donut, like pie and radialBar),
// slots (bar, radar, polarArea, funnel, treemap), rows of slots and a scale of colours (heatmap), titles on both axes (xy)
export const CHARTS = ['line', 'column', 'timeline', 'donut', 'bar', 'radar', 'polarArea', 'funnel', 'treemap', 'heatmap', 'xy'] as const;
export type Chart = (typeof CHARTS)[number];

export interface Case {
  container: string;
  title: string;
  header: string;
  range: string;
  brush: keyof typeof BRUSHES;
  layout: keyof typeof LAYOUTS;
  size: string;
  chart: Chart;
  series: 1 | 3;
}

export const DEFAULT_CASE: Case = {
  container: 'section 6 rows',
  title: 'title',
  header: 'states top stacked',
  range: 'no range',
  brush: 'no brush',
  layout: 'modern',
  size: 'default size',
  chart: 'line',
  series: 1,
};

/** The test's name: the options that differ from the default ones, and where the card is */
export function caseName(c: Case): string {
  const parts = [c.container, c.title, c.header, c.range];
  if (c.brush !== 'no brush') parts.push(c.brush);
  if (c.layout !== 'modern') parts.push(c.layout);
  if (c.size !== 'default size') parts.push(`${c.size} header`);
  if (c.chart !== 'line') parts.push(c.chart);
  if (c.series !== 1) parts.push(`${c.series} series`);
  return parts.join(' · ');
}

// Data drawn over the whole period shown, the same at every run (the clock is fixed)
const wave = (base: number, amplitude: number, phase: number) =>
  `const r = []; const s = start.getTime(), e = end.getTime();
   for (let i = 0; i <= 48; i++) r.push([s + ((e - s) * i) / 48, ${base} + ${amplitude} * Math.sin(i / 4 + ${phase})]);
   return r;`;

// The slots of the category charts: rooms
const ROOMS = ['Kitchen', 'Living room', 'Bedroom', 'Office'];

const SERIES = [
  { entity: 'sensor.temperature', data_generator: wave(20, 5, 0) },
  { entity: 'sensor.humidity', data_generator: wave(55, 10, 1) },
  { entity: 'sensor.temperature', name: 'A series with a very long name indeed', data_generator: wave(12, 6, 2) },
];

const NO_COMPARE: Chart[] = ['polarArea', 'funnel', 'treemap', 'heatmap'];

/** The card's configuration for a case */
export function caseConfig(c: Case): Record<string, unknown> {
  const header = { ...TITLES[c.title], ...HEADERS[c.header], ...(SIZES[c.size] ? { size: SIZES[c.size] } : {}) };
  const range = RANGES[c.range];
  const config: Record<string, unknown> = {
    graph_span: '24h',
    layout: c.layout,
    header,
    // Every piece: the arrows with their range, the presets and the compare control, which the charts without a previous
    // period to draw refuse
    ...(range
      ? { range_selector: { navigation: true, compare: !NO_COMPARE.includes(c.chart), ...range, presets: ['today', 'last_24h', 'last_7d'] } }
      : {}),
  };
  const series: Record<string, unknown>[] = SERIES.slice(0, c.series).map((s) => ({ ...s }));
  // Several series: as in real dashboards, with their stats in the header (wider states, a table with more columns)
  if (c.series > 1) series.forEach((s) => (s.show = { header_stats: ['min', 'avg', 'max'] }));
  switch (c.chart) {
    case 'column':
      series.forEach((s) => (s.type = 'column'));
      break;
    case 'timeline':
      config.chart_type = 'timeline';
      // No data_generator with a timeline: from the fake history of the harness
      series.splice(0, series.length, { entity: 'binary_sensor.door' });
      break;
    case 'donut':
      config.chart_type = c.chart;
      if (series.length < 2) series.push({ ...SERIES[1] });
      break;
    case 'bar':
    case 'radar':
    case 'polarArea':
    case 'funnel':
    case 'treemap':
      config.chart_type = c.chart;
      // A value per room, the first one in the header: one state, as the line chart's (on a polar area and a funnel, all)
      series.splice(0, series.length, {
        name: 'Humidity',
        entities: ROOMS.map((name, i) => ({
          entity: 'sensor.humidity',
          name,
          transform: `return x * ${1 - i * 0.2};`,
          ...(i === 0 ? { show: { in_header: true } } : {}),
        })),
      });
      break;
    case 'heatmap':
      config.chart_type = c.chart;
      config.graph_span = '7d';
      // Its cells are out of the header: one state beside them, as the line chart's
      series.splice(0, series.length, { ...SERIES[0], cycle: 'day', rows: 'weekday' }, { entity: 'sensor.humidity', show: { in_chart: false } });
      break;
    case 'xy':
      config.chart_type = c.chart;
      series.splice(0, series.length, { ...SERIES[0], x: 'sensor.humidity', trend: true });
      break;
  }
  if (c.brush === 'brush') {
    series[0].show = { ...(series[0].show as object), in_brush: true };
    config.brush = { selection_span: '6h' };
  }
  config.series = series;
  return config;
}

/** Every combination of the values given for each option, the others at their default */
export function combine(values: { [K in keyof Case]?: readonly Case[K][] }): Case[] {
  let cases: Case[] = [{ ...DEFAULT_CASE }];
  for (const [key, list] of Object.entries(values) as [keyof Case, readonly unknown[]][])
    cases = cases.flatMap((c) => list.map((v) => ({ ...c, [key]: v })));
  return cases;
}

const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T & string)[];
export const ALL = {
  container: keys(CONTAINERS),
  title: keys(TITLES),
  header: keys(HEADERS),
  range: keys(RANGES),
  brush: keys(BRUSHES),
  layout: keys(LAYOUTS),
  size: keys(SIZES),
  chart: [...CHARTS],
  series: [1, 3] as (1 | 3)[],
};

// Brush and range selector: a chart with a time axis only
export const meaningful = (c: Case) => !(c.brush === 'brush' && c.chart !== 'line' && c.chart !== 'column');
