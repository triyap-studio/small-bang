import { expect, test, type Browser, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { HOUR, decode, encode, press, ready, saved } from './helpers.ts';

type Save = ReturnType<typeof decode>;
const someone = (): string => `Lea${Math.random().toString(36).slice(2, 9)}`;
/** A game with `n` of the first structure, last played just now. */
function played(n: number, change: (save: Save) => void = () => {}): string {
  const save = decode(readFileSync(new URL('saves/new.txt', import.meta.url), 'utf8'));
  save.buildings[1][1].true = n;
  save.buildings[1][1].current = save.buildings[1][1].total = save.buildings[1][1].trueTotal = String(n);
  save.time.started = Date.now() - 24 * HOUR;
  save.time.updated = Date.now();
  save.time.online = 130_000;
  change(save);
  return encode(save);
}
/** How many of the first structure the game being played has. */
const owned = async (page: Page): Promise<number> => (await saved(page)).buildings[1][1].true;
const stored = (page: Page, key = 'fundamentalSave') => page.evaluate((name) => localStorage.getItem(name), key);
/** The same, when the page may be loading again. */
const storedCount = (page: Page): Promise<number> => stored(page).then((text) => decode(text!).buildings[1][1].true, () => -1);
/** The game on the server, asked with the cookies of this page. */
const online = (page: Page): Promise<Save | null> => page.evaluate(async () => {
  const kept = await (await fetch(`/api/game?device=${'0'.repeat(32)}`)).json();
  return kept && JSON.parse(atob(kept.text));
});

/** Waits for the game, and accepts the time away it offers. */
async function enter(page: Page): Promise<void> {
  await ready(page);
  const offer = page.locator('#alertText');
  if (await offer.isVisible()) await press(page, '#alertConfirm');
  await expect(page.locator('#offlineMain')).toBeHidden();
}
async function startWith(page: Page, save?: string, key = 'fundamentalSave'): Promise<void> {
  if (save !== undefined) {
    await page.goto('/source.txt');
    await page.evaluate(([name, text]) => localStorage.setItem(name!, text!), [key, save]);
  }
  await page.goto('/');
  await enter(page);
}
async function signIn(page: Page, name: string): Promise<void> {
  await page.locator('#settingsTabBtn').click();
  await page.getByRole('button', { name: 'Sign in with Triyap' }).click();
  await page.getByLabel('Triyap nickname').fill(name);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await ready(page);
}
const device = async (browser: Browser): Promise<Page> => (await browser.newContext()).newPage();

/** As when another tab or app comes in front, or goes. */
async function look(page: Page, away: boolean): Promise<void> {
  const answered = page.waitForResponse((res) => res.url().includes('/api/game'));
  await page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  }, away);
  await answered;
}

test('a game follows its account from one device to the other, and back', async ({ page, browser }) => {
  const problems: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('pageerror', (error) => problems.push(error.message));
  const name = someone();
  await startWith(page, played(4));
  await signIn(page, name);
  await enter(page);
  expect(await owned(page)).toBe(4);
  await page.locator('#settingsTabBtn').click();
  await expect(page.getByText(`Playing as ${name}`)).toBeVisible();
  await page.screenshot({ path: 'test-results/signed-in.png', fullPage: true });
  await look(page, true);

  const other = await device(browser);
  await startWith(other);
  await signIn(other, name);
  await enter(other);
  expect(await owned(other)).toBe(4);
  // Three quarks are left to start with, which buy one more only once they were produced: a real purchase, then.
  await expect(async () => { await press(other, '#building1Btn'); expect(await owned(other)).toBeGreaterThan(4); }).toPass();
  const more = await owned(other);
  await look(other, true);

  await look(page, false);
  await expect.poll(() => storedCount(page)).toBe(more);
  await expect(page.getByRole('dialog', { name: 'Two games' })).toBeHidden();
  expect(problems).toEqual([]);
});

test('two games: one is chosen, the other waits in the settings', async ({ page, browser }) => {
  const name = someone();
  const other = await device(browser);
  await startWith(other, played(9, (save) => { save.time.online = 3_900_000; save.progress.main = 1; }));
  await signIn(other, name);
  await expect.poll(() => online(other).then((save) => save?.buildings[1][1].true)).toBe(9);

  await startWith(page, played(2));
  await signIn(page, name);
  const ask = page.getByRole('dialog', { name: 'Two games, one account' });
  await expect(ask).toContainText('Progress 1, 1 h 5 min played');
  await expect(ask).toContainText('Progress 0, 2 min played');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(ask).toBeVisible();
  await page.screenshot({ path: 'test-results/choose.png' });
  await page.getByRole('button', { name: 'Play the one on your account' }).click();
  await expect(ask).toBeHidden();
  await enter(page);
  expect(await owned(page)).toBe(9);

  await page.locator('#settingsTabBtn').click();
  await expect(page.getByText('Games set aside')).toBeVisible();
  await page.screenshot({ path: 'test-results/aside.png', fullPage: true });
  await page.getByRole('button', { name: 'Play this one' }).click();
  await expect.poll(() => storedCount(page)).toBe(2);
  await enter(page);
  expect(await owned(page)).toBe(2);
  await expect.poll(() => online(page).then((save) => save?.buildings[1][1].true)).toBe(2);
});

test('a game erased stays erased', async ({ page }) => {
  await startWith(page, played(6));
  await signIn(page, someone());
  await enter(page);
  await expect.poll(() => online(page).then((save) => save?.buildings[1][1].true)).toBe(6);
  await page.locator('#settingsTabBtn').click();
  await page.locator('#saveConsole').click();
  await page.locator('#alertInput').fill('delete');
  const again = page.waitForEvent('load');
  await press(page, '#alertConfirm');
  await again;
  await enter(page);
  expect(await owned(page)).toBe(0);
  await look(page, true);
  await expect.poll(() => online(page).then((save) => save?.buildings[1][1].true)).toBe(0);
  await page.reload();
  await enter(page);
  expect(await owned(page)).toBe(0);
  await page.locator('#settingsTabBtn').click();
  await expect(page.getByText('Games set aside')).toBeVisible();
});

test('text in a synced save is never run as code', async ({ page, browser }) => {
  const name = someone();
  const evil = '<img src=x onerror=alert(1)>';
  await startWith(page, played(4, (save) => { save.fileName = evil; }));
  await signIn(page, name);
  await enter(page);
  await expect.poll(() => online(page).then((save) => save?.fileName)).toBe(evil);
  const other = await device(browser);
  let asked = false;
  other.on('dialog', (dialog) => { asked = true; void dialog.dismiss(); });
  await startWith(other, played(2));
  await signIn(other, name);
  await other.getByRole('button', { name: 'Play the one on your account' }).click();
  await expect.poll(() => stored(other).then((text) => decode(text!).fileName, () => '')).toBe(evil);
  await enter(other);
  await other.locator('#settingsTabBtn').click();
  await expect(other.locator('#saveFileNameInput')).toHaveValue(evil);
  expect(asked).toBe(false);
});

test('signing out leaves a new game, and signing in brings the old one back', async ({ page }) => {
  const name = someone();
  await startWith(page, played(6));
  await signIn(page, name);
  await enter(page);
  await page.locator('#settingsTabBtn').click();
  const again = page.waitForEvent('load');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await again;
  await enter(page);
  expect(await owned(page)).toBe(0);
  await signIn(page, name);
  await expect.poll(() => storedCount(page)).toBe(6);
});
