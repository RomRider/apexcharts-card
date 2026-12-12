import { HomeAssistant } from 'custom-card-helpers';
import { CardKey, localize } from '../i18n/localize';

/**
 * Home Assistant 2026.6+ asks custom cards, through `getEntitySuggestion` on their `window.customCards`
 * entry, which cards to suggest when the user picks an entity in the card picker. The card suggests
 * charts tuned to the kind of entity for numeric entities, and a timeline for entities with states.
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

// Domains whose states change over time and read well as a timeline
const TIMELINE_DOMAINS = [
  'alarm_control_panel',
  'automation',
  'binary_sensor',
  'cover',
  'device_tracker',
  'fan',
  'humidifier',
  'input_boolean',
  'input_select',
  'lawn_mower',
  'light',
  'lock',
  'media_player',
  'person',
  'remote',
  'select',
  'siren',
  'sun',
  'switch',
  'vacuum',
  'valve',
  'water_heater',
];

const TYPE = 'custom:apexcharts-card';

// The state is written on each bar: a single row says little without it
const timeline = (series: Record<string, unknown>) => ({
  type: TYPE,
  chart_type: 'timeline',
  graph_span: '24h',
  series: [{ ...series, show: { datalabels: true } }],
});

// A sensor whose states are words (an enum, a status...), not numbers nor dates
const isStateSensor = (hass: HomeAssistant, entityId: string): boolean => {
  const stateObj = hass.states[entityId];
  if (!stateObj) return false;
  const deviceClass = stateObj.attributes.device_class;
  if (deviceClass === 'enum') return true;
  return deviceClass !== 'timestamp' && deviceClass !== 'date' && isNaN(Number(stateObj.state));
};

const isNumericEntity = (hass: HomeAssistant, entityId: string): boolean => {
  const domain = entityId.split('.')[0];
  if (NUMERIC_DOMAINS.includes(domain)) return true;
  if (domain !== 'sensor') return false;
  const stateObj = hass.states[entityId];
  if (!stateObj) return false;
  if (stateObj.attributes.unit_of_measurement || stateObj.attributes.state_class) return true;
  // A sensor without a unit whose state is a number (the random platform's, a template's...)
  return stateObj.state.trim() !== '' && !isNaN(Number(stateObj.state));
};

export const getEntitySuggestion = (
  hass: HomeAssistant,
  entityId: string,
): EntitySuggestion | EntitySuggestion[] | null => {
  const domain = entityId.split('.')[0];
  const t = (key: CardKey, vars?: Record<string, number>) => localize(hass.language, key, vars);

  // Thermostats: their temperatures, and what they do (heating, cooling, idle) or else their mode
  if (domain === 'climate') {
    const attributes = hass.states[entityId]?.attributes ?? {};
    const target = (attribute: string, name: string) => ({ entity: entityId, attribute, name, curve: 'stepline' });
    // In heat_cool mode, a thermostat keeps the temperature between two targets instead of at one
    const targets =
      attributes.temperature == null && attributes.target_temp_low != null
        ? [target('target_temp_low', t('suggestion.target_low')), target('target_temp_high', t('suggestion.target_high'))]
        : [target('temperature', t('suggestion.target'))];
    return [
      {
        label: t('suggestion.temperature'),
        config: {
          type: TYPE,
          graph_span: '24h',
          series: [
            { entity: entityId, attribute: 'current_temperature', name: t('suggestion.current') },
            ...targets,
          ],
        },
      },
      {
        label: t('suggestion.activity'),
        config: timeline('hvac_action' in attributes ? { entity: entityId, attribute: 'hvac_action' } : { entity: entityId }),
      },
    ];
  }

  if (!isNumericEntity(hass, entityId)) {
    if (TIMELINE_DOMAINS.includes(domain) || (domain === 'sensor' && isStateSensor(hass, entityId))) {
      return { config: timeline({ entity: entityId }) };
    }
    return null;
  }
  const stateClass = hass.states[entityId]?.attributes.state_class;

  // Meters (energy, water, gas...): what was used each day
  if (stateClass === 'total' || stateClass === 'total_increasing') {
    const series = [{ entity: entityId, type: 'column', statistics: { type: 'change', period: 'day' } }];
    return [
      { label: t('range.last.day', { count: 7 }), config: { type: TYPE, graph_span: '7d', span: { end: 'day' }, series } },
      { label: t('range.last.day', { count: 30 }), config: { type: TYPE, graph_span: '30d', span: { end: 'day' }, series } },
    ];
  }

  // Measurements: the average from long-term statistics
  if (stateClass === 'measurement') {
    return [
      {
        label: t('range.last.hour', { count: 24 }),
        config: {
          type: TYPE,
          graph_span: '24h',
          series: [{ entity: entityId, statistics: { type: 'mean', period: 'hour' } }],
        },
      },
      {
        label: t('range.last.day', { count: 7 }),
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
