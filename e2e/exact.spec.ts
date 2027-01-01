import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { original } from '../scripts/original.ts';
import { HOUR, MINUTE, SECOND, START, buyEverything, decode, open, press, raw, ready, saved, serve } from './helpers.ts';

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

test('start of stage 1', async ({ page }) => {
  const end = await same(page, undefined, keepBuying(10 * MINUTE));
  expect(end.buildings[1][3].true).toBeGreaterThan(10);
});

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

const RESETS: { name: string; save: string; changed: (before: Save, after: Save) => void }[] = [
  { name: 'vaporization', save: 'stage2', changed: (before, after) => expect(after.vaporization.clouds).toBeGreaterThan(before.vaporization.clouds) },
  { name: 'rank', save: 'stage3', changed: (before, after) => expect(after.accretion.rank).toBeGreaterThan(before.accretion.rank) },
  { name: 'collapse', save: 'stage4', changed: (before, after) => expect(after.collapse.mass).toBeGreaterThan(before.collapse.mass) },
  { name: 'merge', save: 'stage5', changed: (before, after) => expect([before.inflation.vacuum, after.inflation.vacuum]).toEqual([false, true]) },
  { name: 'nucleation', save: 'stage6', changed: (before, after) => expect(after.darkness.fluid).toBeGreaterThan(before.darkness.fluid) },
];
for (const { name, save, changed } of RESETS) {
  test(name, async ({ page }) => {
    const end = await same(page, prepared(save), async (tab) => {
      await press(tab, '#reset0Button');
      await accept(tab);
      await keepBuying(2 * MINUTE)(tab);
    });
    changed(decode(prepared(save)), end);
  });
}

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

test('challenge', async ({ page }) => {
  await same(page, prepared('vacuum'), async (tab) => {
    await press(tab, '#challenge1', '#challenge1');
    await accept(tab);
    await keepBuying(MINUTE, 1)(tab);
    expect((await saved(tab)).challenges.active).toBe(0);
    await press(tab, '#exitFooter');
    await accept(tab);
    await tab.clock.runFor(SECOND);
    expect(decode(await raw(tab)).challenges.active).toBeNull();
  });
});
