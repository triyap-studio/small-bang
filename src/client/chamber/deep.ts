/** What is in the deep field and how it changes. No page, no clock and no game here: all comes from outside. */

import type { Affects } from './upgrades.ts';
import { NARROW, size10, type Point, type Size } from './world.ts';

/** What the field knows of the game. */
export interface DeepReading {
  /** Nebulas and Star clusters, with those not made by hand. */
  nebulas: number;
  clusters: number;
  /** All Galaxies, then those a Merge has not taken yet. */
  galaxies: number;
  selfMade: number;
  /** Of Interstellar. */
  stars: number;
}
/** 0: Nebula, 1: Star cluster, 2: Galaxy. */
export type Kind = 0 | 1 | 2;
/** `x` and `y`: parts of the picture. `seen` and `hot` go from 0 to 1, and `falls` too once it is over 0. */
export interface Body { kind: Kind; index: number; x: number; y: number; r: number; seen: number; hot: number; leaves: boolean; falls: number }
/** A star on its way out of a cloud. */
export interface Spark { x: number; y: number; angle: number; done: number }

const KINDS = [0, 1, 2] as const;
const MOST = [8, 9, 13] as const;
const MOST_NARROW = [5, 6, 8] as const;
/** In pixels of the widest scene: the smallest, and how much more the largest has. */
const SIZES = [[66, 36], [13, 7], [40, 24]] as const;
/** Where each kind starts in the same row of places, so that no two share one. */
const FIRST = [0, 8, 17] as const;
const MOST_POINTS = 170;
const MOST_POINTS_SLOW = 70;
const MOST_SPARKS = 24;
/** Sparks a second. */
const THICKEST = 8;
/** In seconds. */
const FALL_LASTS = 0.9;
const LEAN_LASTS = 1.6;
const SPARK_LASTS = 2.6;
const APART = 1;
const AWAY = 1;
const APPEARS = 1.6;
const FADES = 1.4;

/** Exactly as many as there are, then fewer and fewer. */
export function shown(count: number, kind: Kind, narrow: boolean): number {
  const most = (narrow ? MOST_NARROW : MOST)[kind];
  return Math.min(most, count > 3 ? Math.floor(3 + 6 * (size10(count) - size10(3))) : Math.max(0, Math.floor(count) || 0));
}
/** Spread out, always the same, under the numbers and Merge. */
export function spot(kind: Kind, index: number): Point {
  const at = index + 1 + FIRST[kind];
  return [0.07 + 0.86 * (at * 0.7549 % 1), 0.42 + 0.46 * (at * 0.5698 % 1)];
}
export const points = (stars: number, slow: boolean): number => Math.min(slow ? MOST_POINTS_SLOW : MOST_POINTS, Math.floor(size10(stars) * 14));

export class Deep {
  /** Reduced motion. */
  calm = false;
  /** This device cannot follow. */
  slow = false;
  time = 0;
  bodies: Body[] = [];
  sparks: Spark[] = [];
  /** Where everything falls, while it does. */
  centre: Point = [0.5, 0.6];
  /** Points to draw: follows the stars. */
  points = 0;
  #random: () => number;
  #before: DeepReading | null = null;
  #boosted: Affects | null = null;
  #narrow = false;
  #fell = -Infinity;
  #leant = -Infinity;
  #next = 0;

