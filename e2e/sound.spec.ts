import { expect, test } from '@playwright/test';
import { ready, press } from './helpers.ts';

test('each thing the player does is heard, and the button silences it', async ({ page }) => {
  await page.addInitScript(() => {
    const started: number[] = [];
    Object.assign(window, { started });
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) { started.push(performance.now()); return start.apply(this, args); };
  });
  const count = () => page.evaluate(() => (window as unknown as { started: number[] }).started.length);
  await page.goto('/');
  await ready(page);
  await press(page, '#building1Btn');
  expect(await count()).toBe(0);
  await page.locator('#building1Btn').click();
  await expect.poll(count).toBeGreaterThan(0);
  const mute = page.getByRole('button', { name: 'Sound', exact: true });
  const box = (await mute.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  await mute.click();
  await expect(mute).toHaveAttribute('aria-pressed', 'false');
  await page.waitForTimeout(500);
  const before = await count();
  await page.locator('#building1Btn').click();
  await page.waitForTimeout(200);
  expect(await count()).toBe(before);
  await page.reload();
  await expect(mute).toHaveAttribute('aria-pressed', 'false');
});
