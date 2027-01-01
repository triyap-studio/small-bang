import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { press, ready } from './helpers.ts';

const TABS = ['stage', 'upgrade', 'strangeness', 'inflation', 'settings'];
for (const [width, height] of [[1280, 800], [360, 780]] as const) {
  for (const name of ['new', 'stage1', 'stage2', 'stage3', 'stage4', 'stage5', 'stage6', 'vacuum']) {
    test(`${name} reads well at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.addInitScript((save) => localStorage.setItem('fundamentalSave', save), readFileSync(new URL(`saves/${name}.txt`, import.meta.url), 'utf8'));
      await page.goto('/?noOffline');
      await ready(page);
      await page.waitForTimeout(600);
      await page.evaluate(() => document.getElementById('notifications')!.replaceChildren());
      const problems: string[] = [];
      for (const tab of TABS) {
        if (!(await page.locator(`#${tab}TabBtn`).isVisible())) continue;
        await press(page, `#${tab}TabBtn`);
        await page.waitForTimeout(120);
        await page.screenshot({ path: `test-results/look/${width}-${name}-${tab}.png` });
        problems.push(...(await page.evaluate(() => {
          const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
          const rgba = (colour: string): number[] => {
            canvas.clearRect(0, 0, 1, 1);
            canvas.fillStyle = colour;
            canvas.fillRect(0, 0, 1, 1);
            return [...canvas.getImageData(0, 0, 1, 1).data];
          };
          const light = (colour: number[]): number => colour.slice(0, 3)
            .map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
            .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i]!, 0);
          const behind = (element: Element | null): number[] => {
            for (let one = element; one; one = one.parentElement) {
              const colour = rgba(getComputedStyle(one).backgroundColor);
              if (colour[3]! > 250) return colour;
            }
            return [0, 0, 0];
          };
          const found: string[] = [];
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const element = node.parentElement!;
            if (!node.textContent!.trim() || !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
            if (element.matches('script, style, noscript, :disabled')) continue;
            const [a, b] = [light(rgba(getComputedStyle(element).color)), light(behind(element))];
            const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
            if (contrast < 4.5) found.push(`${contrast.toFixed(1)} "${node.textContent!.trim().slice(0, 30)}" in ${element.id || element.parentElement?.id || element.className}`);
          }
          const mute = document.querySelector('button[aria-label="Sound"]')!.getBoundingClientRect();
          for (const control of document.querySelectorAll('button, input, a')) {
            const box = control.getBoundingClientRect();
            if (control.ariaLabel === 'Sound' || !box.width || !control.checkVisibility()) continue;
            if (box.left < mute.right && box.right > mute.left && box.top < mute.bottom && box.bottom > mute.top) found.push(`under the sound button: ${control.id || control.textContent}`);
          }
          const wide = document.documentElement.scrollWidth - innerWidth;
          if (wide > 0) found.push(`scrolls sideways by ${wide}`);
          return found;
        })).map((problem) => `${tab}: ${problem}`));
      }
      expect([...new Set(problems)]).toEqual([]);
    });
  }
}
