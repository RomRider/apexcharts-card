import { describe, expect, it } from 'vitest';
import { withCardDefaults } from './card-defaults';

describe('withCardDefaults', () => {
  it('shows the modern layout and a header with the colored states', () => {
    expect(withCardDefaults({ series: [] })).toMatchObject({
      layout: 'modern',
      header: { show: true, show_states: true, colorize_states: true },
      graph_span: '24h',
      cache: true,
      show: { loading: true },
    });
  });

  it("keeps the card's own options", () => {
    const config = withCardDefaults({ layout: 'classic', header: { show: false, title: 'T' }, series: [] });
    expect(config.layout).toBe('classic');
    expect(config.header).toEqual({ show: false, title: 'T', show_states: true, colorize_states: true });
  });
});
