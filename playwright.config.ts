import { defineConfig } from '@playwright/test';

// Browser tests of the built card (`npm run build` first): its layout in Home Assistant's containers, what it does once
// drawn (behaviour), its curves and the column under the pointer.
// One browser: `npm run test:layout -- --project=webkit`. One file: `npx playwright test behaviour --project=chromium`
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.pw.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // Every core: Playwright uses half by default. GitHub's runners have 4
  workers: process.env.CI ? 4 : '100%',
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 },
  projects: (['chromium', 'firefox', 'webkit'] as const).map((browserName) => ({ name: browserName, use: { browserName } })),
});
