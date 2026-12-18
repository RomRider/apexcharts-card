import { describe, expect, it } from 'vitest';
import { RangeLayout, RangePlace } from '../interaction/range-layout';
import {
  brushChartPixels,
  cardRows,
  chartBottomSpace,
  chartPixels,
  contentMinRows,
  sectionGridOptions,
  sectionMode,
  wrapperStyle,
} from './section-mode';

describe('sectionMode', () => {
  it('is on in a sections view, where Home Assistant gives the card the grid layout', () => {
    expect(sectionMode(undefined, 'grid')).toBe(true);
  });

  it('is off elsewhere: masonry, panel, inside a stack', () => {
    expect(sectionMode(undefined, undefined)).toBe(false);
    expect(sectionMode(undefined, 'panel')).toBe(false);
  });

  // rows: auto asks for a card as high as its content, which is what section_mode: false gives (#1313)
  it('is off when the card is as high as its content: grid_options.rows auto', () => {
    expect(sectionMode(undefined, 'grid', { rows: 'auto' })).toBe(false);
    expect(sectionMode(undefined, 'grid', { rows: 4, columns: 'full' })).toBe(true);
    expect(sectionMode(undefined, 'grid', { columns: 'full' })).toBe(true);
    expect(sectionMode(true, 'grid', { rows: 'auto' })).toBe(true);
  });

  it('follows section_mode when it is set', () => {
    expect(sectionMode(false, 'grid')).toBe(false);
    expect(sectionMode(true, undefined)).toBe(true);
  });
});

describe('chartPixels, apex_config chart.height in pixels', () => {
  it("is undefined for ApexCharts' default", () => {
    expect(chartPixels(undefined)).toBeUndefined();
    expect(chartPixels({})).toBeUndefined();
    expect(chartPixels({ chart: {} })).toBeUndefined();
    expect(chartPixels({ chart: { height: 'auto' } })).toBeUndefined();
  });

  it('reads a number, or a string in px', () => {
    expect(chartPixels({ chart: { height: 360 } })).toBe(360);
    expect(chartPixels({ chart: { height: '360' } })).toBe(360);
    expect(chartPixels({ chart: { height: '250px' } })).toBe(250);
    expect(chartPixels({ chart: { height: 0 } })).toBe(0);
  });

  it('is NaN when it is not known from here: a percentage, code', () => {
    expect(chartPixels({ chart: { height: '100%' } })).toBeNaN();
    expect(chartPixels({ chart: { height: '[[[ return 300 ]]]' } })).toBeNaN();
    expect(chartPixels({ chart: { height: 'EVAL:() => 300' } })).toBeNaN();
    expect(chartPixels({ chart: { height: '20em' } })).toBeNaN();
  });
});

// #1383: a chart of a fixed height doesn't fill a cell: the card is as high as its content, as with rows: auto
describe('cardRows, the grid_options.rows the card follows', () => {
  const fixed = { apex_config: { chart: { height: 360 } } };

  it("is the user's grid_options.rows", () => {
    expect(cardRows({ grid_options: { rows: 4 } })).toBe(4);
    expect(cardRows({ grid_options: { rows: 'auto' } })).toBe('auto');
    expect(cardRows({})).toBeUndefined();
    expect(cardRows({ grid_options: { columns: 'full' } })).toBeUndefined();
  });

  it('is auto when apex_config sets the chart height in pixels', () => {
    expect(cardRows(fixed)).toBe('auto');
    expect(cardRows({ ...fixed, grid_options: { columns: 'full' } })).toBe('auto');
    expect(cardRows({ apex_config: { chart: { height: '250px' } } })).toBe('auto');
  });

  it("keeps the user's rows over a chart height", () => {
    expect(cardRows({ ...fixed, grid_options: { rows: 8 } })).toBe(8);
  });

  it('follows section_mode when it is set', () => {
    expect(cardRows({ ...fixed, section_mode: true })).toBeUndefined();
    expect(cardRows({ ...fixed, section_mode: false })).toBeUndefined();
  });

  it('fills the cell when the height is not known in pixels: a percentage, code, the default', () => {
    expect(cardRows({ apex_config: { chart: { height: '100%' } } })).toBeUndefined();
    expect(cardRows({ apex_config: { chart: { height: '[[[ return 300 ]]]' } } })).toBeUndefined();
    expect(cardRows({ apex_config: { chart: { height: 'auto' } } })).toBeUndefined();
    expect(cardRows({ apex_config: { chart: { width: 300 } } })).toBeUndefined();
  });

  it('ignores the height for a range bar, which has no chart', () => {
    expect(cardRows(fixed, true)).toBeUndefined();
  });

  it('turns section mode off in a section', () => {
    expect(sectionMode(undefined, 'grid', { rows: cardRows(fixed) })).toBe(false);
    expect(sectionMode(undefined, 'grid', { rows: cardRows({}) })).toBe(true);
  });
});

