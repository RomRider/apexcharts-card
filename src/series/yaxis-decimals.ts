// The y-axis labels without `decimals`: one decimal (none with whole-number data, as ApexCharts does) rounded a
// finer step onto the same labels, 0.05 and 0.1 both "0.1", and ApexCharts hid the repeats. Each axis now gets more
// decimals when its labels need them.

const MAX_DECIMALS = 6;

// The steps ApexCharts and the card's `niceMinMax` round the scale to, times a power of ten
const ROUND_STEPS = [1, 2, 2.5, 5];

// The decimals of the labels of `ticks`, at least `base`. A round step (0.05, 0.25...) is shown exactly. Other steps
// (min and max from the data or the config) keep `base` unless two labels would be the same.
export function tickDecimals(ticks: number[], base: number): number {
  const step = Math.abs((ticks[1] ?? 0) - (ticks[0] ?? 0));
  if (!step) return base;
  const exponent = Math.floor(Math.log10(step));
  const msd = Number((step / 10 ** exponent).toPrecision(6));
  if (ROUND_STEPS.includes(msd)) {
    return Math.min(MAX_DECIMALS, Math.max(base, (msd === 2.5 ? 1 : 0) - exponent));
  }
  for (let decimals = base; decimals < MAX_DECIMALS; decimals++) {
    const labels = ticks.map((tick) => tick.toFixed(decimals));
    if (new Set(labels).size === labels.length) return decimals;
  }
  return MAX_DECIMALS;
}

interface AxisChart {
  globals: { yAxisScale: { result: number[] }[]; yValueDecimal: number };
}

// The labels of the y-axis at `index`. ApexCharts passes the chart only when it draws or measures the axis; its other
// calls (tooltips, exports) get the decimals found last.
export function autoDecimalsFormatter(index: number) {
  let decimals = 1;
  return (value: number, _options?: unknown, w?: AxisChart): string => {
    if (typeof value !== 'number') return value;
    const ticks = w?.globals?.yAxisScale?.[index]?.result;
    if (ticks) decimals = tickDecimals(ticks, w.globals.yValueDecimal === 0 ? 0 : 1);
    return value.toFixed(decimals);
  };
}
