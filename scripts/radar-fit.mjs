// ApexCharts 8.10.1 draws a radar as a circle in the middle of its plot, its size from the plot's shorter side: a
// triangle leaves a third of the plot empty under it. This build step asks the chart's
// `plotOptions.radar.fit(w, n)` for its size and how far down to move it instead (radarFitOf in src/series/radar.ts),
// when there is one: once the number of points is known.

const POINTS = 'this.disAngle = Math.PI * 2 / this.dataPointsLen;';
const OFFSET = 'const translateY = halfH + w.config.plotOptions.radar.offsetY;';
const FIT =
  'const radarFit = w.config.plotOptions.radar.fit && w.config.plotOptions.radar.fit(w, this.dataPointsLen);\nif (radarFit) this.size = radarFit.size;';

/** The ApexCharts module's code with the radar fitted by plotOptions.radar.fit, or null for any other module. */
export function addRadarFit(code) {
  const points = code.indexOf(POINTS);
  const offset = code.indexOf(OFFSET, points);
  if (points < 0 || offset < 0) return null;
  const end = points + POINTS.length;
  const translate = OFFSET.replace('w.config.plotOptions.radar.offsetY', '(radarFit ? radarFit.offsetY : w.config.plotOptions.radar.offsetY)');
  return `${code.slice(0, end)}\n${FIT}${code.slice(end, offset)}${translate}${code.slice(offset + OFFSET.length)}`;
}

export default function radarFitPlugin() {
  return {
    name: 'radar-fit',
    transform(code, id) {
      if (!/[\\/]node_modules[\\/]apexcharts[\\/]/.test(id)) return null;
      const out = addRadarFit(code);
      return out === null ? null : { code: out, map: null };
    },
  };
}
