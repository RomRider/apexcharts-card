// ApexCharts keeps its page-wide state on window: `Apex` (default options of every chart, list of charts) and
// `SVG` (the drawing library, set by whichever copy loads first). Another copy of ApexCharts on the page
// (another card or integration) shares them and breaks our charts, or we break its. This build step points
// them, in the ApexCharts modules only, at an object private to the card's bundle.

export const GLOBALS_ID = '\0apexcharts-card-globals';
const NAME = '__apexchartsCardGlobals';
const GLOBALS = /\b(?:window|global|globalThis)\.(Apex|SVG)\b/g;
// `Apex._chartInstances`, not `w.Apex.x`, `myApex.` or the "[Apex] ..." in messages.
const BARE_APEX = /(?<![.\w$])Apex(?=\s*\.)/g;

/** The module's code with those globals replaced, or null when it uses none. */
export function privateApexGlobals(code) {
  const out = code.replace(GLOBALS, `${NAME}.$1`).replace(BARE_APEX, `${NAME}.Apex`);
  return out === code ? null : `import ${NAME} from "${GLOBALS_ID}";\n${out}`;
}

export default function privateApexGlobalsPlugin() {
  return {
    name: 'private-apex-globals',
    resolveId: (id) => (id === GLOBALS_ID ? id : null),
    load: (id) => (id === GLOBALS_ID ? 'export default {};' : null),
    transform(code, id) {
      if (!/[\\/]node_modules[\\/]apexcharts[\\/]/.test(id)) return null;
      const out = privateApexGlobals(code);
      // shortcut: no source map for these modules, the card's map is only built in watch mode.
      return out === null ? null : { code: out, map: null };
    },
  };
}
