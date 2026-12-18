import { beforeAll, describe, expect, it, vi } from 'vitest';

// The size the real card asks Home Assistant for in a section, and whether it then fills its cell (#1383).
// Just enough browser for the card to load in Node (see card-hass.test.ts)
vi.mock('apexcharts', () => ({ default: class {} }));

let Card: any;
beforeAll(async () => {
  const g = globalThis as any;
  g.window ??= g;
  g.HTMLElement ??= class {};
  g.Element ??= g.HTMLElement;
  g.document ??= { createElement: () => ({}), createTreeWalker: () => ({}), createComment: () => ({}), querySelector: () => null };
  const defined: Record<string, any> = {};
  g.customElements ??= { define: (name: string, c: any) => (defined[name] = c), get: (name: string) => defined[name] };
  g.requestAnimationFrame ??= (run: () => void) => setTimeout(run);
  await import('../apexcharts-card');
  Card = g.customElements.get('apexcharts-card');
});

function inSection(config: Record<string, unknown>) {
  const c = new Card();
  c.setConfig({ type: 'custom:apexcharts-card', series: [{ entity: 'sensor.a' }], ...config });
  c.layout = 'grid';
  return c;
}

describe('a card in a section', () => {
  it('fills 6 rows', () => {
    const c = inSection({});
    expect(c.getGridOptions()).toMatchObject({ rows: 6 });
    expect(c._config.section_mode).toBe(true);
  });

  it('is as high as its content with apex_config chart.height in pixels', () => {
    const c = inSection({ apex_config: { chart: { height: 360 } } });
    expect(c.getGridOptions()).toMatchObject({ rows: 'auto' });
    expect(c._config.section_mode).toBe(false);
  });

  it("keeps the user's rows, and section_mode, over a chart height", () => {
    const rows = inSection({ apex_config: { chart: { height: 360 } }, grid_options: { rows: 8 } });
    expect(rows._config.section_mode).toBe(true);
    const forced = inSection({ apex_config: { chart: { height: 360 } }, section_mode: true });
    expect(forced.getGridOptions()).toMatchObject({ rows: 6 });
    expect(forced._config.section_mode).toBe(true);
  });

  it("counts the brush's own height in the rows it needs", () => {
    const brush = (height?: number) =>
      inSection({
        header: { show: true, title: 'Power', show_states: true },
        series: [{ entity: 'sensor.a', show: { in_brush: true } }],
        brush: height ? { apex_config: { chart: { height } } } : {},
      }).getGridOptions().min_rows;
    expect(brush(400)).toBeGreaterThan(brush());
  });
});
