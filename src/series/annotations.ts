import { TinyColor } from '@ctrl/tinycolor';
import { ChartCardSeriesConfig, HistoryPoint } from '../types/types';
import { computeTextColor } from '../utils/utils';
import { extremaLabelOffsets, extremaOnLowSide, ExtremaPlot } from './extremas';

// ApexCharts rounds the ends of an axis to 7 digits, and doesn't draw a point even slightly past them (#1427): such a
// point goes just inside the axis. One further out, which a fixed `min` or `max` cuts off, stays out.
function insideAxis(y: number, { min, max }: ExtremaPlot): number {
  const inside = (max - min) * 1e-9;
  if (Math.abs(y - min) <= Math.abs(min) * 1e-6 + inside) return min + inside;
  if (Math.abs(y - max) <= Math.abs(max) * 1e-6 + inside) return max - inside;
  return y;
}

/** The labels of `show.extremas` on the min and max points of a series. The colors are plain ones (see computeColor) */
export function extremaAnnotations(
  serie: ChartCardSeriesConfig,
  { min, max }: { min: HistoryPoint; max: HistoryPoint },
  o: {
    seriesIndex: number;
    yAxisIndex: number;
    color: string;
    cardBackground: string;
    haContrast?: boolean;
    plot?: ExtremaPlot;
    // Where a point is drawn, undefined for one the chart has no date for (see offsetPointTime)
    drawnAt: (ts: number) => number | undefined;
    formatValue: (value: number | null) => string | undefined;
    formatTime: (ts: number) => string;
  },
): ApexCharts.PointAnnotations[] {
  const extremas = serie.show.extremas;
  const samePoint = min[0] === max[0] && min[1] === max[1];
  return (
    [
      ['min', min],
      ['max', max],
    ] as const
  ).flatMap(([which, [ts, value]]) => {
    if (!ts || ![which, `${which}+time`, true, 'time'].includes(extremas as string | boolean)) return [];
    // The label of the max says it already
    if (samePoint && which === 'min' && (extremas === true || extremas === 'time')) return [];
    const x = o.drawnAt(ts);
    // A 29 February the chart doesn't show
    if (x === undefined) return [];
    const withTime = extremas === 'time' || extremas === `${which}+time`;
    const y = serie.invert && value ? -value : value;
    const position = {
      x,
      y: y !== null && o.plot ? insideAxis(y, o.plot) : y,
      seriesIndex: o.seriesIndex,
      yAxisIndex: o.yAxisIndex,
    };
    const labelOffsets = extremaLabelOffsets(position.y, extremaOnLowSide(which, serie, position.y), withTime, o.plot);
    const points: ApexCharts.PointAnnotations[] = [
      {
        ...position,
        marker: {
          strokeColor: o.color,
          fillColor: 'var(--card-background-color)',
        },
        label: {
          text: o.formatValue(value),
          borderColor: 'var(--card-background-color)',
          offsetY: labelOffsets.value,
          borderWidth: 2,
          style: {
            background: o.color,
            color: computeTextColor(o.color, o.haContrast),
          },
        },
      },
    ];
    if (withTime) {
      const card = new TinyColor(o.cardBackground);
      const background = (card.isValid && card.getLuminance() > 0.5 ? card.darken(20) : card.lighten(20)).toHexString();
      points.push({
        ...position,
        marker: {
          size: 0,
        },
        label: {
          text: o.formatTime(ts),
          borderColor: 'var(--card-background-color)',
          offsetY: labelOffsets.time,
          borderWidth: 0,
          style: {
            background,
            color: computeTextColor(background, o.haContrast),
            fontSize: '8px',
            fontWeight: 200,
          },
        },
      });
    }
    return points;
  });
}

/** The line of `now`, with its label. `color` is a plain one (see computeColor) */
export function nowAnnotation(
  x: number,
  text: string | undefined,
  color: string,
  haContrast?: boolean,
): ApexCharts.XAxisAnnotations {
  return {
    x,
    strokeDashArray: 3,
    label: {
      text,
      borderColor: 'var(--card-background-color)',
      borderWidth: 2,
      style: {
        color: computeTextColor(color, haContrast),
        background: color,
      },
    },
    borderColor: color,
  };
}
