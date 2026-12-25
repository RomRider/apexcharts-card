import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseAst } from 'rollup/parseAst';
import { addRadarFit } from './radar-fit.mjs';

describe('addRadarFit', () => {
  // Fails when an ApexCharts update changes this code: check if it fits a radar in its plot itself, then remove or adapt
  // the patch.
  it('patches the ApexCharts module the card bundles', () => {
    const out = addRadarFit(readFileSync('node_modules/apexcharts/dist/apexcharts.esm.js', 'utf8'));
    expect(out).toContain('w.config.plotOptions.radar.fit(w, this.dataPointsLen)');
    expect(out).toContain('radarFit ? radarFit.offsetY : w.config.plotOptions.radar.offsetY');
    // Fitted before the radar is drawn with its size
    const fit = out.indexOf('w.config.plotOptions.radar.fit(w, this.dataPointsLen)');
    expect(out.indexOf('this.size', fit)).toBeLessThan(out.indexOf('r: this.size', fit));
    expect(() => parseAst(out)).not.toThrow();
  });

  it('leaves other code alone', () => {
    expect(addRadarFit('export const a = 1;')).toBeNull();
  });
});
