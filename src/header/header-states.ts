import { ChartCardHeaderExternalConfig, ChartCardSeriesExternalConfig, ChartCardYAxisExternal, HeaderStat } from '../types/types-config';

type Header = ChartCardHeaderExternalConfig | undefined;

// Where the states go: a floating header keeps them with the title
export function statesPosition(header: Header): 'top' | 'bottom' | 'left' | 'right' {
  return (!header?.floating && header?.position) || 'top';
}

function onSide(header: Header): boolean {
  const position = statesPosition(header);
  return position === 'left' || position === 'right';
}

export function statesAlignClass(header: Header): string {
  // In a side column the states are stacked: the alignment is vertical, from the top unless set
  if (onSide(header)) {
    const align = header?.states_align;
    return `valign-${!align || align === 'axis' ? 'start' : align}`;
  }
  return `align-${header?.states_align || 'spread'}`;
}

export function stateOnRight(
  header: Header,
  yaxis: ChartCardYAxisExternal[] | undefined,
  serie: Pick<ChartCardSeriesExternalConfig, 'yaxis_id'>,
): boolean {
  if (header?.states_align !== 'axis' || onSide(header) || !yaxis?.length) return false;
  // With one y-axis, the series need no yaxis_id
  const axis = yaxis.length === 1 ? yaxis[0] : yaxis.find((y) => y.id === serie.yaxis_id);
  return !!axis?.opposite;
}

// header.mode: table: one column per stat any series shows, in the order they first appear
export function tableStatColumns(stats: (HeaderStat[] | undefined)[]): HeaderStat[] {
  return [...new Set(stats.flatMap((list) => list || []))];
}
