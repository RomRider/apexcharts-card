import { expect, Page, test } from '@playwright/test';
import { mountCard, openHarness } from './harness';

// `curve: monotoneCubic`, as drawn by the card's patched ApexCharts (scripts/monotone-curve.mjs)

/** Draws [hour, value] points, and gives each piece of the line as the x of points along it, from 0 to 24 hours */
async function drawLine(page: Page, points: [number, number | null][]): Promise<number[][]> {
  await openHarness(page);
  const data_generator = `return ${JSON.stringify(points)}.map(([h, v]) => [start.getTime() + h * 3600 * 1000, v]);`;
  await mountCard(page, { graph_span: '24h', series: [{ entity: 'sensor.temperature', curve: 'monotoneCubic', data_generator }] }, { kind: 'masonry', width: 500 });
  return page.evaluate(() => {
    const root = document.querySelector('apexcharts-card')!.shadowRoot!;
    const { width } = root.querySelector<SVGGraphicsElement>('#graph .apexcharts-grid')!.getBBox();
    return [...root.querySelectorAll<SVGPathElement>('#graph .apexcharts-line-series path.apexcharts-line')]
      .flatMap((path) => path.getAttribute('d')!.split(/(?=M)/))
      .filter((d) => /[CLS]/.test(d))
      .map((d) => {
        const piece = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        piece.setAttribute('d', d);
        const length = piece.getTotalLength();
        return Array.from({ length: 501 }, (_, i) => (piece.getPointAtLength((length * i) / 500).x / width) * 24);
      });
  });
}

test('a line with gaps is drawn on both sides of each gap', async ({ page }) => {
  const values = [null, null, 20, 21, 21.5, 21, null, null, 19.5, 19, 20, 20.5, 21, 20, null];
  const pieces = await drawLine(page, values.map((v, i) => [i, v]));
  const ends = pieces.map((xs) => [Math.round(xs[0]), Math.round(xs[500])]);
  expect(ends).toEqual([
    [2, 5],
    [8, 13],
  ]);
});

test('a line never goes back in time between irregular points', async ({ page }) => {
  const [xs] = await drawLine(page, [[0, 19], [0.2, 19.4], [3, 20.8], [3.1, 21.6], [3.3, 21.4], [8, 21], [8.1, 19.2], [14, 18.6], [14.3, 21.8], [24, 19.6]]);
  expect(Math.round(xs[500])).toBe(24);
  expect(xs.every((x, i) => i === 0 || x >= xs[i - 1] - 0.01)).toBe(true);
});
