import { describe, expect, it } from 'vitest';
import { cellColor, cellGap, colorRanges, generatedGrid, heatmapRows, scaleColors, solidBackground } from './heatmap';
import { ChartCardSeriesConfig } from '../types/types';

describe('generatedGrid, the rows and columns a data_generator gives', () => {
  const value = (raw: unknown) => (raw === 'on' ? 1 : Number(raw));
  const grid = (points: unknown[], timed?: string) => generatedGrid(points, 'series[0]', timed, value);

  it('puts each value in its row and its column, in the order they come, the last of two', () => {
    expect(grid([['Kitchen', 'Door', 80], ['Kitchen', 'Motion', '64'], ['Hall', 'Door', 'on'], ['Kitchen', 'Door', 81], null])).toEqual({
      rows: [
        { name: 'Kitchen', slots: [['Door', 81], ['Motion', 64]] },
        { name: 'Hall', slots: [['Door', 1]] },
      ],
    });
    // A column by its number, and no value
    expect(grid([['Mon', 14, null]])).toEqual({ rows: [{ name: 'Mon', slots: [['14', null]] }] });
  });

  it('leaves the slots and the times of other points alone', () => {
    expect(grid([['Door', 80], ['Motion', '64']])).toBeUndefined();
    // The options of a point come after its value
    expect(grid([['Door', '80', { fillColor: 'red' }]])).toBeUndefined();
    expect(grid([[1700000000000, 5]])).toBeUndefined();
    expect(grid([])).toBeUndefined();
  });

  it('says what is wrong: other points among them, or an option that needs times', () => {
    expect(grid([['Kitchen', 'Door', 80], ['Hall', 3]])).toEqual({
      rows: [],
      error: 'series[0].data_generator: gives both [row, column, value] and other points',
    });
    expect(grid([['Kitchen', 'Door', 80]], 'cycle')).toEqual({ rows: [], error: 'series[0].cycle: needs times, and the data_generator gives rows and columns' });
  });
});

describe('heatmapRows', () => {
  const serie = (index: number) => ({ index, show: { in_chart: true } }) as unknown as ChartCardSeriesConfig;

  it('has a row for each series, or those a series is split into', () => {
    const rows = [
      { labels: ['Door', 'Motion'], values: [80, 64], indexes: [2, 3] },
      { labels: ['Mon', 'Tue'], values: [1, 2], indexes: [1, 1] },
    ];
    const grid = [{ name: 'Jan', slots: [['Mon', 1]] as [string, number][] }, { name: 'Feb', slots: [['Mon', 2], ['Tue', null]] as [string, number | null][] }];
    expect(heatmapRows([serie(0), serie(1)], rows, ['Kitchen', 'Energy'], [undefined, grid])).toEqual([
      { name: 'Kitchen', labels: ['Door', 'Motion'], values: [80, 64], indexes: [2, 3] },
      { name: 'Jan', labels: ['Mon'], values: [1], indexes: [1] },
      { name: 'Feb', labels: ['Mon', 'Tue'], values: [2, null], indexes: [1, 1] },
    ]);
  });
});

describe('cellGap', () => {
  it('leaves room for the colour of thin cells', () => {
    expect(cellGap({ gridWidth: 480, gridHeight: 140 }, 7, 24)).toBe(2);
    expect(cellGap({ gridWidth: 480, gridHeight: 140 }, 31, 24)).toBe(1);
    expect(cellGap({ gridWidth: 300, gridHeight: 140 }, 7, 96)).toBe(0);
    // Not drawn yet, or nothing in it
    expect(cellGap(undefined, 7, 24)).toBe(2);
    expect(cellGap({ gridWidth: 300, gridHeight: 140 }, 0, 0)).toBe(2);
  });
});

describe('the colours of a heatmap', () => {
  it('goes from a tint of the colour on the card to the colour itself', () => {
    const light = scaleColors(0, 100, '#ff0000', '#ffffff');
    expect(light.colorOf(100)).toBe('#ff0000');
    expect(light.colorOf(0)).toBe('#ffeaea');
    expect(light.colorOf(50)).toBe('#ff7575');
    // On a dark card, from the dark
    expect(scaleColors(0, 100, '#ff0000', '#000000').colorOf(0)).toBe('#140000');
    // One value: the colour
    expect(scaleColors(5, 5, '#ff0000', '#ffffff').colorOf(5)).toBe('#ff0000');
  });

  it('blends the thresholds, or breaks at two of the same value', () => {
    const thresholds = [{ value: 17, color: '#0000ff' }, { value: 21, color: '#00ff00' }, { value: 21, color: '#ff0000' }];
    const { colorOf } = scaleColors(15, 25, '#ffffff', '#ffffff', thresholds);
    expect([15, 17, 19, 21, 25].map(colorOf)).toEqual(['#0000ff', '#0000ff', '#007f7f', '#ff0000', '#ff0000']);
  });

  it('covers the values with ranges, cut at the thresholds, each in the colour of its middle', () => {
    // At 3 of 10, between two of the even steps
    const ranges = colorRanges(scaleColors(0, 10, '#ff0000', '#ffffff', [{ value: 3, color: '#0000ff' }, { value: 3, color: '#00ff00' }]));
    expect(ranges[0].from).toBe(0);
    expect(ranges[ranges.length - 1].to).toBe(10);
    ranges.slice(1).forEach((range, i) => expect(range.from).toBe(ranges[i].to));
    expect(ranges.filter(({ to }) => to <= 3).every(({ color }) => color === '#0000ff')).toBe(true);
    expect(ranges.filter(({ from }) => from >= 3).every(({ color }) => color === '#00ff00')).toBe(true);
    expect(cellColor(ranges, 3)).toBe('#00ff00');
    expect(cellColor(ranges, 2.99)).toBe('#0000ff');
    expect(cellColor(ranges, null)).toBeUndefined();
    // All the same value: one range that holds it
    const one = colorRanges(scaleColors(7, 7, '#ff0000', '#ffffff'));
    expect(one).toHaveLength(1);
    expect(cellColor(one, 7)).toBe('#ff0000');
  });

  it('gives the highest value the colour from its threshold on, and the full colour without', () => {
    const [grey, blue, red] = ['#888888', '#0000ff', '#ff0000'];
    const levels = [{ value: 0, color: grey }, { value: 1, color: grey }, { value: 1, color: blue }, { value: 2, color: blue }, { value: 2, color: red }];
    const ranges = colorRanges(scaleColors(0, 2, red, '#ffffff', levels));
    expect([0, 1, 2].map((value) => cellColor(ranges, value))).toEqual([grey, blue, red]);
    expect(cellColor(colorRanges(scaleColors(0, 100, red, '#ffffff')), 100)).toBe(red);
  });

  it('blends with the background of the card, or one like it when it is no plain colour', () => {
    expect(solidBackground('#123456', '#ffffff')).toBe('#123456');
    // Dark or light as its text says
    expect(solidBackground('rgba(20, 22, 30, 0.6)', '#e1e1e1')).toBe('#1c1c1c');
    expect(solidBackground('linear-gradient(red, blue)', '#e1e1e1')).toBe('#1c1c1c');
    expect(solidBackground('transparent', '#212121')).toBe('#ffffff');
  });
});
