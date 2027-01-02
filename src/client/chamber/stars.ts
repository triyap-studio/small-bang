/** What is in the sky and how it changes. No page, no clock and no game here: all comes from outside. */

import type { Affects } from './upgrades.ts';
import { NARROW, scale, size10, type Point, type Size } from './world.ts';

/** What the sky knows of the game. */
export interface StarReading {
  /** Brown dwarfs, Main sequence, Red supergiants, Blue hypergiants, and Quasi-stars in true vacuum. */
  made: number[];
  /** Red giants, Neutron stars, Black holes. */
  remnants: number[];
  mass: number;
  /** Stardust a second. */
  rate: number;
  /** Red giants are White dwarfs now. */
  white: boolean;
}
/** 0 to 3: stars, as in `made`. 4 to 6: remnants. 7: Quasi-stars, the last ones in `made`. */
export type Kind = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
/** `x` and `y`: parts of the picture. `seen` and `hot` go from 0 to 1, and `falls` too once it is over 0. */
export interface Star { kind: Kind; index: number; x: number; y: number; r: number; seen: number; hot: number; leaves: boolean; falls: number }
/** `done` goes from 0 to 1. */
export interface Ring { x: number; y: number; r: number; done: number }
/** A grain of Stardust on its way from `from` to the counter. */
export interface Mote { from: Point; bend: number; done: number }

const KINDS = [0, 1, 2, 3, 4, 5, 6, 7] as const;
const QUASI = 7;
const isStar = (kind: Kind): boolean => kind < 4 || kind === QUASI;
/** Which of `made` it is. */
const kindOf = (made: number): Kind => (made === 4 ? QUASI : made) as Kind;
const MOST = [44, 22, 6, 4, 6, 5, 3, 3] as const;
const MOST_NARROW = [26, 13, 4, 3, 4, 3, 2, 2] as const;
/** In pixels of the widest scene: the smallest, and how much more the largest has. */
const SIZES = [[2.2, 1.4], [4, 2.4], [14, 6], [10, 3], [8, 2.5], [3, 0.8], [9, 4], [20, 5]] as const;
const MOST_MOTES = 40;
const MOST_RINGS = 12;
/** Grains a second. */
const THICKEST = 16;
const THICKEST_SLOW = 5;
/** In seconds. */
const FALL_LASTS = 0.7;
const RING_LASTS = 1.1;
const MOTE_LASTS = 1.8;
const APART = 1;
const AWAY = 1;
const APPEARS = 2.2;
const FADES = 1.4;

/** Exactly as many as there are, then fewer and fewer. */
export function shown(count: number, kind: Kind, narrow: boolean): number {
  const most = (narrow ? MOST_NARROW : MOST)[kind];
  const few = Math.min(3, most);
  return Math.min(most, count > few ? Math.floor(few + (kind < 2 ? 14 : 3) * (size10(count) - size10(few))) : Math.max(0, Math.floor(count) || 0));
}
/** Where each kind starts in the same row of places, so that no two share one. */
const FIRST = [0, 44, 66, 72, 76, 82, 87, 90] as const;
/** Spread out, always the same, under the numbers and Collapse. */
export function spot(kind: Kind, index: number): Point {
  const at = index + 1 + FIRST[kind];
  return [0.05 + 0.9 * (at * 0.7549 % 1), 0.4 + 0.52 * (at * 0.5698 % 1)];
}
export const motesMade = (rate: number, slow: boolean): number => rate > 0 ? Math.min(slow ? THICKEST_SLOW : THICKEST, 1 + size10(rate) * 0.9) : 0;

export class Stars {
  /** Reduced motion. */
  calm = false;
  /** This device cannot follow. */
  slow = false;
  time = 0;
  stars: Star[] = [];
  rings: Ring[] = [];
  motes: Mote[] = [];
  #random: () => number;
  #before: StarReading | null = null;
  #boosted: Affects | null = null;
  #narrow = false;
  #collapsed = -Infinity;
  #next = 0;

