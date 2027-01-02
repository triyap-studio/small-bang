/** What is in the disc and how it changes. No page, no clock and no game here: all comes from outside. */

import type { Affects } from './upgrades.ts';
import { NARROW, scale, size10, type Point, type Size } from './world.ts';

/** What the disc knows of the game. `made`: Cosmic dust, Planetesimals, Protoplanets, Satellites, and Subsatellites in true vacuum. */
export interface DustReading {
  rank: number;
  /** From 0 to 1, up to the next Rank. */
  progress: number;
  made: number[];
  magma: boolean;
  atmosphere: boolean;
  rings: boolean;
}
/** `r`: how far from the centre, 1 is the rim. `to`: where it flies to, 0 once there. `seen` and `hot` go from 0 to 1. */
export interface Grain { r: number; angle: number; high: number; size: number; fall: number; to: number; seen: number; hot: number; leaves: boolean; rushes: boolean }
/** One made structure. `kind`: its place in `made`. */
export interface Body { kind: 1 | 2 | 3 | 4; index: number; r: number; angle: number; seen: number; hot: number; leaves: boolean; rushes: boolean }
/** A grain that reached the centre. */
export interface Hit { angle: number; done: number }

/** Of the body at each Rank, for the widest scene. The last one is never reached. */
const SIZES = [64, 9, 17, 29, 43, 60, 76, 86, 94];
export const LAST_LOOK = SIZES.length - 2;
const MOST_GRAINS = 260;
const MOST_GRAINS_SLOW = 100;
const MOST_HITS = 24;
/** Grains that are there before the first is made. */
const FIRST_GRAINS = 14;
/** Grains over the limit, for what was just made. */
const MORE_GRAINS = 30;
const MOST = [0, 22, 5, 8, 8] as const;
const KINDS = [1, 2, 3, 4] as const;
const WORLDS = [0.52, 0.76, 0.95, 0.64, 0.86];
/** In seconds. */
export const RING_LASTS = 1;
const APART = 1;
const AWAY = 1;
const FALL_LASTS = 0.8;
/** How fast what comes appears, and what leaves fades, in parts a second. */
const APPEARS = 2;
const FADES = 1.2;

const look = (rank: number): number => Math.max(0, Math.min(LAST_LOOK, Math.floor(rank) || 0));
/** Of the body in the middle, in pixels of the widest scene. */
export function radius(rank: number, progress: number): number {
  const at = look(rank);
  return SIZES[at]! + (SIZES[at + 1]! - SIZES[at]!) * 0.6 * (at === 0 ? 0 : Math.max(0, Math.min(1, progress || 0)));
}
/** Where the disc is, and how far its rim. */
export function disc({ width, height }: Size): { x: number; y: number; wide: number; high: number } {
  const narrow = width < NARROW;
  return { x: width * 0.5, y: height * (narrow ? 0.63 : 0.6), wide: Math.min(width * 0.47, 430), high: height * (narrow ? 0.27 : 0.3) };
}
/** Exactly as many as made, then fewer and fewer. */
export const shown = (made: number, kind: Body['kind']): number =>
  Math.min(MOST[kind], made > 3 ? Math.floor(3 + 8 * (size10(made) - size10(3))) : Math.max(0, Math.floor(made) || 0));
export const grainsShown = ({ rank, made }: DustReading, slow: boolean): number =>
  rank < 1 ? 0 : Math.min(slow ? MOST_GRAINS_SLOW : MOST_GRAINS, Math.floor(FIRST_GRAINS + 85 * size10(made[0]!)));

/** How fast something turns, in radians a second. */
const turning = (r: number): number => 0.16 * Math.max(r, 0.15) ** -1.5;

export class Dust {
  /** Reduced motion. */
  calm = false;
  /** This device cannot follow. */
  slow = false;
  time = 0;
  grains: Grain[] = [];
  bodies: Body[] = [];
  hits: Hit[] = [];
  /** Of the body in the middle, in pixels of the widest scene. */
  size = 0;
  /** What it looks like, as a Rank; what it was; and how far between both, from 0 to 1. */
  look = 0;
  was = 0;
  changed = 1;
  /** When the last ring left the body. */
  rang = -Infinity;
  #random: () => number;
  #before: DustReading | null = null;
  #boosted: Affects | null = null;
  #gathered = -Infinity;

