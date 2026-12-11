import { ChartCardHeaderExternalConfig, ChartCardSeriesExternalConfig, ChartCardYAxisExternal } from './types-config';

export function statesAlignClass(header: ChartCardHeaderExternalConfig | undefined): string {
  return `align-${header?.states_align || 'spread'}`;
}

export function stateOnRight(
  header: ChartCardHeaderExternalConfig | undefined,
  yaxis: ChartCardYAxisExternal[] | undefined,
  serie: Pick<ChartCardSeriesExternalConfig, 'yaxis_id'>,
): boolean {
  if (header?.states_align !== 'axis' || !yaxis?.length) return false;
  // With one y-axis, the series need no yaxis_id
  const axis = yaxis.length === 1 ? yaxis[0] : yaxis.find((y) => y.id === serie.yaxis_id);
  return !!axis?.opposite;
}