describe('sectionGridOptions, the size the card asks for in a section', () => {
  // Home Assistant asks before it gives the card its layout: only a grid asks
  it('is the full width and 6 rows, unless section_mode is false', () => {
    const size = { rows: 6, columns: 12, min_rows: 2, min_columns: 6 };
    expect(sectionGridOptions(undefined)).toEqual(size);
    expect(sectionGridOptions(true)).toEqual(size);
    expect(sectionGridOptions(false)).toEqual({});
  });

  it('is one row for a range bar, which has no chart', () => {
    expect(sectionGridOptions(undefined, true)).toEqual({ rows: 1, columns: 12, min_rows: 1, min_columns: 3 });
    expect(sectionGridOptions(false, true)).toEqual({});
  });

  // A title, the card's own or Home Assistant's (header.standard_format), is too high to share a row with the bar
  it('is two rows for a range bar with a title', () => {
    const twoRows = { rows: 2, columns: 12, min_rows: 2, min_columns: 3 };
    expect(sectionGridOptions(undefined, true, { title: 'Period', standard_format: true })).toEqual(twoRows);
    expect(sectionGridOptions(undefined, true, { title: 'Period' })).toEqual(twoRows);
    expect(sectionGridOptions(undefined, true, { title: 'Period', standard_format: false })).toEqual(twoRows);
    expect(sectionGridOptions(undefined, true, { icon: 'mdi:calendar' })).toEqual(twoRows);
    expect(sectionGridOptions(false, true, { title: 'Period' })).toEqual({});
  });

  it('is one row for a range bar that shows no title', () => {
    const oneRow = { rows: 1, columns: 12, min_rows: 1, min_columns: 3 };
    expect(sectionGridOptions(undefined, true, {})).toEqual(oneRow);
    expect(sectionGridOptions(undefined, true, { standard_format: true })).toEqual(oneRow);
    // HA's title has no icon
    expect(sectionGridOptions(undefined, true, { icon: 'mdi:calendar', standard_format: true })).toEqual(oneRow);
    expect(sectionGridOptions(undefined, true, { title: 'Period', show: false })).toEqual(oneRow);
  });

  // A title, states, a range selector, the chart and the brush: under 6 rows, no room is left for the chart
  it('is at least 6 rows with a brush', () => {
    expect(sectionGridOptions(undefined, false, {}, true)).toEqual({ rows: 6, columns: 12, min_rows: 6, min_columns: 6 });
    expect(sectionGridOptions(false, false, {}, true)).toEqual({});
  });

  it('is at least the rows its content needs', () => {
    expect(sectionGridOptions(undefined, false, {}, false, 5)).toEqual({ rows: 6, columns: 12, min_rows: 5, min_columns: 6 });
    expect(sectionGridOptions(undefined, false, {}, true, 7)).toMatchObject({ min_rows: 7 });
    expect(sectionGridOptions(undefined, false, {}, true, 3)).toMatchObject({ min_rows: 6 });
  });

  // #1383: Home Assistant raises the rows to min_rows, so the card's own minimum would override the user's rows
  it('never asks for more rows than grid_options.rows gives it', () => {
    expect(sectionGridOptions(undefined, false, {}, false, 4, 3)).toMatchObject({ min_rows: 3 });
    expect(sectionGridOptions(undefined, false, {}, false, 4, 1)).toMatchObject({ min_rows: 1 });
    expect(sectionGridOptions(undefined, false, {}, true, 3, 4)).toMatchObject({ min_rows: 4 });
    expect(sectionGridOptions(undefined, false, {}, false, 4, 8)).toMatchObject({ min_rows: 4 });
    expect(sectionGridOptions(undefined, true, { title: 'Period' }, false, 2, 1)).toMatchObject({ min_rows: 1 });
    // auto, or no rows: the card's minimum
    expect(sectionGridOptions(undefined, false, {}, false, 4, 'auto')).toMatchObject({ min_rows: 4 });
    expect(sectionGridOptions(undefined, false, {}, false, 4, undefined)).toMatchObject({ min_rows: 4 });
  });

  // #1383: a chart of a fixed height, as high as its content
  it('asks for auto rows when the card follows rows: auto', () => {
    expect(sectionGridOptions(undefined, false, {}, false, 4, 'auto')).toEqual({ rows: 'auto', columns: 12, min_rows: 4, min_columns: 6 });
    // A range bar keeps its row: it has no chart
    expect(sectionGridOptions(undefined, true, {}, false, 2, 'auto')).toMatchObject({ rows: 1 });
  });

  it('keeps 6 rows for a chart under Home Assistant\'s own title', () => {
    expect(sectionGridOptions(undefined, false, { title: 'Power', standard_format: true })).toEqual({ rows: 6, columns: 12, min_rows: 2, min_columns: 6 });
  });
});

