import { test, expect } from '@playwright/test';

test('boots and spins without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?seed=smoke&debug=1');
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error('canvas has no box');
  }
  // click the SPIN button: design coords 640,654 scaled into the canvas box
  await page.mouse.click(box.x + box.width * (640 / 1280), box.y + box.height * (654 / 720));
  await page.waitForTimeout(2500);
  await expect(canvas).toBeVisible();
  await page.screenshot({ path: 'test-results/smoke.png' });
  expect(errors).toEqual([]);
});
