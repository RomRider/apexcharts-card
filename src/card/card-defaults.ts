import { DEFAULT_GRAPH_SPAN } from './const';
import { ChartCardConfig } from '../types/types';
import { ChartCardExternalConfig } from '../types/types-config';
import { mergeDeep } from '../utils/utils';

// The card's options a config leaves out. `layout: classic` (or any other name) keeps the look of the card before 3.0.0
export function withCardDefaults(config: Partial<ChartCardExternalConfig>): ChartCardConfig {
  return mergeDeep(
    {
      graph_span: DEFAULT_GRAPH_SPAN,
      cache: true,
      layout: 'modern',
      header: { show: true, show_states: true, colorize_states: true },
      show: { loading: true },
    },
    config,
  ) as ChartCardConfig;
}