  constructor(random: () => number) { this.#random = random; }

  /** The player bought an upgrade: to call before the next step. */
  boost(affects: Affects): void { this.#boosted = affects; }

  step(seconds: number, now: DustReading, size: Size): void {
    const before = this.#before;
    const boosted = this.#boosted;
    this.#before = now;
    this.#boosted = null;
    // Nobody was looking: whatever was going on is over.
    if (!before || seconds > AWAY) return this.#settle(now);
    this.time += seconds;

    if (now.rank > before.rank) this.#rank(before.rank);
    else now.made.forEach((made, kind) => { if (made > (before.made[kind] ?? 0)) this.#made(kind, made); });
    if (boosted) this.#boost(boosted);

    const falling = this.time - this.#gathered < FALL_LASTS;
    if (!falling) {
      if (this.look !== look(now.rank)) { this.was = this.look; this.look = look(now.rank); this.changed = 0; }
      this.changed = Math.min(1, this.changed + seconds * 1.6);
      this.size += (radius(now.rank, now.progress) - this.size) * Math.min(1, seconds * 2.5);
      this.#populate(now, seconds);
    }
    this.#move(seconds, this.size * scale(size) / disc(size).wide);
  }

  #settle(now: DustReading): void {
    this.look = this.was = look(now.rank);
    this.changed = 1;
    this.size = radius(now.rank, now.progress);
    this.rang = this.#gathered = -Infinity;
    this.hits = [];
    this.grains = [];
    for (let i = grainsShown(now, this.slow); i > 0; i--) this.#grain({ r: 0.16 + 0.84 * Math.sqrt(this.#random()), seen: 1 });
    this.bodies = [];
    for (const kind of KINDS) for (let index = shown(now.made[kind] ?? 0, kind); index > 0; index--) this.#body(kind, index - 1, 1);
  }

  #grain(over: Partial<Grain>): void {
    const random = this.#random;
    this.grains.push({
      r: 0.84 + random() * 0.18, angle: random() * Math.PI * 2, high: (random() - 0.5) * 2, size: 0.9 + random() * 1.3, fall: 0.03 + random() * 0.05,
      to: 0, seen: 0, hot: 0, leaves: false, rushes: false, ...over,
    });
  }

  #body(kind: Body['kind'], index: number, seen: number): void {
    const r = kind === 1 ? 0.4 + 0.56 * (index * 0.618 % 1) : kind === 2 ? WORLDS[index]! : 0;
    this.bodies.push({ kind, index, r, angle: index * 2.4 + kind, seen, hot: seen ? 0 : 1, leaves: false, rushes: false });
  }

  /** As many as the game says, a few at a time. */
  #populate(now: DustReading, seconds: number): void {
    const staying = this.grains.filter(({ leaves }) => !leaves);
    const most = grainsShown(now, this.slow);
    for (let i = Math.min(most - staying.length, Math.ceil(most * seconds * 0.8)); i > 0; i--) this.#grain(this.calm ? { r: 0.16 + 0.84 * Math.sqrt(this.#random()) } : {});
    // What was just made may stay until it has fallen.
    const over = staying.filter(({ hot, to }) => !hot && !to);
    for (let i = over.length - most; i > 0; i--) over[i - 1]!.leaves = true;
    for (const kind of KINDS) {
      const count = shown(now.made[kind] ?? 0, kind);
      const there = this.bodies.filter((body) => body.kind === kind && !body.leaves);
      for (const body of there) if (body.index >= count) body.leaves = true;
      for (let index = 0; index < count; index++) if (!there.some((body) => body.index === index)) this.#body(kind, index, 0);
    }
  }