  constructor(random: () => number) { this.#random = random; }

  /** Over 0 and up to 1: how far everything has fallen. 0 when nothing does. */
  get falling(): number { const done = (this.time - this.#fell) / FALL_LASTS; return done < 1 ? Math.max(done, 0.001) : 0; }
  /** From 0 to 1 and back: how close Galaxies lean. */
  get leaning(): number { const done = (this.time - this.#leant) / LEAN_LASTS; return done < 1 ? Math.sin(done * Math.PI) : 0; }

  /** The player bought an upgrade: to call before the next step. */
  boost(affects: Affects): void { this.#boosted = affects; }

  step(seconds: number, now: DeepReading, size: Size): void {
    const before = this.#before;
    const boosted = this.#boosted;
    this.#before = now;
    this.#boosted = null;
    this.#narrow = size.width < NARROW;
    const goal = points(now.stars, this.slow);
    // Nobody was looking: whatever was going on is over.
    if (!before || seconds > AWAY) {
      this.bodies = [];
      this.sparks = [];
      this.#fell = this.#leant = -Infinity;
      this.points = goal;
      this.#populate(now, true);
      return;
    }
    const fell = this.falling > 0;
    this.time += seconds;
    // The stars went into the new Galaxy: others come one by one.
    if (fell && !this.falling) this.points = 0;

    if (now.galaxies > before.galaxies) this.#fall(now.galaxies);
    else if (now.selfMade < before.selfMade && now.galaxies >= before.galaxies && !this.calm) this.#leant = this.time;
    if (now.nebulas > before.nebulas) this.#made(now.nebulas, 0);
    if (now.clusters > before.clusters) this.#made(now.clusters, 1);
    if (boosted) this.#boost(boosted);

    // The new Galaxy lights up once all has fallen in.
    if (!this.falling) {
      this.#populate(now, false);
      this.points += Math.sign(goal - this.points) * Math.min(Math.abs(goal - this.points), seconds * 90);
    }
    this.#leave(seconds);
    this.#move(seconds);
  }

  /** As many as the game says. */
  #populate(now: DeepReading, settled: boolean): void {
    for (const kind of KINDS) {
      const count = shown([now.nebulas, now.clusters, now.galaxies][kind]!, kind, this.#narrow);
      const there = this.bodies.filter((body) => body.kind === kind && !body.leaves && !body.falls);
      for (const body of there) if (body.index >= count) body.leaves = true;
      const taken = new Set(there.map(({ index }) => index));
      for (let index = 0; index < count; index++) {
        if (taken.has(index)) continue;
        const [x, y] = spot(kind, index);
        const [least, more] = SIZES[kind];
        this.bodies.push({ kind, index, x, y, r: least + more * (index * 0.618 % 1), seen: settled ? 1 : 0, hot: settled ? 0 : 1, leaves: false, falls: 0 });
      }
    }
    // Clouds behind, Galaxies in front.
    this.bodies.sort((a, b) => a.kind - b.kind);
  }

  /** One of those already there shines when this one is not shown. */
  #made(count: number, kind: Kind): void {
    const there = this.bodies.filter((body) => body.kind === kind && !body.leaves && !body.falls);
    if (shown(count, kind, this.#narrow) > there.length) return;
    const one = there[Math.floor(this.#random() * there.length)];
    if (one && one.hot === 0) one.hot = 1;
  }

  #boost(affects: Affects): void {
    const kind = (['nebula', 'cluster', 'galaxy'] as Affects[]).indexOf(affects);
    for (const body of this.bodies) if (body.kind === kind || affects === 'all') body.hot = Math.max(body.hot, 0.9);
  }

  /** All but Galaxies spiral into the place of the new one. Never twice in a second. */
  #fall(galaxies: number): void {
    const again = this.time - this.#fell < APART;
    const index = shown(galaxies, 2, this.#narrow) - 1;
    for (const body of this.bodies) {
      if (body.kind === 2) { if (body.index === index && !body.leaves) body.hot = 1; }
      else if (this.calm || again) body.leaves = true;
      else body.falls = Math.max(body.falls, 0.001);
    }
    this.sparks = [];
    if (this.calm || again) return;
    this.centre = spot(2, Math.max(0, index));
    this.#fell = this.time;
  }

  /** Stars leave the clouds. */
  #leave(seconds: number): void {
    const clouds = this.bodies.filter(({ kind, falls, leaves }) => kind === 0 && !falls && !leaves);
    if (this.calm || !clouds.length) return;
    this.#next -= seconds;
    if (this.#next > 0) return;
    this.#next = (0.5 + this.#random()) / (Math.min(THICKEST, 1 + clouds.length) * (this.slow ? 0.4 : 1));
    const { x, y } = clouds[Math.floor(this.#random() * clouds.length)]!;
    if (this.sparks.length < MOST_SPARKS) this.sparks.push({ x, y, angle: this.#random() * Math.PI * 2, done: 0 });
  }

  #move(seconds: number): void {
    this.sparks = this.sparks.filter((spark) => (spark.done += seconds / SPARK_LASTS) < 1);
    this.bodies = this.bodies.filter((body) => {
      body.hot = Math.max(0, body.hot - seconds * 0.8);
      body.seen = Math.max(0, Math.min(1, body.seen + seconds * (body.leaves ? -FADES : APPEARS)));
      if (!body.falls) return body.seen > 0 || !body.leaves;
      return (body.falls += seconds / FALL_LASTS) < 1;
    });
  }
}
