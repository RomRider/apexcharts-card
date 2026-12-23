import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseAst } from 'rollup/parseAst';
import { addSlotLanes } from './slot-lanes.mjs';

describe('addSlotLanes', () => {
  // Fails when an ApexCharts update changes this code: check if it closes up the groups of a slot itself, then remove or
  // adapt the patch.
  it('patches the ApexCharts module the card bundles', () => {
    const out = addSlotLanes(readFileSync('node_modules/apexcharts/dist/apexcharts.esm.js', 'utf8'));
    expect(out).toContain('columnGroupIndex: seriesLane');
    expect(out).toContain('slotLane(w, realIndex, j, seriesLane)');
    // The group's own place is used in the slots only, all of them after the patch
    const between = out.slice(out.indexOf('columnGroupIndex: seriesLane'), out.indexOf('slotLane(w, realIndex, j, seriesLane)'));
    expect(between.match(/columnGroupIndex/g)).toHaveLength(2);
    expect(() => parseAst(out)).not.toThrow();
  });

  it('leaves other code alone', () => {
    expect(addSlotLanes('export const a = 1;')).toBeNull();
  });
});
