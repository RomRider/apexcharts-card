import { describe, expect, it } from 'vitest';
import { parseRangeLayout, placedLayout, RangeLayout } from './range-layout';

const ALL = { presets: true, navigation: true, compare: true };

describe('parseRangeLayout', () => {
  it('keeps a layout as written, list order included', () => {
    const layout = { header: { end: ['navigation'] }, bottom: { center: ['compare', 'presets'] } };
    expect(parseRangeLayout({ presets: ['today'], layout } as never)).toEqual(layout);
  });

  it('ignores the old keys next to a layout', () => {
    expect(parseRangeLayout({ presets: ['today'], position: 'bottom', align: 'start', layout: { top: { start: ['presets'] } } })).toEqual({
      top: { start: ['presets'] },
    });
  });

  it('refuses a piece placed twice', () => {
    expect(() => parseRangeLayout({ presets: ['today'], layout: { top: { start: ['presets'] }, bottom: { end: ['presets'] } } })).toThrow(
      "range_selector.layout: 'presets' is placed twice",
    );
  });

  describe('from the old position, align and navigation.position', () => {
    const old = (position?: 'top' | 'header' | 'bottom', align?: 'start' | 'center' | 'end', nav?: 'start' | 'end') =>
      parseRangeLayout({ presets: ['today'], position, align, navigation: nav ? { position: nav } : true });

    it('looks as before by default: arrows on the left, presets and compare on the right, above the chart', () => {
      expect(old()).toEqual({ top: { start: ['navigation'], end: ['presets', 'compare'] } });
    });

    it('turns header into title, the place beside the title', () => {
      expect(old('header')).toEqual({ title: { start: ['navigation'], end: ['presets', 'compare'] } });
      expect(old('bottom')).toEqual({ bottom: { start: ['navigation'], end: ['presets', 'compare'] } });
    });

    it('keeps each align with the arrows before or after the presets', () => {
      expect(old('top', 'end', 'end')).toEqual({ top: { end: ['presets', 'compare', 'navigation'] } });
      expect(old('top', 'start', 'start')).toEqual({ top: { start: ['navigation', 'presets', 'compare'] } });
      expect(old('top', 'start', 'end')).toEqual({ top: { start: ['presets', 'compare'], end: ['navigation'] } });
      expect(old('top', 'center', 'start')).toEqual({ top: { center: ['navigation', 'presets', 'compare'] } });
      expect(old('top', 'center', 'end')).toEqual({ top: { center: ['presets', 'compare', 'navigation'] } });
    });
  });
});

describe('placedLayout', () => {
  const issue: RangeLayout = { header: { end: ['navigation'] }, bottom: { center: ['presets', 'compare'] } };

  it('keeps the places that can be shown', () => {
    expect(placedLayout(issue, ALL, { header: true, states: true })).toEqual(issue);
  });

  it('drops the pieces the card does not show, and the places left empty', () => {
    expect(placedLayout(issue, { presets: true, navigation: false, compare: false }, { header: true, states: true })).toEqual({
      bottom: { center: ['presets'] },
    });
  });

  it('moves header beside the title without states, after what is there already', () => {
    const layout: RangeLayout = { title: { end: ['presets'] }, header: { end: ['navigation'], start: ['compare'] } };
    expect(placedLayout(layout, ALL, { header: true, states: false })).toEqual({
      title: { end: ['presets', 'navigation'], start: ['compare'] },
    });
  });

  it('moves title and header above the chart without a header', () => {
    const layout: RangeLayout = { title: { end: ['presets'] }, header: { end: ['navigation'] }, top: { start: ['compare'] } };
    expect(placedLayout(layout, ALL, { header: false, states: false })).toEqual({
      top: { start: ['compare'], end: ['presets', 'navigation'] },
    });
  });

  it('shows nothing when no piece is left', () => {
    expect(placedLayout(issue, { presets: false, navigation: false, compare: false }, { header: true, states: true })).toEqual({});
  });
});
