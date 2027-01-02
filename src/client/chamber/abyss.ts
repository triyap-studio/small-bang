/** What is in the abyss and how it changes. No page, no clock and no game here: all comes from outside. */

import type { Affects } from './upgrades.ts';
import { NARROW, size10, type Point, type Size } from './world.ts';

/** What the abyss knows of the game. */
export interface AbyssReading {
  /** Dark matter, Dark energy and Dark fluid. */
  matter: number;
  energy: number;
  fluid: number;
  universes: number;
  planets: number;
  multiverses: number;
}
/** 0: Universe, 1: Dark planet. */
export type Kind = 0 | 1;
/** `x` and `y`: parts of the picture. `seen` and `hot` go from 0 to 1, and `sinks` too once it is over 0. */
export interface Body { kind: Kind; index: number; x: number; y: number; r: number; seen: number; hot: number; leaves: boolean; sinks: number }

const KINDS = [0, 1] as const;
const MOST = [8, 15] as const;
const MOST_NARROW = [5, 9] as const;
/** In pixels of the widest scene: the smallest, and how much more the largest has. */
const SIZES = [[30, 24], [7, 8]] as const;
/** Universes are wide: each has its own place, the first ones in the middle. */
const PLACES: readonly Point[] = [[0.5, 0.58], [0.24, 0.66], [0.77, 0.67], [0.1, 0.48], [0.91, 0.5], [0.37, 0.83], [0.64, 0.84], [0.64, 0.44]];
const MOST_THREADS = 34;
const MOST_THREADS_SLOW = 14;
const MOST_SPECKS = 60;
const MOST_SPECKS_SLOW = 24;
const MOST_FAR = 4;
/** In seconds. */
const SINK_LASTS = 0.9;
const WALL_LASTS = 1.8;
const APART = 3;
const AWAY = 1;
const APPEARS = 1.4;
const FADES = 1.4;

/** Exactly as many as there are, then fewer and fewer. */
export function shown(count: number, kind: Kind, narrow: boolean): number {
  const most = (narrow ? MOST_NARROW : MOST)[kind];
  return Math.min(most, count > 3 ? Math.floor(3 + 6 * (size10(count) - size10(3))) : Math.max(0, Math.floor(count) || 0));
}
/** Spread out, always the same, under the numbers and Nucleation. */
export function spot(kind: Kind, index: number): Point {
  if (kind === 0) return PLACES[index]!;
  const at = index + 9;
  return [0.06 + 0.88 * (at * 0.7549 % 1), 0.44 + 0.46 * (at * 0.5698 % 1)];
}
export const threads = (matter: number, slow: boolean): number => Math.min(slow ? MOST_THREADS_SLOW : MOST_THREADS, Math.floor(size10(matter) * 1.7) || 0);
export const specks = (energy: number, slow: boolean): number => Math.min(slow ? MOST_SPECKS_SLOW : MOST_SPECKS, Math.floor(size10(energy) * 16) || 0);
/** How high the tide is, from 0 to 1. */
export const tide = (fluid: number): number => Math.min(1, size10(fluid) / 6 || 0);

export class Abyss {
  /** Reduced motion. */
  calm = false;
  /** This device cannot follow. */
  slow = false;
  time = 0;
  bodies: Body[] = [];
  /** These follow what the game says, little by little. */
  threads = 0;
  specks = 0;
  tide = 0;
  far = 0;
  #random: () => number;
  #before: AbyssReading | null = null;
  #boosted: Affects | null = null;
  #narrow = false;
  #sank = -Infinity;

