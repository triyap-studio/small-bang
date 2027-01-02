import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { original } from '../scripts/original.ts';
import { HOUR, MINUTE, SECOND, START, buyEverything, decode, encode, open, press, ready, saved, serve } from './helpers.ts';

type Save = ReturnType<typeof decode>;
type Play = (page: Page) => Promise<void>;
const prepared = (name: string): string => readFileSync(new URL(`saves/${name}.txt`, import.meta.url), 'utf8');

let first: Awaited<ReturnType<typeof serve>>;
let ours: Awaited<ReturnType<typeof serve>>;
test.beforeAll(async () => {
  first = await serve(await original());
  ours = await serve('dist');
});
test.afterAll(async () => { await first.close(); await ours.close(); });

/** Plays the same thing in the original and in ours, and wants the same save, to the last digit. */
async function same(page: Page, save: string | undefined, play: Play): Promise<Save> {
  const errors: string[] = [];
  const results: Save[] = [];
  for (const game of [first, ours]) {
    const tab = await page.context().newPage();
    tab.on('pageerror', (error) => errors.push(error.message));
    await open(tab, game.url, save);
    await play(tab);
    results.push(await saved(tab));
    await tab.close();
  }
  expect(errors).toEqual([]);
  expect(results[1]).toEqual(results[0]);
  return results[1];
}
/** Answers the game's question if it asks one. */
const accept: Play = async (page) => {
  if (await page.locator('#alertMain').isVisible()) await press(page, '#alertConfirm');
};
const keepBuying = (time: number, ...stages: number[]): Play => async (page) => {
  await buyEverything(page, ...stages);
  await page.clock.runFor(time);
};

test('discharge', async ({ page }) => {
  const end = await same(page, undefined, async (tab) => {
    await buyEverything(tab);
    for (let i = 0; i < 30; i++) {
      await tab.clock.runFor(MINUTE);
      await press(tab, '#reset0Button');
    }
  });
  expect(end.discharge.current).toBeGreaterThanOrEqual(2);
});

test('time away', async ({ page }) => {
  const end = await same(page, undefined, async (tab) => {
    await keepBuying(5 * MINUTE)(tab);
    const before = await saved(tab);
    await tab.clock.pauseAt(START + 5 * MINUTE + 3 * HOUR);
    await tab.reload();
    await ready(tab);
    await expect(tab.locator('#alertText')).toContainText('Offline time');
    await press(tab, '#alertConfirm');
    await tab.clock.runFor(10 * SECOND);
    const after = await saved(tab);
    expect(after.time.online - before.time.online).toBeGreaterThanOrEqual(3 * HOUR);
  });
  expect(end.buildings[1][0].total).not.toBe('3');
});

test('stage reset', async ({ page }) => {
  const end = await same(page, prepared('stage1'), async (tab) => {
    await press(tab, '#reset1Button');
    await accept(tab);
    await keepBuying(2 * MINUTE)(tab);
  });
  expect(end.stage.current).toBe(2);
});

test('all the stages together', async ({ page }) => {
  const end = await same(page, prepared('vacuum'), keepBuying(10 * MINUTE, 1, 2, 3, 4, 5));
  // Submerged needs tritium here, which this save does not have: vaporization covers that stage.
  for (const stage of [1, 3, 4]) expect(end.buildings[stage][1].true, `stage ${stage}`).toBeGreaterThan(0);
});

test('buying Strangeness spends the same quarks and gains the same levels', async ({ page }) => {
  const start = decode(prepared('vacuum'));
  start.strangeness[1][0] = 0;
  start.strange[0].current = start.strange[0].total = 100;
  const end = await same(page, encode(start), async (tab) => {
    await press(tab, '#strangenessTabBtn');
    const upgrade = tab.locator('#strange1Stage1');
    await expect(upgrade).toBeVisible();
    await upgrade.dispatchEvent('mouseenter');
    await expect(tab.locator('#strangenessCost')).toContainText('Strange quarks');
    await press(tab, '#strange1Stage1 > input');
  });
  expect(end.strangeness[1][0]).toBeGreaterThan(0);
  expect(end.strange[0].current).toBeLessThan(100);
});

test('Inflation purchases, refunds and saved loadouts agree with the original', async ({ page }) => {
  const start = decode(prepared('vacuum'));
  start.tree[0].fill(0);
  start.toggles.max[2] = false;
  start.cosmon[0].current = start.cosmon[0].total = 100;
  const end = await same(page, encode(start), async (tab) => {
    await press(tab, '#inflationTabBtn', '#inflationLoadouts');
    const upgrade = tab.locator('#inflation2Tree1');
    await expect(upgrade).toBeVisible();
    await upgrade.dispatchEvent('mouseenter');
    await expect(tab.locator('#inflationCost')).toContainText('Inflatons');
    await press(tab, '#inflation2Tree1 > input');
    const purchased = await saved(tab);
    expect(purchased.tree[0][1]).toBeGreaterThan(0);
    expect(purchased.cosmon[0].current).toBeLessThan(100);

    await tab.locator('#loadoutsName').fill('Test loadout');
    await press(tab, '#loadoutsSave', '#inflationRefund');
    await expect(tab.locator('#alertConfirm')).toBeVisible();
    await accept(tab);
    expect((await saved(tab)).cosmon[0].current).toBe(100);

    await tab.locator('#loadoutsList').getByRole('button', { name: 'Test loadout' }).dispatchEvent('click');
    await press(tab, '#loadoutsLoad');
    await expect(tab.locator('#inflationCost')).toHaveText(/Inflatons|Maxed/);
  });
  expect(end.inflation.loadouts[0]).toEqual(['Test loadout', [1]]);
  expect(end.tree[0][1]).toBe(1);
  expect(end.cosmon[0].current).toBeLessThan(100);
});

test('Void entry, exit and reward previews agree with the original', async ({ page }) => {
  const start = decode(prepared('vacuum'));
  start.toggles.normal[7] = true;
  start.progress.void[1] = 3;
  const rewards: string[] = [];
  const end = await same(page, encode(start), async (tab) => {
    await press(tab, '#stageSubtabBtnAdvanced');
    await tab.locator('#challenge1').dispatchEvent('mouseenter');
    await expect(tab.locator('#voidReward2')).toBeVisible();
    await tab.locator('#voidReward2').dispatchEvent('mouseenter');
    rewards.push(await tab.locator('#challengeRewardsMultiline').innerText());
    await press(tab, '#challenge1');
    expect((await saved(tab)).challenges.active).toBe(0);
    await expect(tab.locator('#challengeTimeLimit')).toContainText('Remaining time');

    await press(tab, '#challenge1');
    await expect(tab.locator('#alertConfirm')).toBeVisible();
    await accept(tab);
  });
  expect(rewards[0]).toContain('Reward:');
  expect(rewards[1]).toBe(rewards[0]);
  expect(end.challenges.active).toBeNull();
});
