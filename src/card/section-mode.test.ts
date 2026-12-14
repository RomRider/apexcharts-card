import { describe, expect, it } from 'vitest';
import { chartBottomSpace, sectionGridOptions, sectionMode, wrapperStyle } from './section-mode';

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