  constructor(random: () => number) { this.#random = random; }

  /** Over 0 and up to 1 while planets sink, else 0. */
  get sinking(): number { const done = (this.time - this.#sank) / SINK_LASTS; return done < 1 ? Math.max(done, 0.001) : 0; }
  /** How far the wall of the new bubble is, from 0 to 1: 0 when there is none. */
  get wall(): number { const done = (this.time - this.#sank - SINK_LASTS) / WALL_LASTS; return done > 0 && done < 1 ? done : 0; }

  /** The player bought an upgrade: to call before the next step. */
  boost(affects: Affects): void { this.#boosted = affects; }

  step(seconds: number, now: AbyssReading, size: Size): void {
    const before = this.#before;
    const boosted = this.#boosted;
    this.#before = now;
    this.#boosted = null;
    this.#narrow = size.width < NARROW;
    const goals = [threads(now.matter, this.slow), specks(now.energy, this.slow), tide(now.fluid), Math.min(MOST_FAR, Math.floor(now.multiverses) || 0)] as const;
    // Nobody was looking: whatever was going on is over.
    if (!before || seconds > AWAY) {
      this.bodies = [];
      this.#sank = -Infinity;
      [this.threads, this.specks, this.tide, this.far] = goals;
      this.#populate(now, true);
      return;
    }
    this.time += seconds;
    if (now.fluid > before.fluid) this.#nucleate();
    if (now.planets > before.planets) this.#made(now.planets);
    if (boosted) this.#boost(boosted);
    if (!this.sinking) this.#populate(now, false);
    const near = (from: number, to: number, most: number): number => from + Math.sign(to - from) * Math.min(Math.abs(to - from), seconds * most);
    this.threads = near(this.threads, goals[0], 8);
    this.specks = near(this.specks, goals[1], 40);
    this.tide = near(this.tide, goals[2], 0.15);
    this.far = near(this.far, goals[3], 0.7);
    this.#move(seconds);
  }

  /** As many as the game says. */
  #populate(now: AbyssReading, settled: boolean): void {
    for (const kind of KINDS) {
      const count = shown([now.universes, now.planets][kind]!, kind, this.#narrow);
      const there = this.bodies.filter((body) => body.kind === kind && !body.leaves && !body.sinks);
      for (const body of there) if (body.index >= count) body.leaves = true;
      const taken = new Set(there.map(({ index }) => index));
      for (let index = 0; index < count; index++) {
        if (taken.has(index)) continue;
        const [x, y] = spot(kind, index);
        const [least, more] = SIZES[kind];
        this.bodies.push({ kind, index, x, y, r: least + more * (index * 0.618 % 1), seen: settled ? 1 : 0, hot: settled ? 0 : 1, leaves: false, sinks: 0 });
      }
    }
    // Planets in front of Universes.
    this.bodies.sort((a, b) => a.kind - b.kind);
  }

  /** One of those already there shines when this one is not shown. */
  #made(count: number): void {
    const there = this.bodies.filter((body) => body.kind === 1 && !body.leaves && !body.sinks);
    if (shown(count, 1, this.#narrow) > there.length) return;
    const one = there[Math.floor(this.#random() * there.length)];
    if (one && one.hot === 0) one.hot = 1;
  }

  #boost(affects: Affects): void {
    const kind = (['universe', 'planet'] as Affects[]).indexOf(affects);
    for (const body of this.bodies) if (body.kind === kind || affects === 'all') body.hot = Math.max(body.hot, 0.9);
  }

  /** Planets sink into one place, where a bubble opens. An auto can do this many times a second: then they only fade. */
  #nucleate(): void {
    const again = this.calm || this.time - this.#sank < APART;
    for (const body of this.bodies) if (body.kind === 1) {
      if (again) body.leaves = true;
      else body.sinks = Math.max(body.sinks, 0.001);
    }
    if (!again) this.#sank = this.time;
  }

  #move(seconds: number): void {
    this.bodies = this.bodies.filter((body) => {
      body.hot = Math.max(0, body.hot - seconds * 0.8);
      body.seen = Math.max(0, Math.min(1, body.seen + seconds * (body.leaves ? -FADES : APPEARS)));
      if (!body.sinks) return body.seen > 0 || !body.leaves;
      return (body.sinks += seconds / SINK_LASTS) < 1;
    });
  }
}
