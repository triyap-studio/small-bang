import { mount, unmount } from 'svelte';
import { bridge, type Moment } from '../../../Source_TS/Bridge.ts';
import { global, player } from '../../../Source_TS/Player.ts';
import { globalSave } from '../../../Source_TS/Special.ts';
import { checkTab } from '../../../Source_TS/Check.ts';
import { switchTab } from '../../../Source_TS/Update.ts';
import type { Heard } from '../lib/sound.svelte.ts';
import Upgrades from '../ui/Upgrades.svelte';
import { openBubbles } from './bubbles.ts';
import { openDark } from './dark.ts';
import { openDisc } from './disc.ts';
import { openField } from './field.ts';
import type { Scene } from './scene.ts';
import { Shop } from './shop.svelte.ts';
import { fitsBeside } from './upgrades.ts';
import { openSky } from './sky.ts';
import { openValley } from './valley.ts';

/** In ms, for one picture: above the first this device cannot follow, under the second it can again. */
const SLOW = 24;
const FAST = 18;
const AVERAGE_OF = 60;
const SHARPEST = 2;
/** In ms, between two looks at what can be bought. */
const LOOK = 100;

export interface Chamber {
  /** The game has just refreshed what is on screen. */
  refreshed(): void;
  /** Something happened in the game. */
  told(moment: Moment): void;
  /** What a moment sounds like: making something has one sound for each structure, while the chamber is on screen. */
  named(moment: Moment): Heard;
  /** From 0 to 1, or null when nothing charges. */
  charge(): number | null;
}

/** The stages that have a scene, then those that have one in true vacuum so far. */
type Staged = 1 | 2 | 3 | 4 | 5 | 6;
const IN_VACUUM: readonly number[] = [1, 2, 3, 4, 6];
const stageHere = (): Staged | null => {
  const { active } = player.stage;
  return (player.inflation.vacuum ? IN_VACUUM.includes(active) : active >= 1) ? active as Staged : null;
};
const isShown = (): boolean => stageHere() !== null && global.tabs.current === 'stage' && global.tabs.stage.current === 'Structures';
const isStopped = (): boolean => global.paused || global.offline.active;

