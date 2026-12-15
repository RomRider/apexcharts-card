// ApexCharts 8.10.1 draws `monotoneCubic` lines wrong in two cases (#1337). This build step fixes them in its module:
// - a series with gaps loses its line: ApexCharts compares the whole `stroke.curve` with the curve's name, and the
//   card gives a list, one curve per series;
// - a line goes back in time between points at irregular times: its handles are longer than the shortest intervals.

const CURVE = /w\.config\.stroke\.curve === "/g;
const SERIES_CURVE = '(Array.isArray(w.config.stroke.curve) ? w.config.stroke.curve[realIndex] : w.config.stroke.curve) === "';
const SPLINE = 'const tgts = tangents(points);';

/**
 * The curve through `points` ([x, y]) as ApexCharts wants it: the first point, then [handle, handle, point] for each
 * segment. Fritsch-Carlson slopes, and handles a third of their segment long: the curve stays between its points.
 */
export function monotonePoints(points) {
  const last = points.length - 1;
  const steps = [];
  for (let i = 0; i < last; i++) {
    const dx = points[i + 1][0] - points[i][0];
    steps.push(dx ? (points[i + 1][1] - points[i][1]) / dx : 0);
  }
  // Flat on a peak, a dip and a level part
  const slopes = points.map((_, i) => {
    if (i === 0) return steps[0];
    if (i === last) return steps[last - 1];
    return steps[i - 1] * steps[i] <= 0 ? 0 : (steps[i - 1] + steps[i]) / 2;
  });
  steps.forEach((step, i) => {
    if (!step) return;
    const size = Math.hypot(slopes[i] / step, slopes[i + 1] / step);
    if (size > 3) {
      slopes[i] *= 3 / size;
      slopes[i + 1] *= 3 / size;
    }
  });
  return points.map((point, i) => {
    if (i === 0) return point;
    const [x0, y0] = points[i - 1];
    const [x, y] = point;
    const third = (x - x0) / 3;
    return [x0 + third, y0 + slopes[i - 1] * third, x - third, y - slopes[i] * third, x, y];
  });
}

/** The ApexCharts module's code with both fixes, or null for any other module. */
export function fixMonotoneCurve(code) {
  if (!code.includes(SPLINE)) return null;
  return `${code.replace(CURVE, SERIES_CURVE).replace(SPLINE, 'return monotonePoints(points);')}\n${monotonePoints}\n`;
}

export default function monotoneCurvePlugin() {
  return {
    name: 'monotone-curve',
    transform(code, id) {
      if (!/[\\/]node_modules[\\/]apexcharts[\\/]/.test(id)) return null;
      const out = fixMonotoneCurve(code);
      // shortcut: no source map for this module, the card's map is only built in watch mode.
      return out === null ? null : { code: out, map: null };
    },
  };
}