// ApexCharts leaves chart.parentHeightOffset below a chart of a fixed height, not below one of 100% (a section):
// the card leaves it there, so that the space under the chart is the same in and out of a section
describe('chartBottomSpace, the space under the chart in a section', () => {
  it("is ApexCharts' default of 15px", () => {
    expect(chartBottomSpace({})).toBe(15);
    expect(chartBottomSpace({ layout: 'modern' })).toBe(15);
    expect(chartBottomSpace({ layout: 'classic' })).toBe(15);
  });

  it('is none in the minimal layout, which sets it to 0', () => {
    expect(chartBottomSpace({ layout: 'minimal' })).toBe(0);
  });

  it("follows apex_config's chart.parentHeightOffset", () => {
    expect(chartBottomSpace({ apex_config: { chart: { parentHeightOffset: 30 } } })).toBe(30);
    expect(chartBottomSpace({ layout: 'minimal', apex_config: { chart: { parentHeightOffset: 8 } } })).toBe(8);
    expect(chartBottomSpace({ apex_config: { chart: { parentHeightOffset: 0 } } })).toBe(0);
  });

  it('ignores a value that is not a number', () => {
    expect(chartBottomSpace({ apex_config: { chart: { parentHeightOffset: '[[[ return 4 ]]]' } } })).toBe(15);
  });
});

describe('wrapperStyle', () => {
  it('moves what is right under the chart up into its space, at most 8px', () => {
    expect(wrapperStyle(15)).toBe('--ac-chart-bottom: 15px; --ac-under-chart-pull: -8px; --ac-under-chart-room: 1');
    expect(wrapperStyle(4)).toBe('--ac-chart-bottom: 4px; --ac-under-chart-pull: -4px; --ac-under-chart-room: 0.27');
  });

  it('gives the share of the usual space there is under the chart, at most all of it', () => {
    expect(wrapperStyle(30)).toContain('--ac-under-chart-room: 1');
    expect(wrapperStyle(7.5)).toContain('--ac-under-chart-room: 0.5');
  });

  it('moves nothing when there is no space under the chart: the minimal layout', () => {
    expect(wrapperStyle(0)).toBe('--ac-chart-bottom: 0px; --ac-under-chart-pull: 0px; --ac-under-chart-room: 0');
  });
});

