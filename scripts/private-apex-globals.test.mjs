import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { parseAst } from 'rollup/parseAst';
import { privateApexGlobals, GLOBALS_ID } from './private-apex-globals.mjs';

// The shared page globals ApexCharts reads and writes: another copy of ApexCharts on the page uses the same ones.
const SHARED = /\b(?:window|global|globalThis)\.(?:Apex|SVG)\b|(?<![.\w$])Apex\s*\./;

describe('privateApexGlobals', () => {
  it('points window/global/globalThis Apex and SVG and the bare Apex at a private module', () => {
    const code = [
      'if (typeof window.Apex === "undefined") { window.Apex = {}; }',
      'if (typeof global.SVG === "undefined") { global.SVG = SVG; }',
      'const SVG2 = globalThis.SVG;',
      'Apex._chartInstances.push(1); if (!Apex._chartInstances) {}',
      'console.error(`[Apex] ${message}`); const myApex = 1; w.Apex.x; window.innerWidth;',
    ].join('\n');
    const out = privateApexGlobals(code);
    expect(out.startsWith(`import __apexchartsCardGlobals from "${GLOBALS_ID}";\n`)).toBe(true);
    expect(out).not.toMatch(SHARED);
    expect(out).toContain('if (typeof __apexchartsCardGlobals.Apex === "undefined") { __apexchartsCardGlobals.Apex = {}; }');
    expect(out).toContain('__apexchartsCardGlobals.SVG = SVG;');
    expect(out).toContain('const SVG2 = __apexchartsCardGlobals.SVG;');
    expect(out).toContain('__apexchartsCardGlobals.Apex._chartInstances.push(1); if (!__apexchartsCardGlobals.Apex._chartInstances) {}');
    expect(out).toContain('console.error(`[Apex] ${message}`); const myApex = 1; w.Apex.x; window.innerWidth;');
  });

  it('leaves code without these globals alone', () => {
    expect(privateApexGlobals('export const a = window.innerWidth;')).toBeNull();
  });

  // Catches an ApexCharts update that reaches these globals some new way.
  it('leaves no shared global in any ApexCharts module the card can bundle', () => {
    const dir = 'node_modules/apexcharts/dist';
    const files = readdirSync(dir).filter((f) => f.endsWith('.esm.js') && !f.includes('ssr'));
    expect(files).toContain('core.esm.js');
    for (const f of files) {
      const code = readFileSync(`${dir}/${f}`, 'utf8');
      const out = privateApexGlobals(code) ?? code;
      expect(out, f).not.toMatch(SHARED);
      expect(() => parseAst(out), f).not.toThrow();
    }
  });
});
