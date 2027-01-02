/** What is in the valley and how it changes. No page, no clock and no game here: all comes from outside. */

import type { Affects } from './upgrades.ts';
import { NARROW, size10, type Point, type Size } from './world.ts';

/** What the valley knows of the game. `made`: Drops, Puddles, Ponds, Lakes, Seas, and Oceans in true vacuum. */
export interface WaterReading {
  made: number[];
  drops: number;
  clouds: number;
  /** Level of Rain Clouds. */
  rain: number;
  /** Ponds add Puddles, Lakes add Ponds: water runs between them. */
  stream: boolean;
  river: boolean;
  /** Moles come from Microworld, not from Drops. */
  vacuum?: boolean;
}
/** A hollow of the ground, as parts of the width and height. `made`: which structure fills it, `after`: from how many of them. */
export interface Hollow { made: 1 | 2 | 3 | 4; after: number; from: number; to: number; depth: number }
export interface Drop { x: number; y: number; speed: number; thick: number }
/** `done` goes from 0 to 1 for all of these. */
export interface Ripple { x: number; y: number; wet: boolean; done: number }
export interface Mole { x: number; y: number; angle: number; done: number }
export interface Vapour { x: number; y: number; to: number; sway: number; lasts: number; done: number }

export const HOLLOWS: Hollow[] = [
  { made: 1, after: 0, from: 0.025, to: 0.085, depth: 0.022 },
  { made: 1, after: 3, from: 0.115, to: 0.165, depth: 0.018 },
  { made: 1, after: 6, from: 0.195, to: 0.26, depth: 0.026 },
  { made: 2, after: 0, from: 0.3, to: 0.385, depth: 0.062 },
  { made: 2, after: 6, from: 0.425, to: 0.525, depth: 0.08 },
  { made: 3, after: 0, from: 0.565, to: 0.735, depth: 0.15 },
  { made: 4, after: 0, from: 0.785, to: 1.06, depth: 0.245 },
];
const MOST_DROPS = 60;
const MOST_MOLES = 26;
const MOST_RIPPLES = 60;
const MOST_VAPOUR = 220;
const MOST_CLOUDS = 8;
const MOST_CLOUDS_NARROW = 5;
/** Drops a second. */
const HEAVIEST = 52;
const HEAVIEST_SLOW = 14;
/** In seconds. */
export const SWELL_LASTS = 1;
const APART = 1;
const AWAY = 1;
/** Late in the game Clouds come by themselves: less than this at once is not a Vaporization. */
const MUCH = 1.05;
const OCEANS = 5;

const bumps = (x: number): number => Math.sin(x * 9.1) * 0.5 + Math.sin(x * 23.7 + 1) * 0.3 + Math.sin(x * 51 + 2) * 0.2;
const slope = (x: number): number => 0.6 + 0.13 * x ** 1.3 + bumps(x) * 0.008;
/** Top of the water when full, as a part of the height. */
const rim = ({ from, to }: Hollow): number => Math.max(slope(from), slope(Math.min(to, 1)));

/** Height of the ground at `x`, both as parts of the valley. Down is more. */
export function ground(x: number): number {
  const hollow = HOLLOWS.find(({ from, to }) => x >= from && x <= to);
  if (!hollow) return slope(x);
  const across = (x - hollow.from) / (hollow.to - hollow.from);
  // The sea goes on past the edge: no other side.
  const deep = hollow.made === 4 ? Math.sin(Math.min(across / 0.55, 1) * Math.PI / 2) ** 0.8 : Math.sin(Math.min(1, across) * Math.PI) ** 0.8;
  return slope(x) + hollow.depth * deep * (1 + bumps(x * 3) * 0.05);
}
/** Top of the water in a hollow filled at `level`. */
export const surface = (hollow: Hollow, level: number): number => rim(hollow) + 0.004 + hollow.depth * (1 - level) * 0.9;

/** How full a hollow is, from 0 to 1. Dry until its structure is made. */
export function level({ made: which, after }: Hollow, made: number[]): number {
  const more = made[which]! - after;
  if (!(more > 0)) return 0;
  const [first, each] = ([[0.55, 0.16], [0.4, 0.26], [0.3, 0.35], [0.3, 0.35]] as const)[which - 1]!;
  return Math.min(0.97, first + each * size10(more));
}

