// Development only: the Lovelace resource of the devcontainer's Home Assistant.
// It loads the card build that `scripts/test-worktree.sh` last selected (the
// main checkout or any worktree), as written in `test/dev-target.json`.
//
// Home Assistant serves /local files with a 31 days cache, so the target is
// fetched uncached and the build is imported with a unique query: a page reload
// always runs the latest build.

const base = new URL('.', import.meta.url); // /local/workspace/test/
let target = { path: 'dist/apexcharts-card.js', name: 'main checkout' };

try {
  const res = await fetch(new URL('dev-target.json', base), { cache: 'no-store' });
  if (res.ok) target = await res.json();
} catch {
  // No target selected yet: load the main checkout's build.
}

console.info(
  `%c APEXCHARTS-CARD DEV %c ${target.name}: ${target.path} `,
  'color: white; background: #c2185b; font-weight: 700;',
  'color: #c2185b; background: white; font-weight: 700;',
);

await import(new URL(`../${target.path}?t=${Date.now()}`, base).href);