// What is shown around the chart, and the rows it takes with room left for the chart (heights with Home Assistant's
// font, from the layout tests)
// The presets alone in each place given
const at = (...places: RangePlace[]): RangeLayout => Object.fromEntries(places.map((place) => [place, { end: ['presets'] }]));

describe("brushChartPixels, the brush chart's height", () => {
  it("is its own apex_config's chart.height in pixels, else 120px", () => {
    expect(brushChartPixels(undefined)).toBe(120);
    expect(brushChartPixels({ apex_config: { chart: { height: 240 } } })).toBe(240);
    expect(brushChartPixels({ apex_config: { chart: { height: '80px' } } })).toBe(80);
    // Not known from here
    expect(brushChartPixels({ apex_config: { chart: { height: '50%' } } })).toBe(120);
    expect(brushChartPixels({ apex_config: { chart: { height: '[[[ return 300 ]]]' } } })).toBe(120);
  });
});

describe('contentMinRows', () => {
  const header = { show: true, show_states: true };

  it('is 2 rows for a chart alone', () => {
    expect(contentMinRows({ show: false }, 1)).toBe(2);
  });

  it('is 3 rows with a title or a line of states', () => {
    expect(contentMinRows({ show: true, show_states: false, title: 'Power' }, 1)).toBe(3);
    expect(contentMinRows({ ...header, mode: 'compact' }, 1)).toBe(3);
  });

  it('is 4 rows with Home Assistant\'s title and stacked states', () => {
    expect(contentMinRows({ ...header, title: 'Power', standard_format: true }, 1)).toBe(4);
  });

  it('is 5 rows with Home Assistant\'s title, stacked states and a range selector, wherever it is', () => {
    const std = { ...header, title: 'Power', standard_format: true };
    expect(contentMinRows(std, 1, at('title'))).toBe(5);
    expect(contentMinRows(std, 1, at('top'))).toBe(5);
    expect(contentMinRows({ ...std, position: 'bottom' }, 1, at('bottom'))).toBe(5);
  });

  it('counts a range selector in the header on the line of the card\'s title', () => {
    expect(contentMinRows({ ...header, title: 'Power' }, 1, at('title'))).toBe(contentMinRows({ ...header, title: 'Power' }, 1));
  });

  it('puts a range selector of the header above the chart when there is no header', () => {
    expect(contentMinRows({ show: false }, 1, at('title'))).toBe(contentMinRows({ show: false }, 1, at('top')));
  });

  it('counts a line for each of the top and bottom places', () => {
    const titled = { ...header, title: 'Power' };
    expect(contentMinRows(titled, 1, at('top', 'bottom'))).toBe(contentMinRows(titled, 1, at('top')) + 1);
  });

  it('counts nothing for the header place: it shares the line of the states', () => {
    expect(contentMinRows({ ...header, title: 'Power' }, 1, at('header'))).toBe(contentMinRows({ ...header, title: 'Power' }, 1));
  });

  it('on a narrow card, counts two lines for the arrows and another piece in a row: they wrap', () => {
    const titled = { ...header, title: 'Power' };
    const both: RangeLayout = { bottom: { start: ['navigation'], end: ['presets'] } };
    const alone: RangeLayout = { bottom: { center: ['navigation'] } };
    expect(contentMinRows(titled, 1, both, { narrow: true })).toBe(contentMinRows(titled, 1, alone, { narrow: true }) + 1);
    expect(contentMinRows(titled, 1, both)).toBe(contentMinRows(titled, 1, alone));
  });

  it('on a narrow card, counts a line for the arrows beside the states: they wrap above them', () => {
    // Without a title: a line more is a row more
    const titled = header;
    const arrows: RangeLayout = { header: { end: ['navigation'] } };
    // As much as a line above the chart
    expect(contentMinRows(titled, 1, arrows, { narrow: true })).toBe(contentMinRows(titled, 1, at('top'), { narrow: true }));
    expect(contentMinRows(titled, 1, arrows, { narrow: true })).toBeGreaterThan(contentMinRows(titled, 1, {}, { narrow: true }));
    expect(contentMinRows(titled, 1, { header: { end: ['compare'] } }, { narrow: true })).toBe(contentMinRows(titled, 1, {}, { narrow: true }));
  });

  it('counts a line more of states for the arrows beside several stacked states: they wrap', () => {
    const arrows: RangeLayout = { header: { end: ['navigation'] } };
    const stats = { stats: true };
    expect(contentMinRows(header, 3, arrows, stats)).toBeGreaterThan(contentMinRows(header, 3, {}, stats));
    // One state, or a table, keep their line beside the arrows
    expect(contentMinRows(header, 1, arrows, stats)).toBe(contentMinRows(header, 1, {}, stats));
    expect(contentMinRows({ ...header, mode: 'table' }, 3, arrows, stats)).toBe(contentMinRows({ ...header, mode: 'table' }, 3, {}, stats));
  });

  it('counts states on a side with range pieces in their column on top: they go there when too high', () => {
    const side = { ...header, position: 'left' as const };
    const arrows: RangeLayout = { header: { end: ['navigation'] } };
    expect(contentMinRows(side, 3, arrows)).toBe(contentMinRows({ ...header, position: 'top' }, 3, arrows));
  });

  it('on a narrow card, counts a line per stacked state beside range pieces', () => {
    const pieces: RangeLayout = { header: { end: ['compare'] } };
    expect(contentMinRows(header, 3, pieces, { narrow: true })).toBeGreaterThan(contentMinRows(header, 3, {}, { narrow: true }));
  });

  it('counts the brush under the chart', () => {
    const titled = { ...header, title: 'Power' };
    // 120px: about 2 rows
    expect(contentMinRows(titled, 1, at('top'), { brush: 120 })).toBe(contentMinRows(titled, 1, at('top')) + 2);
    // A higher brush, from its own apex_config (#1383)
    expect(contentMinRows(titled, 1, at('top'), { brush: 248 })).toBe(contentMinRows(titled, 1, at('top')) + 4);
  });

  it('counts a line per series in a table', () => {
    expect(contentMinRows({ ...header, mode: 'table', title: 'Power' }, 1, at('bottom'))).toBe(4);
    expect(contentMinRows({ ...header, mode: 'table', title: 'Power' }, 6, at('bottom'))).toBe(6);
  });

  it('counts nothing for states on a side: they scroll next to the chart', () => {
    expect(contentMinRows({ ...header, position: 'right', mode: 'table' }, 6)).toBe(2);
  });

  it('counts the line of stats under each state', () => {
    const stacked = { ...header, title: 'Power' };
    expect(contentMinRows(stacked, 3, at('bottom'), { stats: true })).toBeGreaterThan(contentMinRows(stacked, 3, at('bottom')));
    expect(contentMinRows({ ...header, title: 'Power', mode: 'table' }, 3, at('bottom'), { stats: true })).toBe(5);
    expect(contentMinRows({ ...header, title: 'Power', standard_format: true, mode: 'table' }, 3, at('bottom'), { stats: true })).toBe(6);
  });

  it('on a narrow card (6 columns or less), counts states on a side on top, and stacked states on 2 per line', () => {
    const side = { ...header, title: 'Power', position: 'left' as const };
    expect(contentMinRows(side, 3, at('bottom'), { narrow: true })).toBe(contentMinRows({ ...side, position: 'top' }, 3, at('bottom'), { narrow: true }));
    expect(contentMinRows(header, 3, undefined, { narrow: true })).toBeGreaterThan(contentMinRows(header, 3));
  });

  it('grows with header.size', () => {
    const big = { ...header, mode: 'table' as const, title: 'Power' };
    expect(contentMinRows({ ...big, size: 'large' }, 4)).toBeGreaterThan(contentMinRows({ ...big, size: 'small' }, 4));
  });
});
