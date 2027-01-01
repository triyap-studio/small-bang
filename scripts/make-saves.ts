import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { MINUTE, buyEverything, decode, encode, open, raw, serve } from '../e2e/helpers.ts';
import { original } from './original.ts';

type Save = ReturnType<typeof decode>;
const have = (save: Save, stage: number, index: number, amount: string): void => {
  const building = save.buildings[stage][index];
  building.current = building.total = building.trueTotal = amount;
};
const fill = (list: number[], value: number): void => { list.fill(value); };

/** Where each save starts from: a new game with these values changed, as the developer mode of the original does. */
const RECIPES: Record<string, { minutes: number; stages?: number[]; change: (save: Save) => void }> = {
  new: { minutes: 0, change() {} },
  stage1: { minutes: 2, change(save) { save.progress.main = 2; fill(save.upgrades[1], 1); have(save, 1, 0, '1e30'); have(save, 1, 3, '2e21'); } },
  stage2: { minutes: 2, change(save) { save.stage.current = save.stage.active = 2; save.stage.resets = 1; save.progress.main = 3; have(save, 2, 0, '1e12'); have(save, 2, 1, '1e14'); } },
  stage3: { minutes: 2, change(save) { save.stage.current = save.stage.active = 3; save.stage.resets = 2; save.progress.main = 5; save.accretion.rank = 1; have(save, 3, 0, '1e12'); } },
  stage4: { minutes: 2, change(save) { save.stage.current = save.stage.active = 4; save.stage.resets = 3; save.progress.main = 7; have(save, 4, 0, '1e25'); } },
  stage5: {
    minutes: 2,
    change(save) {
      save.stage.current = save.stage.active = 5; save.stage.resets = 8; save.progress.main = 14;
      save.strange[0].current = save.strange[0].total = 500;
      save.strangeness[5][3] = 1;
      save.collapse.mass = save.collapse.highest = 1e6; save.collapse.stars = [1e5, 1e4, 1e3];
      for (let i = 1; i <= 26; i++) save.elements[i] = 1;
      have(save, 4, 0, '1e60');
      save.upgrades[5][3] = 1; save.researchesExtra[5][0] = 1; save.milestones[5][1] = 8; save.milestones[2][0] = save.milestones[3][0] = 7;
      have(save, 5, 3, '22'); save.buildings[5][3].true = 22;
    },
  },
  vacuum: {
    minutes: 20, stages: [1, 2, 3, 4, 5],
    change(save) {
      save.inflation.vacuum = true; save.inflation.falseDone = true; save.stage.resets = 20; save.progress.main = 20;
      save.strange[0].current = save.strange[0].total = 1e5; save.verses[0].total = 1;
      save.strangeness[5][3] = 1;
      save.accretion.rank = 6; save.collapse.mass = save.collapse.highest = 50; save.collapse.stars = [20, 5, 1];
      save.vaporization.clouds = 1e6; have(save, 1, 0, '1e60'); have(save, 2, 0, '1e20'); have(save, 4, 0, '1e40');
    },
  },
  stage6: {
    minutes: 2,
    change(save) {
      save.inflation.vacuum = true; save.inflation.falseDone = true; save.stage.active = 6; save.stage.resets = 20; save.progress.main = 22;
      save.verses[0].true[0] = save.verses[0].total = save.verses[0].current = 6; save.tree[0][4] = 1;
      save.strangeness[6][3] = 1; save.upgrades[6][0] = 1;
      have(save, 6, 0, '1e20');
    },
  },
};

const game = await serve(await original());
const browser = await chromium.launch({ args: ['--mute-audio'] });
const wanted = process.argv.slice(2);
for (const [name, { minutes, stages = [], change }] of Object.entries(RECIPES)) {
  if (wanted.length > 0 && !wanted.includes(name)) continue;
  const first = await browser.newPage();
  await open(first, game.url);
  const save = decode(await raw(first));
  await first.close();
  change(save);
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error(`${name}: ${error.message}`));
  await open(page, game.url, encode(save));
  await buyEverything(page, ...stages);
  await page.clock.runFor(minutes * MINUTE);
  const made = await raw(page);
  writeFileSync(new URL(`../e2e/saves/${name}.txt`, import.meta.url), made);
  const after = decode(made);
  const stage = after.stage.active as number;
  const text = await page.evaluate(() => ['reset0Button', 'reset1Button'].map((id) => document.getElementById(id)!.textContent));
  console.log(name, JSON.stringify({ stage, buttons: text, have: after.buildings[stage].map((one: Save) => [one.current, one.true]), upgrades: after.upgrades[stage], researches: after.researches[stage], extra: after.researchesExtra[stage], discharge: after.discharge, rank: after.accretion.rank, clouds: after.vaporization.clouds, mass: after.collapse, dark: after.darkness, main: after.progress.main }));
  await page.close();
}
await browser.close();
await game.close();
