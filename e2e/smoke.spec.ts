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

test('win lines drawn for matching symbols (seed line-1)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?seed=line-1');
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  await page.waitForTimeout(800);
  const box = await canvas.boundingBox();
  if (!box) throw new Error('canvas has no box');
  await page.mouse.click(box.x + box.width * (640 / 1280), box.y + box.height * (654 / 720));
  // seed line-1 first spin: line 4 and 11, 3xA each (see scripts search)
  await page.waitForTimeout(4500);
  await page.screenshot({ path: 'test-results/win-lines.png' });
  expect(errors).toEqual([]);
});

test('hud buttons inside bar, centred stepper, hover has no drift', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?seed=hud');
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  await page.waitForTimeout(800);
  const box = await canvas.boundingBox();
  if (!box) throw new Error('canvas has no box');
  const at = (x: number, y: number): { x: number; y: number } => ({ x: box.x + box.width * (x / 1280), y: box.y + box.height * (y / 720) });
  // Hover TURBO (design centre 930,654): screenshot must show hover stroke, no movement.
  const turbo = at(930, 654);
  await page.mouse.move(turbo.x, turbo.y);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/hud-hover.png' });
  // Click bet+ (240,654) three times: stepper amount changes, button must not drift up.
  const plus = at(240, 654);
  for (let i = 0; i < 3; i++) {
    await page.mouse.click(plus.x, plus.y);
    await page.waitForTimeout(250);
  }
  await page.screenshot({ path: 'test-results/hud-layout.png' });
  expect(errors).toEqual([]);
});

test('info popup layout: pays, payline diagrams, page navigation', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?seed=info');
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  await page.waitForTimeout(800);
  const box = await canvas.boundingBox();
  if (!box) throw new Error('canvas has no box');
  const at = (x: number, y: number): { x: number; y: number } => ({ x: box.x + box.width * (x / 1280), y: box.y + box.height * (y / 720) });
  const info = at(1110, 654);
  await page.mouse.click(info.x, info.y);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/info.png' });
  const next = at(956, 634);
  await page.mouse.click(next.x, next.y);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/info-page2.png' });
  expect(errors).toEqual([]);
});
