import { describe, expect, it } from 'vitest';
import { ChartCardSeriesConfig } from '../types/types';
import { moment } from '../card/const';
import { bandPoints, chartPoints } from './chart-points';

const HOUR = 3600 * 1000;
const START = moment('2026-12-07T00:00:00').valueOf();
const at = (hours: number) => START + hours * HOUR;

type Options = Parameters<typeof chartPoints>[2];
const serie = (options: Record<string, unknown> = {}) =>
  ({ index: 0, type: 'line', group_by: { func: 'raw', duration: '1h' }, ...options }) as unknown as ChartCardSeriesConfig;
const points = (
  config: ChartCardSeriesConfig,
  data: Partial<Parameters<typeof chartPoints>[1]>,
  options: Partial<Options> = {},
) =>
  chartPoints(
    config,
    { history: [], range: [], candles: [], ...data },
    { start: at(0), end: at(4), now: at(3), lastBucket: at(3), drawnAt: (ts) => ts, ...options },
  );

describe('chartPoints', () => {
  const history: [number, number | null][] = [
    [at(0), 1],
    [at(1), 2],
  ];

  it('draws the history where the series is drawn, without the points that have no date', () => {
    expect(points(serie(), { history }, { drawnAt: (ts) => ts + HOUR })).toEqual([
      [at(1), 1],
      [at(2), 2],
    ]);
    expect(points(serie(), { history }, { drawnAt: (ts) => (ts === at(0) ? undefined : ts) })).toEqual([[at(1), 2]]);
    expect(points(serie(), {})).toEqual([]);
  });

  it('extends a line to the end of the chart or to now, never back', () => {
    expect(points(serie({ extend_to: 'end' }), { history }).slice(-1)).toEqual([[at(4), 2]]);
    expect(points(serie({ extend_to: 'now' }), { history }).slice(-1)).toEqual([[at(3), 2]]);
    expect(points(serie({ extend_to: false }), { history })).toEqual(history);
    expect(points(serie({ extend_to: 'now' }), { history }, { now: at(0.5) })).toEqual(history);
  });

  // Statistics on a past window end with their first point after the end (see GraphEntry._leadsIn): now is later still
  it('a line that already reaches the end of a past chart is not extended', () => {
    const ledOut: [number, number | null][] = [...history, [at(5), 7]];
    const past = { now: at(30) };
    expect(points(serie({ extend_to: 'end' }), { history: ledOut }, past)).toEqual(ledOut);
    expect(points(serie({ extend_to: 'now' }), { history: ledOut }, past)).toEqual(ledOut);
    expect(points(serie({ extend_to: 'now' }), { history: [...history, [at(4), 7]] }, past)).toEqual([...history, [at(4), 7]]);
    // One that stops before the end still goes on to now, through the end of the chart
    expect(points(serie({ extend_to: 'now' }), { history }, past).slice(-1)).toEqual([[at(30), 2]]);
  });

  it('gives a column to every bucket instead', () => {
    const column = serie({ type: 'column', extend_to: 'end', group_by: { func: 'avg', duration: '1h' } });
    expect(points(column, { history: [[at(1), 2]] })).toEqual([
      [at(0), null],
      [at(1), 2],
      [at(2), null],
      [at(3), null],
    ]);
  });

  it('draws the buckets at the middle or the end with group_by.align', () => {
    const middle = serie({ group_by: { func: 'avg', duration: '1h', align: 'middle' } });
    expect(points(middle, { history })[0]).toEqual([at(0.5), 1]);
    // Nothing is grouped
    expect(points(serie({ group_by: { func: 'raw', duration: '1h', align: 'end' } }), { history })).toEqual(history);
  });

  it('draws the band of a rangeArea and the candles of a candlestick, not their history', () => {
    const range: [number, [number, number]][] = [[at(0), [1, 3]]];
    const candles: [number, [number, number, number, number]][] = [[at(0), [1, 4, 0, 2]]];
    expect(points(serie({ type: 'rangeArea', extend_to: 'end' }), { history, range })).toEqual([
      [at(0), [1, 3]],
      [at(4), [1, 3]],
    ]);
    // The last candle isn't repeated
    expect(points(serie({ type: 'candlestick', extend_to: 'end' }), { history, candles })).toEqual(candles);
  });

  it('turns an inverted series upside down', () => {
    expect(points(serie({ invert: true }), { history })).toEqual([
      [at(0), -1],
      [at(1), -2],
    ]);
    // The low edge stays the first one
    expect(points(serie({ type: 'rangeArea', invert: true }), { range: [[at(0), [1, 3]]] })).toEqual([[at(0), [-1, -3]]]);
    expect(points(serie({ type: 'candlestick', invert: true }), { candles: [[at(0), [1, 4, 0, 2]]] })[0][1]).toEqual([-1, -0, -4, -2]);
  });

  it('draws nothing when no point has a date in the chart', () => {
    expect(points(serie({ extend_to: 'end' }), { history }, { drawnAt: () => undefined })).toEqual([]);
  });

  it("leaves the series' own data alone", () => {
    const own = history.map((point) => [...point] as [number, number | null]);
    points(serie({ extend_to: 'end', invert: true }), { history: own });
    expect(own).toEqual(history);
  });
});

