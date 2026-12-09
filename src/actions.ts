import { ActionConfig, ActionsConfig } from './types-config';

// The entity an action applies to, when the action sets one
function actionEntity(action: ActionConfig | undefined): string | undefined {
  return action && 'entity' in action ? action.entity : undefined;
}

/**
 * The config to give `handleAction` for a tap, hold or double tap. `entity` is the entity of the actions that
 * don't set one (the series' entity in the header). `userId` is the id of the logged-in user, unknown while Home
 * Assistant is still loading: nobody is exempt from a confirmation then, instead of `handleAction` throwing.
 */
export function actionConfig(
  actions: ActionsConfig | undefined,
  action: 'tap' | 'hold' | 'double_tap',
  entity: string | undefined,
  userId: string | undefined,
): ActionsConfig {
  const config: ActionsConfig = actions ? JSON.parse(JSON.stringify(actions)) : {};
  config.entity = actionEntity(config[`${action}_action`]) || entity;
  if (userId === undefined) {
    for (const key of ['tap_action', 'hold_action', 'double_tap_action'] as const) {
      delete config[key]?.confirmation?.exemptions;
    }
  }
  return config;
}
