// ApexCharts 8.10.1 gives each group of stacked columns its place in every slot, with a value there or not: in a bar
// chart, a series alone in its slot sits off its middle, and the previous periods of a series sit after all the
// series. This build step asks the chart's `plotOptions.bar.slotLane(w, realIndex, j, lane)` for the place of each
// column in each slot instead (slotLane in src/series/category.ts), when there is one.

const GROUP = 'const { groupIndex, columnGroupIndex } = this.barHelpers.getGroupIndex(realIndex);';
const SLOTS = 'for (let j = 0; j < w.globals.dataPoints; j++) {';
const LANE =
  'const columnGroupIndex = w.config.plotOptions.bar.slotLane ? w.config.plotOptions.bar.slotLane(w, realIndex, j, seriesLane) : seriesLane;';

/** The ApexCharts module's code with the stacked columns placed by slotLane, or null for any other module. */
export function addSlotLanes(code) {
  const group = code.indexOf(GROUP);
  const slots = code.indexOf(SLOTS, group);
  if (group < 0 || slots < 0) return null;
  const end = slots + SLOTS.length;
  return `${code.slice(0, group)}${GROUP.replace('columnGroupIndex', 'columnGroupIndex: seriesLane')}${code.slice(group + GROUP.length, end)}\n${LANE}${code.slice(end)}`;
}

export default function slotLanesPlugin() {
  return {
    name: 'slot-lanes',
    transform(code, id) {
      if (!/[\\/]node_modules[\\/]apexcharts[\\/]/.test(id)) return null;
      const out = addSlotLanes(code);
      return out === null ? null : { code: out, map: null };
    },
  };
}