  #made(kind: number, made: number): void {
    if (kind === 0) return this.#spark(4);
    // One of those already there shines when this one is not shown.
    const there = this.bodies.filter((body) => body.kind === kind && !body.leaves);
    if (shown(made, kind as Body['kind']) > there.length) return;
    const one = there[Math.floor(this.#random() * there.length)];
    if (one && one.hot === 0) one.hot = 1;
  }

  #spark(many: number): void {
    for (let i = many; i > 0 && this.grains.length < (this.slow ? MOST_GRAINS_SLOW : MOST_GRAINS) + MORE_GRAINS; i--) this.#grain({ hot: 1, fall: 0.12 + this.#random() * 0.08 });
  }

  #boost(affects: Affects): void {
    if (affects === 'dust' || affects === 'all') this.#spark(8);
    if (affects === 'rank') this.#ring();
    const kind = (['planetesimal', 'protoplanet', 'satellite', 'subsatellite'] as Affects[]).indexOf(affects) + 1;
    for (const body of this.bodies) if (kind ? body.kind === kind : affects === 'all') body.hot = 1;
  }

  #ring(): void { if (this.time - this.rang >= APART) this.rang = this.time; }

  /** Everything falls in and makes the body larger; the first one breaks it instead. Never twice in a second. */
  #rank(before: number): void {
    const again = this.time - this.#gathered < APART;
    if (this.calm || again) {
      for (const one of [...this.grains, ...this.bodies]) one.leaves = true;
      return;
    }
    if (before < 1) {
      for (let i = this.slow ? 50 : 130; i > 0; i--) this.#grain({ r: 0.08 + this.#random() * 0.08, to: 0.3 + this.#random() * 0.7, seen: 1 });
      this.#ring();
      return;
    }
    this.#gathered = this.time;
    for (const grain of this.grains) Object.assign(grain, { rushes: true, to: 0 });
    // Moons go with their world.
    for (const body of this.bodies) body[body.kind >= 3 ? 'leaves' : 'rushes'] = true;
  }

  /** `edge`: the surface of the body in the middle, as a distance from the centre. */
  #move(seconds: number, edge: number): void {
    const turn = this.calm ? 0 : seconds;
    const fading = (one: { seen: number; hot: number; leaves: boolean }): boolean => {
      one.seen = Math.max(0, Math.min(1, one.seen + seconds * (one.leaves ? -FADES : APPEARS)));
      one.hot = Math.max(0, one.hot - seconds * 0.7);
      return one.seen > 0 || !one.leaves;
    };
    // The closer, the faster.
    const rushing = (r: number): number => r - turn * (0.5 + 1.6 * (1.1 - r));
    this.grains = this.grains.filter((grain) => {
      grain.angle += turning(grain.r) * turn;
      if (grain.rushes) grain.r = rushing(grain.r);
      else if (grain.to) {
        grain.r += (grain.to - grain.r) * Math.min(1, turn * 2);
        if (grain.to - grain.r < 0.02) grain.to = 0;
      } else grain.r -= grain.fall * turn;
      if (grain.to || grain.r > edge * 0.85) return fading(grain);
      if (this.hits.length < MOST_HITS) this.hits.push({ angle: grain.angle, done: 0 });
      return false;
    });
    let arrived = false;
    this.bodies = this.bodies.filter((body) => {
      body.angle += (body.kind === 4 ? 2.6 - body.index * 0.1 : body.kind === 3 ? 1.1 - body.index * 0.06 : turning(body.r) * 0.7) * turn;
      if (body.rushes) {
        body.r = rushing(body.r);
        if (body.r <= edge * 0.6) { arrived = true; return false; }
      }
      return fading(body);
    });
    if (arrived) this.#ring();
    this.hits = this.hits.filter((hit) => (hit.done += seconds / 0.5) < 1);
  }
}

/** Where something is on the picture. In front of the body when `near` is over 0. */
export function place(size: Size, r: number, angle: number): { at: Point; near: number } {
  const { x, y, wide, high } = disc(size);
  return { at: [x + Math.cos(angle) * r * wide, y + Math.sin(angle) * r * high], near: Math.sin(angle) };
}
