import { describe, expect, it } from 'vitest';
import { brushHeight, chartHeight } from './reserved-height';

const config = (extra: object = {}) => ({ series_in_graph: [{}], ...extra }) as unknown as Parameters<typeof chartHeight>[0];

describe('chartHeight, the room kept for the chart until it is drawn', () => {
  it("is ApexCharts' share of the width, with the space under the chart", () => {
    expect(chartHeight(config())).toBe('calc(62.11% + 15px)');
    expect(chartHeight(config({ chart_type: 'scatter', layout: 'classic' }))).toBe('calc(62.11% + 15px)');
    expect(chartHeight(config({ layout: 'minimal' }))).toBe('calc(62.11% + 0px)');
    expect(chartHeight(config({ apex_config: { chart: { height: 'auto' } } }))).toBe('calc(62.11% + 15px)');
  });

  it('is higher for a round chart, without that space', () => {
    for (const chart_type of ['pie', 'donut', 'radialBar', 'polarArea']) expect(chartHeight(config({ chart_type }))).toBe('83.33%');
  });

  it('is the rows and the axis of a timeline', () => {
    expect(chartHeight(config({ chart_type: 'timeline' }))).toBe('101px');
    expect(chartHeight(config({ chart_type: 'timeline', series_in_graph: [{}, {}, {}] }))).toBe('173px');
  });

  it("is apex_config's when it is a number of pixels", () => {
    expect(chartHeight(config({ apex_config: { chart: { height: 250 } } }))).toBe('265px');
    expect(chartHeight(config({ apex_config: { chart: { height: '300px' } } }))).toBe('315px');
    expect(chartHeight(config({ chart_type: 'pie', apex_config: { chart: { height: 250 } } }))).toBe('250px');
    expect(chartHeight(config({ chart_type: 'timeline', apex_config: { chart: { height: 250 } } }))).toBe('265px');
  });

  it('is nothing when it is not known, nor in a section, where the chart fills its cell', () => {
    expect(chartHeight(config({ section_mode: true }))).toBe('0px');
    expect(chartHeight(config({ apex_config: { chart: { height: '50%' } } }))).toBe('0px');
    expect(chartHeight(config({ apex_config: { chart: { height: '[[[ return 4 ]]]' } } }))).toBe('0px');
    expect(chartHeight(config({ apex_config: { chart: { width: '80%' } } }))).toBe('0px');
  });

  it('has no space under a sparkline', () => {
    expect(chartHeight(config({ apex_config: { chart: { sparkline: { enabled: true } } } }))).toBe('calc(62.11% + 0px)');
  });
});

describe('brushHeight', () => {
  it("is the brush's 120px, or its own apex_config's, with the space under it", () => {
    expect(brushHeight(config())).toBe('135px');
    expect(brushHeight(config({ brush: { apex_config: { chart: { height: 80 } } } }))).toBe('95px');
    expect(brushHeight(config({ layout: 'minimal' }))).toBe('135px');
    expect(brushHeight(config({ section_mode: true }))).toBe('135px');
  });
});