/** How high the sea is on the horizon, from 0 to 1. Each Ocean counts: they are few. */
export const horizon = (made: number[]): number => made[5]! > 0 ? Math.min(1, 0.3 + size10(made[5]!) * 0.55) : 0;

export const cloudsShown = (clouds: number, narrow: boolean): number =>
  clouds > 0 ? Math.min(narrow ? MOST_CLOUDS_NARROW : MOST_CLOUDS, 1 + size10(clouds) * 0.62) : 0;
/** Under the numbers and Vaporization. */
export const cloudHeight = (index: number, narrow: boolean): number => (narrow ? 0.44 : 0.4) + (index * 0.37 % 1) * 0.07 - index % 3 * 0.02;

/** Drops that fall each second. */
export function rainfall({ made, drops, clouds, rain }: WaterReading, slow: boolean): number {
  if (!(drops > 0)) return 0;
  return Math.min(slow ? HEAVIEST_SLOW : HEAVIEST, 1 + size10(made[0]!) * 3 + size10(made[1]!) * 4 + rain * 9 + (clouds > 0 ? 4 : 0));
}

export class Water {
  /** Reduced motion. */
  calm = false;
  /** This device cannot follow. */
  slow = false;
  time = 0;
  /** One for each hollow. */
  levels = HOLLOWS.map(() => 0);
  /** The sea on the horizon, and when it last got an Ocean. */
  ocean = 0;
  rolled = -Infinity;
  /** How many are shown: the last one may be half there. */
  clouds = 0;
  drops: Drop[] = [];
  ripples: Ripple[] = [];
  moles: Mole[] = [];
  vapour: Vapour[] = [];
  /** When each hollow last got something new, in the valley's time. */
  readonly swelled = new Map<number, number>();
  /** When the clouds last got something new. */
  puffed = -Infinity;
  #random: () => number;
  #before: WaterReading | null = null;
  #boosted: Affects | null = null;
  #next = 0;
  #risen = -Infinity;

