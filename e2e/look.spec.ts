import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { decode, encode, press, ready } from './helpers.ts';

const TABS = ['stage', 'upgrade', 'strangeness', 'inflation', 'settings'];

/** The narrowest screen, with the scenes of all six stages, then in true vacuum, then with the save that shows every tab. */
test('everything reads well on a phone', async ({ browser }) => {
  // Each in its own browser: they would share their saves.
  await Promise.all(['stage1', 'stage2', 'stage3', 'stage4', 'stage5', 'stage6', 'vacuum1', 'vacuum2', 'vacuum3', 'vacuum4', 'vacuum5', 'vacuum'].map(async (save) => {
    const context = await browser.newContext();
    await look(await context.newPage(), save);
    await context.close();
  }));
});

test('the late-game footer keeps its controls and resources clear of the upgrade list', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const save = decode(readFileSync(new URL('saves/vacuum.txt', import.meta.url), 'utf8'));
  save.stage.active = 4;
  save.researches[4][1] = 0;
  save.collapse.mass = 1;
  await page.addInitScript((text) => localStorage.setItem('fundamentalSave', text), encode(save));
  await page.goto('/?noOffline');
  await ready(page);

  const footer = page.locator('#footer');
  const resources = footer.locator('#globalStats');
  await expect(resources).toBeVisible();
  await expect(page.locator('#stageSelect')).toHaveCSS('position', 'static');
  await expect(page.locator('#chamberUpgrades')).toBeVisible();

  for (const width of [1280, 360, 1280]) {
    await page.setViewportSize({ width, height: 720 });
    await expect(page.locator('html')).toHaveClass(width === 360 ? /\bphone\b/ : /^(?!.*\bphone\b)/);
    await expect(resources).toBeVisible();
    expect(await page.evaluate(() => {
      const footer = document.getElementById('footer')!.getBoundingClientRect();
      const items = [...document.querySelectorAll('#stageSelect button, #globalStats > div')];
      return items.filter((item) => item.checkVisibility()).every((item) => {
        const box = item.getBoundingClientRect();
        return box.top >= footer.top && box.bottom <= footer.bottom;
      });
    })).toBe(true);
  }

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const tail = await page.locator('#timeInfo').boundingBox();
  expect(tail!.y + tail!.height).toBeLessThan((await footer.boundingBox())!.y);
});

const CONTROLS = ['building1Btn', 'building2Btn', 'building3Btn', 'building4Btn', 'building5Btn', 'building6Btn', 'verse0Btn', 'reset0Button', 'reset1Button', 'reset2Button', 'makeAllStructures', 'toggleAll'];
async function look(page: Page, name: string): Promise<void> {
  await page.setViewportSize({ width: 360, height: 780 });
  const save = decode(readFileSync(new URL(`saves/${name.replace(/^vacuum\d/, 'vacuum')}.txt`, import.meta.url), 'utf8'));
  // Something has to be for sale.
  if (name !== 'vacuum') save.researches[Number(name.at(-1))][1] = 0;
  if (/^vacuum\d/.test(name)) { save.stage.active = Number(name.at(-1)); save.researchesExtra[1][2] = 2; }
  if (name === 'vacuum5') { save.stage.current = 5; save.strangeness[5][3] = 1; }
  if (name === 'vacuum2') save.buildings[2][1].current = '1e20';
  if (name.endsWith('4')) save.collapse.mass = 1;
  if (name.endsWith('5')) save.buildings[4][0].current = '1e60';
  await page.addInitScript((text) => localStorage.setItem('fundamentalSave', text), encode(save));
  await page.goto('/?noOffline');
  await ready(page);
  await page.waitForTimeout(600);
  await page.evaluate(() => document.getElementById('notifications')!.replaceChildren());
  if (name !== 'vacuum') {
    await expect(page.locator('#chamber')).toBeVisible();
    // The game moves to another stage when this one is not open in the save.
    await expect(page.locator('html')).toHaveClass([/^(?!.*(valley|disc|stars|deep|abyss))/, /valley/, /disc/, /stars/, /deep/, /abyss/][Number(name.at(-1)) - 1]!);
    expect(await page.evaluate((ids) => ids.filter((id) => {
      const button = document.getElementById(id)!;
      // Not unlocked in this save.
      if (button.closest('[style*="none"]')) return false;
      button.scrollIntoView({ block: 'center' });
      const { left, top, width, height } = button.getBoundingClientRect();
      return !button.contains(document.elementFromPoint(left + width / 2, top + height / 2));
    }), CONTROLS), 'out of reach').toEqual([]);
    await page.evaluate(() => scrollTo(0, 0));
  }
  const problems: string[] = [];
  for (const tab of TABS) {
    if (!(await page.locator(`#${tab}TabBtn`).isVisible())) continue;
    await press(page, `#${tab}TabBtn`);
    await page.waitForTimeout(120);
    await page.screenshot({ path: `test-results/look/${name}-${tab}.png` });
    problems.push(...(await unreadable(page)).map((problem) => `${tab}: ${problem}`));
    if (name === 'vacuum' && tab === 'inflation') {
      await page.locator('#inflationLoadouts').click();
      await expect(page.locator('#loadoutsEdit')).toBeVisible();
      problems.push(...(await unreadable(page)).map((problem) => `loadouts: ${problem}`));
      await page.locator('#inflationLoadouts').click();
      await press(page, '#inflationSubtabBtnMilestones');
      await expect(page.locator('#inflationMilestones')).toBeVisible();
      problems.push(...(await unreadable(page)).map((problem) => `inflation milestones: ${problem}`));
    }
  }
  if (name === 'vacuum') {
    await press(page, '#stageTabBtn', '#stageSubtabBtnAdvanced');
    await expect(page.locator('#challenge2')).toHaveText('Vacuum information');
    await page.locator('#challenge1').hover();
    await expect(page.locator('#challengeRewards')).toBeVisible();
    problems.push(...(await unreadable(page)).map((problem) => `challenges: ${problem}`));
  }
  expect([...new Set(problems)]).toEqual([]);
  if (name !== 'vacuum') await upgrades(page, name);
}

/** The upgrades are beside the scene, or under it here, and really buy. */
async function upgrades(page: Page, name: string): Promise<void> {
  // Those saves are in true vacuum, where the other stages need the tab.
  await expect(page.locator('#upgradeTabBtn')).toBeVisible({ visible: name === 'stage6' || name.startsWith('vacuum') });
  // Pressing a tab twice turns to its next page, when it has one.
  await press(page, '#stageTabBtn', '#stageSubtabBtnStructures');
  await page.getByRole('button', { name: 'Upgrades' }).first().click();
  const list = page.locator('#chamberUpgrades');
  await expect(list).toBeVisible();
  await expect(page.locator('#buildings')).toBeHidden();
  await page.screenshot({ path: `test-results/look/${name}-upgrades.png`, fullPage: true });
  expect(await unreadable(page)).toEqual([]);
  const buy = list.locator('.ready .buy').first();
  const before = await buy.getAttribute('aria-label');
  await buy.click();
  await expect(list.locator(`[aria-label="${before}"]`)).toHaveCount(0);
}

/** What cannot be read, or reached, on the page as it is. */
const unreadable = (page: Page): Promise<string[]> => page.evaluate(() => {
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
});