/** Adds the chamber to the page. Null when this browser cannot draw: the original panel then stays as it is. */
export function openChamber(): Chamber | null {
  const canvas = document.createElement('canvas');
  // The screen, then what each scene keeps from one picture to the next.
  const contexts = [canvas, ...[1, 2, 3, 4, 5, 6].map(() => document.createElement('canvas'))].map((each) => each.getContext('2d'));
  const [screen, trails, valley, space, nebula, field, abyss] = contexts;
  if (!screen || !trails || !valley || !space || !nebula || !field || !abyss) return null;

  // All of it is said elsewhere on the page, for those who cannot see it.
  const section = document.createElement('section');
  section.id = 'chamber';
  section.ariaHidden = 'true';
  section.append(canvas);
  document.getElementById('stageSubtabStructures')!.prepend(section);

  const root = document.documentElement;
  const scenes: Record<Staged, Scene> = { 1: openBubbles(screen, trails, section), 2: openValley(screen, valley, section), 3: openDisc(screen, space, section), 4: openSky(screen, nebula, section), 5: openField(screen, field, section), 6: openDark(screen, abyss, section) };
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = (): void => { for (const scene of Object.values(scenes)) scene.calm = still.matches; };
  calm();
  still.addEventListener('change', calm);
  /** The one on screen. */
  let scene: Scene | null = null;

  // The upgrades, beside the chamber or under it. Without them the Upgrade tab keeps its button.
  const shop = new Shop((affects) => scene?.boost(affects));
  let list: ReturnType<typeof mount> | null = null;
  let looked = -Infinity;
  const withoutList = (error?: unknown): void => {
    if (error) console.error(error);
    root.classList.remove('together', 'beside', 'upgrades');
    if (list) void unmount(list);
    list = null;
  };
  const arrange = (): void => {
    if (!list) return;
    try {
      // Late in the game the Elements are in that tab too, unless they have their own. In true vacuum the other stages need it.
      const elements = checkTab('upgrade', 'Elements') && !globalSave.toggles[1];
      root.classList.toggle('together', stageHere() !== null && !elements && !player.inflation.vacuum);
      shop.shown = isShown() && checkTab('upgrade');
      if (shop.shown) shop.update();
      const beside = shop.shown && fitsBeside(innerWidth, parseFloat(getComputedStyle(root).fontSize));
      root.classList.toggle('beside', beside);
      root.classList.toggle('upgrades', shop.shown && !beside && shop.view === 'upgrades');
    } catch (error) { withoutList(error); }
  };
  list = mount(Upgrades, { target: document.getElementById('stageSubtabStructures')!, props: { shop, failed: withoutList, changed: arrange } });
  bridge.hides = (tab) => tab === 'upgrade' && root.classList.contains('together');
  addEventListener('resize', arrange);

  const size = { width: 0, height: 0 };
  let frame = 0;
  let last: number | null = null;
  let times: number[] = [];
  let broken = false;

  const resized = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || (width === size.width && height === size.height)) return;
    Object.assign(size, { width, height });
    const sharp = Math.min(devicePixelRatio || 1, SHARPEST);
    for (const context of [screen, trails, valley, space, nebula, field, abyss]) {
      context.canvas.width = Math.round(width * sharp);
      context.canvas.height = Math.round(height * sharp);
      context.setTransform(sharp, 0, 0, sharp, 0, 0);
    }
  });
  resized.observe(canvas);

  const close = (): void => {
    broken = true;
    cancelAnimationFrame(frame);
    resized.disconnect();
    root.classList.remove('chamber', 'vacuum', 'valley', 'disc', 'stars', 'deep', 'abyss', 'chamberDischarge');
    withoutList();
    for (const each of Object.values(scenes)) each.remove();
    section.remove();
  };

  const measure = (ms: number): void => {
    times.push(ms);
    if (times.length < AVERAGE_OF) return;
    const average = times.reduce((sum, time) => sum + time, 0) / times.length;
    times = [];
    if (average <= SLOW && average >= FAST) return;
    for (const each of Object.values(scenes)) each.slow = average > SLOW;
  };

  const show = (time: number): void => {
    frame = 0;
    if (broken || !isShown()) { last = null; return; }
    try {
      const here = scenes[stageHere()!];
      // Nobody was looking at this one until now.
      if (here !== scene) { scene = here; last = null; }
      const seconds = last === null ? Infinity : (time - last) / 1000;
      if (last !== null && seconds < 1) measure(time - last);
      last = time;
      scene.show(seconds, size);
      if (time - looked >= LOOK) { looked = time; arrange(); }
    } catch (error) {
      console.error(error);
      return close();
    }
    if (isStopped()) last = null;
    else frame = requestAnimationFrame(show);
  };

  return {
    refreshed() {
      if (broken) return;
      const shown = isShown();
      root.classList.toggle('chamber', shown);
      root.classList.toggle('vacuum', shown && player.inflation.vacuum);
      root.classList.toggle('valley', shown && stageHere() === 2);
      root.classList.toggle('disc', shown && stageHere() === 3);
      root.classList.toggle('stars', shown && stageHere() === 4);
      root.classList.toggle('deep', shown && stageHere() === 5);
      root.classList.toggle('abyss', shown && stageHere() === 6);
      arrange();
      if (bridge.hides(global.tabs.current)) return switchTab('stage');
      if (shown && !frame) frame = requestAnimationFrame(show);
    },
    told(moment) {
      if (frame) scene?.told(moment);
    },
    named(moment) {
      return moment === 'made' && frame && scene ? scene.made() : moment;
    },
    charge: () => scene?.charge() ?? null,
  };
}
