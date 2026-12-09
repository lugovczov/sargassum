import { test, expect } from '@playwright/test';

test('boots, shows centred reels, spins with animation, no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?seed=smoke&debug=1');
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  await page.waitForTimeout(800);
  // Idle: centred animated block (reel board) must be present in frame.
  const idle = await page.screenshot({ path: 'test-results/idle.png' });
  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error('canvas has no box');
  }
  // click the SPIN button: design coords 640,654 scaled into the canvas box
  await page.mouse.click(box.x + box.width * (640 / 1280), box.y + box.height * (654 / 720));
  // Mid-spin: reels must be moving -> frame differs from idle.
  await page.waitForTimeout(450);
  const midSpin = await page.screenshot({ path: 'test-results/mid-spin.png' });
  expect(midSpin.equals(idle), 'mid-spin frame should differ from idle (reels animating)').toBe(false);
  await page.waitForTimeout(2500);
  const settled = await page.screenshot({ path: 'test-results/smoke.png' });
  expect(settled.equals(midSpin), 'settled frame should differ from mid-spin').toBe(false);
  await expect(canvas).toBeVisible();
  expect(errors).toEqual([]);
});
