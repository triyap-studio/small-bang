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
async function look(page: Page, away: boolean, asks = true): Promise<void> {
  const answered = asks && page.waitForResponse((res) => res.url().includes('/api/game'));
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

for (const word of ['delete', 'clear']) {
  test(`a game erased with "${word}" stays erased`, async ({ page }) => {
    await startWith(page, played(6));
    await signIn(page, someone());
    await enter(page);
    await expect.poll(() => online(page).then((save) => save?.buildings[1][1].true)).toBe(6);
    await page.locator('#settingsTabBtn').click();
    await page.locator('#saveConsole').click();
    await page.locator('#alertInput').fill(word);
    const again = page.waitForEvent('load');
    await press(page, '#alertConfirm');
    await again;
    await enter(page);
    expect(await owned(page)).toBe(0);
    await page.waitForTimeout(5500);
    await look(page, true);
    await expect.poll(() => online(page).then((save) => save?.buildings[1][1].true)).toBe(0);
    await page.reload();
    await enter(page);
    expect(await owned(page)).toBe(0);
    await page.locator('#settingsTabBtn').click();
    await expect(page.getByText('Games set aside')).toBeVisible();
  });
}

test('the first slot erased from another one stays erased', async ({ page }) => {
  await startWith(page, played(6));
  await signIn(page, someone());
  await enter(page);
  await expect.poll(() => online(page).then((save) => save?.buildings[1][1].true)).toBe(6);
  await page.evaluate((save) => localStorage.setItem('fundamentalSave3', save), played(7));
  await page.goto('/?slot=3');
  await enter(page);
  await page.locator('#settingsTabBtn').click();
  await page.locator('#saveConsole').click();
  await page.locator('#alertInput').fill('slot delete 0');
  await press(page, '#alertConfirm');
  await expect.poll(() => stored(page)).toBeNull();
  // Without a last save: from now on the original would write this game in the first slot.
  await page.evaluate(() => { Storage.prototype.setItem = () => {}; });
  await page.goto('/?slot=0');
  await enter(page);
  expect(await owned(page)).toBe(0);
});

test('a game of the account that cannot start can be erased for good', async ({ page }) => {
  const name = someone();
  await startWith(page, played(6));
  await signIn(page, name);
  await enter(page);
  await expect.poll(() => online(page).then((save) => save?.buildings[1][1].true)).toBe(6);
  await page.goto('/source.txt');
  await page.evaluate((save) => localStorage.setItem('fundamentalSave', save), played(5, (save) => { save.upgrades = null; }));
  await page.goto('/');
  await expect(page.locator('#deleteError')).toBeVisible();
  await press(page, '#alertConfirm');
  const again = page.waitForEvent('load');
  await press(page, '#deleteError');
  await press(page, '#alertConfirm');
  await again;
  await enter(page);
  expect(await owned(page)).toBe(0);
});

test('a server that never answers does not keep the game closed', async ({ page }) => {
  await page.route('**/api/me', () => {});
  await page.goto('/source.txt');
  await page.evaluate((save) => localStorage.setItem('fundamentalSave', save), played(4));
  const before = Date.now();
  await page.goto('/');
  await ready(page);
  expect(Date.now() - before).toBeLessThan(4000);
  await enter(page);
  expect(await owned(page)).toBe(4);
});

test('another save slot is neither sent nor written over', async ({ page, browser }) => {
  const name = someone();
  await startWith(page, played(4));
  await signIn(page, name);
  await enter(page);
  await expect.poll(() => online(page).then((save) => save?.buildings[1][1].true)).toBe(4);
  await page.evaluate((save) => localStorage.setItem('fundamentalSave3', save), played(7));
  await page.goto('/?slot=3');
  await enter(page);
  expect(decode((await press(page, '#save'), await stored(page, 'fundamentalSave3'))!).buildings[1][1].true).toBe(7);

  const other = await device(browser);
  await startWith(other);
  await signIn(other, name);
  await enter(other);
  await expect(async () => { await press(other, '#building1Btn'); expect(await owned(other)).toBeGreaterThan(4); }).toPass();
  const more = await owned(other);
  await look(other, true);

  // Nothing new in the first slot: nothing to send.
  await look(page, true, false);
  await look(page, false);
  await expect.poll(() => storedCount(page)).toBe(more);
  expect((await online(page))!.buildings[1][1].true).toBe(more);
  await press(page, '#save');
  expect(decode((await stored(page, 'fundamentalSave3'))!).buildings[1][1].true).toBe(7);
  await page.locator('#settingsTabBtn').click();
  await expect(page.getByText('You are playing save slot 3.')).toBeVisible();
});

test('a damaged save is shown by the original, and never sent', async ({ page }) => {
  const name = someone();
  await startWith(page);
  await signIn(page, name);
  // The new game was sent: this account is emptied of it by playing as someone else.
  const puts: string[] = [];
  page.on('request', (request) => { if (request.method() === 'PUT') puts.push(request.url()); });
  await page.context().clearCookies();
  await page.goto('/source.txt');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('fundamentalSave', 'damaged'); });
  await page.goto('/');
  await expect(page.locator('#exportError')).toBeVisible();
  expect(await stored(page)).toBe('damaged');
  await page.goto('/auth/login');
  await page.getByLabel('Triyap nickname').fill(someone());
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('#exportError')).toBeVisible();
  expect([await stored(page), puts]).toEqual(['damaged', []]);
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

test('time away counts once, whichever device comes back first', async ({ page, browser }) => {
  const name = someone();
  await startWith(page, played(4));
  await signIn(page, name);
  await enter(page);
  await look(page, true);
  // An hour went by since then, for the server too.
  await page.goto('/source.txt');
  await page.evaluate(async (hour) => {
    const link = JSON.parse(localStorage.getItem('smallbang.cloud')!);
    const text = localStorage.getItem('fundamentalSave')!;
    const res = await fetch('/api/game', { method: 'PUT', body: JSON.stringify({ base: link.rev, id: 'a'.repeat(32), device: link.device, ago: hour, text }) });
    localStorage.setItem('smallbang.cloud', JSON.stringify({ ...link, rev: (await res.json()).rev, dirty: false }));
    const game = JSON.parse(atob(text));
    game.time.updated -= hour;
    localStorage.setItem('fundamentalSave', btoa(JSON.stringify(game)));
  }, HOUR);

  const other = await device(browser);
  await startWith(other);
  await signIn(other, name);
  await expect(other.locator('#alertText')).toContainText(/1:00:\d\d|1 hour|60 minutes|01:00/);
  await press(other, '#alertConfirm');
  await enter(other);
  const then = (await saved(other)).time.online as number;
  expect(then).toBeGreaterThanOrEqual(HOUR);
  await look(other, true);

  await page.goto('/');
  await enter(page);
  const now = (await saved(page)).time.online as number;
  expect(now - then).toBeGreaterThanOrEqual(0);
  expect(now - then).toBeLessThan(60_000);
});

test('one tab at a time', async ({ page }) => {
  await startWith(page, played(4));
  const second = await page.context().newPage();
  await second.goto('/');
  await expect(second.getByText('Already open in another tab')).toBeVisible();
  await page.close();
  await second.getByRole('button', { name: 'Play here' }).click();
  await enter(second);
  expect(await owned(second)).toBe(4);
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

test('a sign-in that fails says so, and the game goes on', async ({ page }) => {
  await page.goto('/?sign_in=failed');
  await enter(page);
  await page.locator('#settingsTabBtn').click();
  await expect(page.getByText('Sign-in did not work. Try again.')).toBeVisible();
  expect(page.url()).not.toContain('sign_in');
});
