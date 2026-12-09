import { describe, expect, it } from 'vitest';
import { actionConfig } from './actions';
import { ActionsConfig } from './types-config';

const confirmed: ActionsConfig = {
  tap_action: { action: 'toggle', confirmation: { text: 'Sure?', exemptions: [{ user: 'abc' }] } },
};

describe('actionConfig', () => {
  it('uses the entity given when the action sets none', () => {
    expect(actionConfig({ tap_action: { action: 'more-info' } }, 'tap', 'sensor.a', 'abc').entity).toBe('sensor.a');
  });

  it("uses the action's own entity first", () => {
    const actions: ActionsConfig = { tap_action: { action: 'more-info', entity: 'sensor.b' } };
    expect(actionConfig(actions, 'tap', 'sensor.a', 'abc').entity).toBe('sensor.b');
  });

  it('works without any action configured', () => {
    expect(actionConfig(undefined, 'hold', 'sensor.a', 'abc')).toEqual({ entity: 'sensor.a' });
  });

  it('keeps the exemptions when the user is known', () => {
    expect(actionConfig(confirmed, 'tap', undefined, 'abc').tap_action?.confirmation).toEqual({
      text: 'Sure?',
      exemptions: [{ user: 'abc' }],
    });
  });

  it('asks for confirmation when the user is not known yet', () => {
    expect(actionConfig(confirmed, 'tap', undefined, undefined).tap_action?.confirmation).toEqual({ text: 'Sure?' });
  });

  it("doesn't change the config it was given", () => {
    actionConfig(confirmed, 'tap', 'sensor.a', undefined);
    expect(confirmed).toEqual({
      tap_action: { action: 'toggle', confirmation: { text: 'Sure?', exemptions: [{ user: 'abc' }] } },
    });
  });
});
