import { mount, unmount } from 'svelte';
import { bridge, type Moment } from '../../../Source_TS/Bridge.ts';
import { global, player } from '../../../Source_TS/Player.ts';
import { globalSave } from '../../../Source_TS/Special.ts';
import { checkTab } from '../../../Source_TS/Check.ts';
import { switchTab } from '../../../Source_TS/Update.ts';
import type { Heard } from '../lib/sound.svelte.ts';
import Upgrades from '../ui/Upgrades.svelte';
import { draw } from './draw.ts';
import { Shop } from './shop.svelte.ts';
import { fitsBeside } from './upgrades.ts';
import { charge, World, type Reading } from './world.ts';

/** In ms, for one picture: above the first this device cannot follow, under the second it can again. */
const SLOW = 24;
const FAST = 18;
const AVERAGE_OF = 60;
const SHARPEST = 2;
const NAMES = ['particle', 'atom', 'molecule'] as const;
/** In ms, between two looks at what can be bought. */
const LOOK = 100;
const AROUND = 2 * Math.PI * 15;

export interface Chamber {
  /** The game has just refreshed what is on screen. */
  refreshed(): void;
  /** Something happened in the game. */
  told(moment: Moment): void;
  /** What a moment sounds like: making something has one sound for each structure, while the chamber is on screen. */
  named(moment: Moment): Heard;
  /** From 0 to 1. */
  charge(): number;
}

/** Microworld's own panel, and only there. */
const isMicroworld = (): boolean => player.stage.active === 1 && !player.inflation.vacuum;
const isShown = (): boolean => isMicroworld() && global.tabs.current === 'stage' && global.tabs.stage.current === 'Structures';
const isStopped = (): boolean => global.paused || global.offline.active;

function read(): Reading {
  const structures = [1, 2, 3].map((i) => player.buildings[1][i as 1 | 2 | 3]);
  return {
    made: structures.map(({ true: made }) => made),
    have: structures.map(({ current }) => current.toNumber()),
    energy: player.discharge.energy,
    next: global.dischargeInfo.next,
    goals: player.discharge.current,
    discharge: player.upgrades[1][5] === 1,
  };
}

/** From 0 to 1, never the game's own `Math.random`. */
function luck(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
}

/** Copies what the original wrote: no number is worked out here. */
function copy(from: string, to: HTMLElement): void {
  const text = document.getElementById(from)!.textContent!;
  if (to.textContent !== text) to.textContent = text;
}

/** Adds the chamber to the page. Null when this browser cannot draw: the original panel then stays as it is. */
export function openChamber(): Chamber | null {
  const canvas = document.createElement('canvas');
  const layer = document.createElement('canvas');
  const screen = canvas.getContext('2d');
  const trails = layer.getContext('2d');
  if (!screen || !trails) return null;

  // All of it is said elsewhere on the page, for those who cannot see it.
  const section = document.createElement('section');
  section.id = 'chamber';
  section.ariaHidden = 'true';
  section.innerHTML = '<p><b></b><span>quarks, +<span></span> a second</span></p>';
  section.prepend(canvas);
  const quarks = section.querySelector('b')!;
  const rate = section.querySelector<HTMLElement>('span > span')!;
  const gauge = document.createElement('div');
  gauge.id = 'chamberEnergy';
  gauge.ariaHidden = 'true';
  gauge.innerHTML = `<svg viewBox="0 0 38 38"><circle cx="19" cy="19" r="15"/><circle cx="19" cy="19" r="15" transform="rotate(-90 19 19)"/></svg><p><b>Discharge</b><span><span></span> Energy</span></p>`;
  const arc = gauge.querySelectorAll('circle')[1]!;
  const energy = gauge.querySelector<HTMLElement>('span > span')!;
  document.getElementById('stageSubtabStructures')!.prepend(section);
  const reset = document.getElementById('reset0Main')!;
  reset.prepend(gauge);

  const root = document.documentElement;
  const world = new World(luck);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  world.calm = still.matches;
  still.addEventListener('change', () => { world.calm = still.matches; });

  // The upgrades, beside the chamber or under it. Without them the Upgrade tab keeps its button.
  const shop = new Shop((affects) => world.boost(affects));
  let list: ReturnType<typeof mount> | null = null;
  let looked = -Infinity;
  const withoutList = (error?: unknown): void => {
    if (error) console.error(error);
    root.classList.remove('microworld', 'beside', 'upgrades');
    if (list) void unmount(list);
    list = null;
  };
  const arrange = (): void => {
    if (!list) return;
    try {
      // Late in the game the Elements are in that tab too, unless they have their own.
      const elements = checkTab('upgrade', 'Elements') && !globalSave.toggles[1];
      root.classList.toggle('microworld', isMicroworld() && !elements);
      shop.shown = isShown() && checkTab('upgrade');
      if (shop.shown) shop.update();
      const beside = shop.shown && fitsBeside(innerWidth, parseFloat(getComputedStyle(root).fontSize));
      root.classList.toggle('beside', beside);
      root.classList.toggle('upgrades', shop.shown && !beside && shop.view === 'upgrades');
    } catch (error) { withoutList(error); }
  };
  list = mount(Upgrades, { target: document.getElementById('stageSubtabStructures')!, props: { shop, failed: withoutList, changed: arrange } });
  bridge.hides = (tab) => tab === 'upgrade' && root.classList.contains('microworld');
  addEventListener('resize', arrange);

  const size = { width: 0, height: 0 };
  let frame = 0;
  let last: number | null = null;
  let times: number[] = [];
  let broken = false;
  /** What was made, as last seen. */
  let made: number[] = [];

  const resized = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || (width === size.width && height === size.height)) return;
    Object.assign(size, { width, height });
    const sharp = Math.min(devicePixelRatio || 1, SHARPEST);
    for (const context of [screen, trails]) {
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
    root.classList.remove('chamber', 'chamberDischarge');
    withoutList();
    section.remove();
    gauge.remove();
  };

  const write = (now: Reading): void => {
    copy('footerStat1Span', quarks);
    copy('building1Prod', rate);
    copy('footerStat2Span', energy);
    const full = charge(now);
    arc.setAttribute('stroke-dasharray', `${full * AROUND} ${AROUND}`);
    reset.classList.toggle('full', full === 1);
    root.classList.toggle('chamberDischarge', now.discharge);
  };

  const measure = (ms: number): void => {
    times.push(ms);
    if (times.length < AVERAGE_OF) return;
    const average = times.reduce((sum, time) => sum + time, 0) / times.length;
    times = [];
    if (average > SLOW) world.slow = true;
    else if (average < FAST) world.slow = false;
  };

  const show = (time: number): void => {
    frame = 0;
    if (broken || !isShown()) { last = null; return; }
    try {
      const now = read();
      const seconds = last === null ? Infinity : (time - last) / 1000;
      if (last !== null && seconds < 1) measure(time - last);
      last = time;
      ({ made } = now);
      if (size.width) {
        world.step(seconds, now, size);
        draw(screen, trails, world, now, size, Math.min(0.05, seconds));
      }
      write(now);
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
      arrange();
      if (bridge.hides(global.tabs.current)) return switchTab('stage');
      if (shown && !frame) frame = requestAnimationFrame(show);
    },
    told(moment) {
      if (moment === 'discharge' && frame) world.discharge();
    },
    named(moment) {
      if (moment !== 'made' || !frame) return moment;
      const before = made;
      ({ made } = read());
      const index = made.findLastIndex((count, i) => count > (before[i] ?? count));
      return NAMES[index] ?? moment;
    },
    charge: () => charge(read()),
  };
}
