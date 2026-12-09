import { HomeAssistant } from 'custom-card-helpers';

/**
 * Home Assistant 2026.6+ asks custom cards, through `getEntitySuggestion` on their `window.customCards`
 * entry, which cards to suggest when the user picks an entity in the card picker. The card suggests
 * itself for numeric entities, with charts tuned to the kind of entity.
 * https://developers.home-assistant.io/docs/frontend/custom-ui/custom-card#suggesting-your-card-for-an-entity
 */

export interface EntitySuggestion {
  // Shown after the card's name, when there are several suggestions
  label?: string;
  // The card's config if the user picks this suggestion
  config: Record<string, unknown>;
}

// Domains whose state is always a number
const NUMERIC_DOMAINS = ['counter', 'input_number', 'number'];

const TYPE = 'custom:apexcharts-card';

const isNumericEntity = (hass: HomeAssistant, entityId: string): boolean => {
  const domain = entityId.split('.')[0];
  if (NUMERIC_DOMAINS.includes(domain)) return true;
  if (domain !== 'sensor') return false;
  const stateObj = hass.states[entityId];
  if (!stateObj) return false;
  return !!stateObj.attributes.unit_of_measurement || !!stateObj.attributes.state_class;
};

export const getEntitySuggestion = (
  hass: HomeAssistant,
  entityId: string,
): EntitySuggestion | EntitySuggestion[] | null => {
  if (!isNumericEntity(hass, entityId)) return null;
  const stateClass = hass.states[entityId]?.attributes.state_class;

  // Meters (energy, water, gas...): what was used each day
  if (stateClass === 'total' || stateClass === 'total_increasing') {
    const series = [{ entity: entityId, type: 'column', statistics: { type: 'change', period: 'day' } }];
    return [
      { label: 'Last 7 days', config: { type: TYPE, graph_span: '7d', span: { end: 'day' }, series } },
      { label: 'Last 30 days', config: { type: TYPE, graph_span: '30d', span: { end: 'day' }, series } },
    ];
  }

  // Measurements: the average from long-term statistics
  if (stateClass === 'measurement') {
    return [
      {
        label: 'Last 24 hours',
        config: {
          type: TYPE,
          graph_span: '24h',
          series: [{ entity: entityId, statistics: { type: 'mean', period: 'hour' } }],
        },
      },
      {
        label: 'Last 7 days',
        config: {
          type: TYPE,
          graph_span: '7d',
          span: { end: 'day' },
          series: [{ entity: entityId, statistics: { type: 'mean', period: 'day' } }],
        },
      },
    ];
  }

  // Anything else numeric: its history, averaged per hour
  return {
    config: { type: TYPE, graph_span: '24h', series: [{ entity: entityId, group_by: { func: 'avg' } }] },
  };
};