  constructor(random: () => number) { this.#random = random; }

  /** The player bought an upgrade: to call before the next step. */
  boost(affects: Affects): void { this.#boosted = affects; }

  step(seconds: number, now: WaterReading, size: Size): void {
    const before = this.#before;
    const boosted = this.#boosted;
    this.#before = now;
    this.#boosted = null;
    const narrow = size.width < NARROW;
    const target = HOLLOWS.map((hollow) => level(hollow, now.made));
    const clouds = cloudsShown(now.clouds, narrow);
    // Nobody was looking: whatever was going on is over.
    if (!before || seconds > AWAY) {
      this.levels = target;
      this.clouds = clouds;
      this.ocean = horizon(now.made);
      this.drops = [];
      this.ripples = [];
      this.moles = [];
      this.vapour = [];
      this.swelled.clear();
      return;
    }
    this.time += seconds;

    if (now.made.some((made, i) => made < before.made[i]!)) { if (now.clouds > before.clouds * MUCH) this.#rise(size); }
    else now.made.forEach((made, i) => { if (made > before.made[i]!) this.#made(i, size); });
    if (boosted) this.#boost(boosted, size);

    this.levels = this.levels.map((was, i) => was + (target[i]! - was) * Math.min(1, seconds * (target[i]! < was ? 1.5 : 2.4)));
    this.ocean += (horizon(now.made) - this.ocean) * Math.min(1, seconds * 1.5);
    this.clouds += (clouds - this.clouds) * Math.min(1, seconds * 1.2);
    if (Math.abs(clouds - this.clouds) < 0.01) this.clouds = clouds;

    const rate = rainfall(now, this.slow);
    if (rate) {
      this.#next = Math.max(this.#next, this.time - 0.05);
      while (this.time >= this.#next) { this.#next += (0.5 + this.#random()) / rate; this.#fall(size, null, false); }
    }
    this.#move(seconds, now.vacuum ? Infinity : rate, size);
  }

  /** Where a drop at `x` stops, and whether it is water. In pixels. */
  lands(x: number, { width, height }: Size): { y: number; wet: boolean } {
    const at = x / width;
    const i = HOLLOWS.findIndex(({ from, to }) => at >= from && at <= to);
    const dry = ground(at);
    if (i < 0 || this.levels[i]! < 0.03) return { y: dry * height, wet: false };
    const top = surface(HOLLOWS[i]!, this.levels[i]!);
    return { y: Math.min(top, dry) * height, wet: top < dry };
  }

  #made(which: number, size: Size): void {
    if (which === 0) { for (let i = 0; i < 4; i++) this.#fall(size, null, true); return; }
    this.#swell(which);
    for (const hollow of HOLLOWS) if (hollow.made === which) for (let i = 0; i < 3; i++) this.#fall(size, hollow, true);
  }

  #boost(affects: Affects, size: Size): void {
    if (affects === 'drop' || affects === 'all') for (let i = 0; i < 4; i++) this.#fall(size, null, true);
    if (affects === 'ocean' || affects === 'all') this.#swell(OCEANS);
    if (affects === 'clouds') this.puffed = this.time;
    const which = (['puddle', 'pond', 'lake', 'sea'] as Affects[]).indexOf(affects) + 1;
    if (which) this.#swell(which);
    if (affects === 'all') for (const each of [1, 2, 3, 4]) this.#swell(each);
  }

  #swell(which: number): void {
    if (which === OCEANS && this.time - this.rolled >= SWELL_LASTS) this.rolled = this.time;
    HOLLOWS.forEach(({ made }, i) => { if (made === which && this.time - (this.swelled.get(i) ?? -Infinity) >= SWELL_LASTS) this.swelled.set(i, this.time); });
  }

  /** From the clouds, or from the sky. Without movement it is only a ring on the water. */
  #fall({ width, height }: Size, over: Hollow | null, big: boolean): void {
    const random = this.#random;
    const [from, to] = over ? [over.from + 0.01, Math.min(1, over.to) - 0.01] : [0.02, 0.99];
    const x = (from + (to - from) * random()) * width;
    if (this.calm) { this.#splash(x, { width, height }); return; }
    if (this.drops.length >= MOST_DROPS) return;
    const top = this.clouds >= 1 ? cloudHeight(0, width < NARROW) * height + 12 : -10 - random() * 30;
    this.drops.push({ x, y: top, speed: height * (0.5 + random() * 0.2), thick: big ? 2.5 : 1.5 + random() * 0.7 });
  }

  #splash(x: number, size: Size): { y: number; wet: boolean } {
    const landed = this.lands(x, size);
    if (this.ripples.length < MOST_RIPPLES && (landed.wet || !this.calm)) this.ripples.push({ x, ...landed, done: 0 });
    return landed;
  }

  /** All the water goes up. Never twice in a second. */
  #rise({ width, height }: Size): void {
    if (this.calm || this.time - this.#risen < APART) return;
    this.#risen = this.time;
    this.puffed = this.time + 1.2;
    this.drops = [];
    const random = this.#random;
    HOLLOWS.forEach((hollow, i) => {
      const wide = Math.min(1, hollow.to) - hollow.from;
      for (let j = this.levels[i]! * wide * width * 0.55 * (1 + hollow.made * 0.15) * (this.slow ? 0.4 : 1); j > 0 && this.vapour.length < MOST_VAPOUR; j--) {
        this.vapour.push({
          x: (hollow.from + wide * random()) * width, y: surface(hollow, this.levels[i]!) * height + 4,
          to: random() * width, sway: random() * 6, lasts: 1.2 + random() * 0.8, done: -random() * 0.5,
        });
      }
    });
  }

  #move(seconds: number, rate: number, size: Size): void {
    this.drops = this.drops.filter((drop) => {
      drop.speed += size.height * 1.1 * seconds;
      drop.y += drop.speed * seconds;
      if (drop.y < this.lands(drop.x, size).y) return true;
      const { y } = this.#splash(drop.x, size);
      if (rate < Infinity && this.moles.length < MOST_MOLES && this.#random() < 2 / Math.max(3, rate)) this.moles.push({ x: drop.x, y, angle: this.#random() * 6, done: 0 });
      return false;
    });
    const older = (lasts: number) => (one: { done: number }): boolean => (one.done += seconds / lasts) < 1;
    this.ripples = this.ripples.filter(older(0.6));
    this.moles = this.moles.filter(older(1.5));
    this.vapour = this.vapour.filter((one) => older(one.lasts)(one));
  }
}

/** The ground as a line, in pixels, from left to right. */
export const outline = ({ width, height }: Size): Point[] =>
  Array.from({ length: Math.floor(width / 2) + 3 }, (_, i): Point => [i * 2, ground(i * 2 / width) * height]);