describe('bandPoints', () => {
  const options = (more: Partial<Options> = {}): Options => ({
    start: at(0),
    end: at(4),
    now: at(3),
    lastBucket: at(3),
    drawnAt: (ts) => ts,
    ...more,
  });
  const graph = (data: Partial<Parameters<typeof bandPoints>[1]>) => ({ history: [], range: [], candles: [], edges: {}, ...data });
  const heater: [number, number | null][] = [
    [at(0), 0],
    [at(1), 1],
  ];
  const temperature = { points: [[at(0), 20], [at(2), 22], [at(4), 22]] as [number, number][] };
  const band = serie({ type: 'rangeArea', extend_to: 'end', range: { low: { entity: 'sensor.floor' }, high: 'temperature' } });

  it('follows the line of another series and an entity edge, while the series is on', () => {
    const followed = (id: string) => (id === 'temperature' ? temperature : undefined);
    const data = graph({ history: heater, edges: { low: [[at(0), 5]] } });
    expect(bandPoints(band, data, options(), true, followed)).toEqual([
      [at(0), [null, null], 0],
      [at(1), [5, 21], 1],
      [at(2), [5, 22], 1],
      [at(4), [5, 22], 1],
    ]);
    // Not a series of states: all along
    expect(bandPoints(band, data, options(), false, followed)[0]).toEqual([at(0), [5, 20]]);
  });

  it('moves its own value and entity edges where the series is drawn, not the lines it follows, already drawn', () => {
    const data = graph({ history: heater, edges: { low: [[at(0), 5]] } });
    const later = bandPoints(band, data, options({ drawnAt: (ts) => ts + HOUR }), true, () => temperature);
    expect(later.slice(0, 2)).toEqual([
      [at(0), [null, null], null],
      [at(1), [null, null], 0],
    ]);
    expect(later[2]).toEqual([at(2), [5, 22], 1]);
  });

  it('draws the bottom or top edge at the value the card gives for the y-axis', () => {
    const upTo = serie({ type: 'rangeArea', extend_to: 'end', range: { low: 'bottom', high: 'temperature' } });
    const edgeOf = (id: string) => (id === 'bottom' ? 17 : id === 'temperature' ? temperature : undefined);
    expect(bandPoints(upTo, graph({ history: heater }), options(), true, edgeOf)).toEqual([
      [at(0), [null, null], 0],
      [at(1), [17, 21], 1],
      [at(2), [17, 22], 1],
      [at(4), [17, 22], 1],
    ]);
  });

  it('is empty for an edge that follows no series', () => {
    expect(bandPoints(band, graph({ history: heater, edges: { low: [[at(0), 5]] } }), options(), true, () => undefined)).toEqual([
      [at(0), [null, null], 0],
      [at(1), [null, null], 1],
      [at(4), [null, null], 1],
    ]);
  });

  it("doesn't mask a band of its own: a band between two entities or attributes is drawn all along", () => {
    const own = serie({ type: 'rangeArea', extend_to: false });
    const range: [number, [number, number]][] = [
      [at(0), [1, 3]],
      [at(2), [1, 3]],
    ];
    expect(bandPoints(own, graph({ history: heater, range }), options(), true, () => undefined)).toEqual(range);
  });
});