  constructor(random: () => number) { this.#random = random; }

  /** The player bought an upgrade: to call before the next step. */
  boost(affects: Affects): void { this.#boosted = affects; }

  step(seconds: number, now: StarReading, size: Size): void {
    const before = this.#before;
    const boosted = this.#boosted;
    this.#before = now;
    this.#boosted = null;
    this.#narrow = size.width < NARROW;
    // Nobody was looking: whatever was going on is over.
    if (!before || seconds > AWAY) {
      this.stars = [];
      this.rings = [];
      this.motes = [];
      this.#collapsed = -Infinity;
      this.#populate(now, true);
      return;
    }
    this.time += seconds;

    const gained = now.mass > before.mass || now.remnants.some((count, i) => count > before.remnants[i]!);
    if (now.made.some((made, i) => made < (before.made[i] ?? 0))) { if (gained) this.#collapse(); }
    else now.made.forEach((made, i) => { if (made > (before.made[i] ?? 0)) this.#made(made, kindOf(i)); });
    if (boosted) this.#boost(boosted);

    // What remains appears once the stars are gone.
    if (this.time - this.#collapsed >= FALL_LASTS) this.#populate(now, false);
    const rate = this.calm ? 0 : motesMade(now.rate, this.slow);
    if (rate) {
      this.#next = Math.max(this.#next, this.time - 0.05);
      while (this.time >= this.#next) { this.#next += (0.5 + this.#random()) / rate; this.#leave(size); }
    }
    this.#move(seconds, size);
  }

  /** As many as the game says. */
  #populate(now: StarReading, settled: boolean): void {
    for (const kind of KINDS) {
      const count = shown(kind === QUASI ? now.made[4] ?? 0 : kind < 4 ? now.made[kind]! : now.remnants[kind - 4]!, kind, this.#narrow);
      const there = this.stars.filter((star) => star.kind === kind && !star.leaves && !star.falls);
      for (const star of there) if (star.index >= count) star.leaves = true;
      const taken = new Set(there.map(({ index }) => index));
      for (let index = 0; index < count; index++) {
        if (taken.has(index)) continue;
        const [x, y] = spot(kind, index);
        const [least, more] = SIZES[kind];
        this.stars.push({ kind, index, x, y, r: least + more * (index * 0.618 % 1), seen: settled ? 1 : 0, hot: settled ? 0 : 1, leaves: false, falls: 0 });
      }
    }
    // The large ones behind.
    this.stars.sort((a, b) => b.r - a.r);
  }

  /** One of those already there shines when this one is not shown. */
  #made(made: number, kind: Kind): void {
    const there = this.stars.filter((star) => star.kind === kind && !star.leaves && !star.falls);
    if (shown(made, kind, this.#narrow) > there.length) return;
    const one = there[Math.floor(this.#random() * there.length)];
    if (one && one.hot === 0) one.hot = 1;
  }

  #boost(affects: Affects): void {
    const kind = (['brown', 'sequence', 'supergiant', 'hypergiant', 'giant', 'neutron', 'hole', 'quasi'] as Affects[]).indexOf(affects);
    for (const star of this.stars) if (star.kind === kind || ((affects === 'stars' || affects === 'all') && isStar(star.kind) && star.index < 6)) star.hot = Math.max(star.hot, 0.9);
  }

  /** Every star falls in on itself. Never twice in a second. */
  #collapse(): void {
    const again = this.time - this.#collapsed < APART;
    for (const star of this.stars) {
      if (!isStar(star.kind)) continue;
      if (this.calm || again) star.leaves = true;
      else star.falls = Math.max(star.falls, 0.001);
    }
    if (!this.calm && !again) this.#collapsed = this.time;
  }

  #leave({ width, height }: Size): void {
    const lit = this.stars.filter(({ kind, falls }) => isStar(kind) && !falls);
    const from = lit[Math.floor(this.#random() * lit.length)];
    if (from && this.motes.length < MOST_MOTES) this.motes.push({ from: [from.x * width, from.y * height], bend: this.#random() - 0.5, done: 0 });
  }

  #move(seconds: number, size: Size): void {
    const older = (lasts: number) => (one: { done: number }): boolean => (one.done += seconds / lasts) < 1;
    this.rings = this.rings.filter(older(RING_LASTS));
    this.motes = this.motes.filter(older(MOTE_LASTS));
    this.stars = this.stars.filter((star) => {
      star.hot = Math.max(0, star.hot - seconds * 0.8);
      star.seen = Math.max(0, Math.min(1, star.seen + seconds * (star.leaves ? -FADES : APPEARS)));
      if (!star.falls) return star.seen > 0 || !star.leaves;
      star.falls += seconds / FALL_LASTS;
      if (star.falls < 1) return true;
      if (star.kind > 0 && this.rings.length < MOST_RINGS) this.rings.push({ x: star.x * size.width, y: star.y * size.height, r: star.r * 2.5 * scale(size), done: 0 });
      return false;
    });
  }
}
