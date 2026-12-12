import { describe, expect, it } from 'vitest';
import { createCheckers } from 'ts-interface-checker';
import exportedTypeSuite from './types-config-ti';

// Home Assistant checks and performs the actions: the card only checks there is one
describe('action config check', () => {
  const check = (tap_action: unknown) => () =>
    createCheckers(exportedTypeSuite).ChartCardExternalConfig.strictCheck({
      type: 'custom:apexcharts-card',
      series: [{ entity: 'sensor.a', header_actions: { tap_action } }],
      header: { title_actions: { tap_action } },
    });

  it("accepts the format of Home Assistant's action editor", () => {
    expect(
      check({ action: 'perform-action', perform_action: 'a.b', target: { entity_id: 'a.c' }, data: { x: 1 } }),
    ).not.toThrow();
  });

  it('accepts the old call-service format', () => {
    expect(check({ action: 'call-service', service: 'a.b', service_data: { entity_id: 'a.c' } })).not.toThrow();
  });

  it("accepts any of Home Assistant's actions and options", () => {
    expect(check({ action: 'assist', pipeline_id: 'last_used', start_listening: true })).not.toThrow();
    expect(check({ action: 'navigate', navigation_path: '/a', navigation_replace: true })).not.toThrow();
    expect(check({ action: 'toggle', confirmation: true })).not.toThrow();
    expect(
      check({ action: 'url', url_path: 'https://a', confirmation: { title: 'T', confirm_text: 'Go' } }),
    ).not.toThrow();
  });

  it('needs an action', () => {
    expect(check({ perform_action: 'a.b' })).toThrow();
  });
});
