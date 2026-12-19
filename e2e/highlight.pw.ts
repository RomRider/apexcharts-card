import { expect, Page, test } from '@playwright/test';
import { mountCard, openHarness } from './harness';

// The column under the pointer, as each browser draws it: Safari ignores CSS filter functions on SVG shapes (#1329),
// and an SVG filter sized from the column's box cuts off the outline of a low column

const VALUES = [5, 0, 3, 0.02, 4];

async function mountColumns(page: Page, stroke_width?: number, apex_config?: Record<string, unknown>) {
  await openHarness(page);
  const data_generator = `return ${JSON.stringify(VALUES)}.map((v, i) => [start.getTime() + (i + 1) * 2 * 3600 * 1000, v]);`;
  await mountCard(
    page,
    {
      graph_span: '12h',
      apex_config,
      series: [{ entity: 'sensor.temperature', type: 'column', color: '#6464c8', stroke_width, data_generator }],
    },
    { kind: 'masonry', width: 500 },
  );
}

/** The picture of column `j`, with and without the pointer over it: its color, and how many pixels are colored */
async function hoverColumn(page: Page, j: number) {
  const column = page.locator(`#graph .apexcharts-series path[j="${j}"]`);
  const { box, middle } = await column.evaluate((path) => {
    const { x, y, width, height } = path.getBoundingClientRect();
    const svg = path.closest('svg')!.getBoundingClientRect();
    return { box: { x, y, width, height }, middle: svg.y + svg.height / 2 };
  });
  const clip = { x: Math.floor(box.x) - 4, y: Math.floor(box.y) - 4, width: Math.ceil(box.width) + 8, height: Math.ceil(box.height) + 8 };
  const look = async () => {
    const png = (await page.screenshot({ clip })).toString('base64');
    return page.evaluate(async (png) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(image, 0, 0);
      const { data } = ctx.getImageData(0, 0, image.width, image.height);
      let colored = 0;
      for (let k = 0; k < data.length; k += 4) {
        const rgb = [data[k], data[k + 1], data[k + 2]];
        if (Math.max(...rgb) - Math.min(...rgb) > 40) colored++;
      }
      // A quarter into the column: the crosshair is over its middle
      const [r, g, b] = ctx.getImageData(Math.round(image.width / 4), Math.round(image.height / 2), 1, 1).data;
      return { colored, brightness: r + g + b };
    }, png);
  };
  const before = await look();
  await page.mouse.move(box.x + box.width / 2, middle);
  await expect(column).toHaveClass(/card-tooltip-bar/);
  // Only the column is looked at, not what is over it
  await page.evaluate(() => {
    const root = document.querySelector('apexcharts-card')!.shadowRoot!;
    root.querySelectorAll<HTMLElement>('.apexcharts-tooltip, .card-tooltip-points > line').forEach((e) => (e.style.visibility = 'hidden'));
  });
  return { before, hovered: await look() };
}

test('the column under the pointer is brighter', async ({ page }) => {
  await mountColumns(page);
  const { before, hovered } = await hoverColumn(page, VALUES.indexOf(5));
  expect(hovered.brightness).toBeGreaterThan(before.brightness * 1.15);
});

for (const value of [0, 0.02])
  test(`a column at ${value} with an outline stays whole under the pointer`, async ({ page }) => {
    await mountColumns(page, 2);
    const { before, hovered } = await hoverColumn(page, VALUES.indexOf(value));
    expect(before.colored).toBeGreaterThan(50);
    expect(hovered.colored).toBeGreaterThanOrEqual(before.colored * 0.95);
  });

// The card stops the mouseouts that stay in the chart, so ApexCharts didn't hide its tooltip over an axis
// With `chart.type: bar`, ApexCharts' defaults for bars (shared: false, intersect: true) put its tooltip's listeners on
// the columns, not on the chart: only a mouseout hides it then
test('the tooltip goes away when the pointer leaves the plot, for an axis or out of the card', async ({ page }) => {
  await mountColumns(page, undefined, { chart: { type: 'bar' } });
  const tooltip = page.locator('apexcharts-card .apexcharts-tooltip');
  const plot = (await page.locator('#graph .apexcharts-grid').boundingBox())!;
  const x = plot.x + plot.width / 2;
  const over = async () => {
    await page.mouse.move(x, plot.y + plot.height / 2, { steps: 4 });
    await expect(tooltip).toHaveClass(/apexcharts-active/);
  };
  await over();
  // Over the labels of the x-axis, still in the chart's SVG
  await page.mouse.move(x, plot.y + plot.height + 12, { steps: 4 });
  await expect(tooltip).not.toHaveClass(/apexcharts-active/);
  await over();
  // Out of the card, down through the axis
  const card = (await page.locator('apexcharts-card').boundingBox())!;
  await page.mouse.move(x, card.y + card.height + 40, { steps: 8 });
  await expect(tooltip).not.toHaveClass(/apexcharts-active/);
});
