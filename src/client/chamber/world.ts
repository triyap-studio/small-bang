/** What is in the chamber and how it changes. No page, no clock and no game here: all comes from outside. */

import type { Affects } from './upgrades.ts';

/** What the chamber knows of the game. `made` and `have`: particles, atoms, molecules. */
export interface Reading {
  made: number[];
  have: number[];
  /** Preons and Quarks made, in true vacuum only. */
  under?: number[];
  energy: number;
  /** Energy of the next goal. */
  next: number;
  goals: number;
  /** Whether Discharge is unlocked. */
  discharge: boolean;
}
export interface Size { width: number; height: number }
export type Point = [number, number];
/** A particle curling in. `done` goes from 0 to 1. */
export interface Track { x: number; y: number; r: number; angle: number; turn: number; done: number; lasts: number; cold: boolean; thick: number }
/** On its way to the counter. `done` goes from 0 to 1. */
export interface Quark { x: number; y: number; angle: number; done: number; kind: 0 | 1 | 2 }
/** Branches leave from a point of the path. `age` in seconds. */
export interface Bolt { age: number; path: Point[]; branches: { from: number; path: Point[] }[] }

export const NARROW = 520;
/** In seconds. */
export const BOLT_LASTS = 1.5;
export const SWEEP_LASTS = 0.9;
export const SWELL_LASTS = 0.9;
const MOST_TRACKS = 30;
const MOST_TRACKS_SLOW = 8;
const MOST_QUARKS = 60;
/** Between two great changes, in seconds: never more than one flash a second. */
const APART = 1;
/** A longer step means that nobody was looking. */
const AWAY = 1;

const ATOMS: Point[] = [[0.24, 0.56], [0.5, 0.4], [0.88, 0.48], [0.3, 0.86], [0.58, 0.9], [0.1, 0.8], [0.72, 0.36]];
const MOLECULES: Point[] = [[0.69, 0.64], [0.42, 0.68], [0.86, 0.8]];

/** Amounts can be beyond what a number holds. */
export const size10 = (amount: number): number => Math.log10(Math.min(Math.max(amount, 0), 1e300) + 1);

/** Thousands of structures are a few bodies that grow richer. */
export function bodies(made: number[], narrow: boolean): { atoms: number; molecules: number; orbits: number; shape: 0 | 1 | 2 } {
  const [atoms, molecules] = [size10(made[1]!), size10(made[2]!)];
  return {
    atoms: Math.min(narrow ? 4 : 7, Math.ceil(atoms * 4)),
    molecules: Math.min(narrow ? 2 : 3, Math.ceil(molecules * 1.5)),
    orbits: Math.min(4, 1 + Math.floor(atoms * 1.25)),
    shape: Math.min(2, Math.floor(molecules * 1.05)) as 0 | 1 | 2,
  };
}

/** Grains of Preons, and Quarks by three. In true vacuum there is always something. */
export function beneath(under: number[], narrow: boolean): { preons: number; trios: number } {
  return {
    preons: Math.min(narrow ? 36 : 80, 12 + Math.ceil(size10(under[0]!) * 17)),
    trios: Math.min(narrow ? 6 : 10, Math.ceil(size10(under[1]!) * 3)),
  };
}

/** From 0 to 1. */
export function charge({ energy, next, discharge }: Reading): number {
  if (!discharge) return 0;
  return energy >= next ? 1 : Math.max(0, energy / next);
}

export type Change = 'none' | 'made' | 'sweep';
export function change(before: Reading | null, now: Reading): Change {
  if (!before) return 'none';
  const [old, all] = [before, now].map(({ made, under = [] }) => [...made, ...under]) as [number[], number[]];
  if (all.some((made, i) => made < old[i]!)) return 'sweep';
  return all.some((made, i) => made > old[i]!) ? 'made' : 'none';
}

/** Where a track is when `done`, from its rim to its centre. */
export function along(track: Pick<Track, 'x' | 'y' | 'r' | 'angle' | 'turn'>, done: number): Point {
  const r = track.r * (1 - done) ** 1.25;
  const angle = track.angle + track.turn * done;
  return [track.x + Math.cos(angle) * r, track.y + Math.sin(angle) * r];
}

export const scale = ({ width }: Size): number => Math.max(0.62, Math.min(1, width / 760));

/** A canvas counts opacity to 255: a fade too small for one picture would never end. It is saved up instead. */
const LEAST_FADE = 0.08;
export class Fading {
  #owed = 0;
  /** What to take away now, from 0 to 1, for a fade of `rate` a second. */
  now(seconds: number, rate: number): number {
    this.#owed += seconds * rate;
    if (this.#owed < LEAST_FADE) return 0;
    const due = Math.min(1, this.#owed);
    this.#owed = 0;
    return due;
  }
}

export class World {
  /** Reduced motion. */
  calm = false;
  /** This device cannot follow. */
  slow = false;
  tracks: Track[] = [];
  quarks: Quark[] = [];
  bolt: Bolt | null = null;
  /** Its age in seconds. */
  sweep: number | null = null;
  charge = 0;
  time = 0;
  /** Nobody was looking until now: whatever was drawn before is over. */
  missed = false;
  readonly fading = new Fading();
  /** What the last great change took away, still fading. */
  gone: { made: number[]; under?: number[]; age: number } | null = null;
  /** When each body last swelled, in the world's time: `atom0`, `molecule2`… */
  readonly swelled = new Map<string, number>();
  #random: () => number;
  #before: Reading | null = null;
  #told = false;
  #boosted: Affects | null = null;
  #next = 0;
  #great = -Infinity;

  constructor(random: () => number) { this.#random = random; }

  /** The player set off a discharge: to call before the next step. */
  discharge(): void { this.#told = true; }

  /** The player bought an upgrade: to call before the next step. */
  boost(affects: Affects): void { this.#boosted = affects; }

  step(seconds: number, now: Reading, size: Size): void {
    const before = this.#before;
    const told = this.#told;
    this.#before = now;
    this.#told = false;
    const boosted = this.#boosted;
    this.#boosted = null;
    this.missed = seconds > AWAY;
    if (this.missed) {
      this.bolt = this.sweep = this.gone = null;
      this.tracks = [];
      this.quarks = [];
      return;
    }
    this.time += seconds;

    const what = change(before, now);
    if (told || what === 'sweep') this.#reset(told, before ?? now, size);
    else if (what === 'made') this.#made(before!, now, size);

    if (boosted && !this.bolt) this.#boost(boosted, now, size);

    const target = this.bolt ? 0 : charge(now);
    this.charge += (target - this.charge) * Math.min(1, seconds * 3);
    this.#age(seconds);
    this.#move(seconds);

    const rate = now.have[0]! > 0 ? Math.min(8, 0.8 + size10(now.have[0]!) * 0.95) : 0;
    if (rate && !this.bolt && this.time >= this.#next) {
      this.#next = this.time + (0.5 + this.#random()) / rate;
      const { atoms } = bodies(now.made, size.width < NARROW);
      const from = Math.floor(this.#random() * (atoms + 1.4));
      this.#fly(size, from < atoms ? this.place('atom', from, size) : null, false);
    }
  }

  place(kind: 'atom' | 'molecule', index: number, { width, height }: Size): Point {
    const [x, y] = (kind === 'atom' ? ATOMS : MOLECULES)[index]!;
    const own = kind === 'atom' ? index : index + 10;
    const drift = this.calm ? 0 : 1;
    return [x * width + Math.sin(this.time * 0.31 + own * 2) * 7 * drift, y * height + Math.cos(this.time * 0.37 + own * 3) * 6 * drift];
  }

  #reset(told: boolean, { made, under }: Reading, size: Size): void {
    if (this.time - this.#great < APART) return;
    this.#great = this.time;
    this.gone = { made, under, age: 0 };
    this.tracks = [];
    this.swelled.clear();
    if (told) this.bolt = this.#strike(size);
    else this.sweep = 0;
  }

  #made(before: Reading, now: Reading, size: Size): void {
    const { atoms, molecules } = bodies(now.made, size.width < NARROW);
    if (now.made[0]! > before.made[0]!) for (let i = 0; i < 2; i++) this.#fly(size, null, true);
    if (now.under && before.under && now.under[1]! > before.under[1]!) {
      const { trios } = beneath(now.under, size.width < NARROW);
      this.swelled.set(`quark${(Math.min(now.under[1]!, Number.MAX_SAFE_INTEGER) - 1) % trios}`, this.time);
    }
    for (const [kind, which, shown] of [['atom', 1, atoms], ['molecule', 2, molecules]] as const) {
      if (now.made[which]! <= before.made[which]!) continue;
      const made = Math.min(now.made[which]!, Number.MAX_SAFE_INTEGER);
      const index = Math.max(0, made - 1) % shown;
      this.swelled.set(`${kind}${index}`, this.time);
      for (let i = 0; i < 3; i++) this.#fly(size, this.place(kind, index, size), true);
    }
  }

  #boost(affects: Affects, now: Reading, size: Size): void {
    const { atoms, molecules } = bodies(now.made, size.width < NARROW);
    if (affects === 'particle' && now.made[0]! > 0) for (let i = 0; i < 2; i++) this.#fly(size, null, true);
    if (affects === 'atom' || affects === 'all') for (let i = 0; i < atoms; i++) this.swelled.set(`atom${i}`, this.time);
    if (affects === 'molecule' || affects === 'all') for (let i = 0; i < molecules; i++) this.swelled.set(`molecule${i}`, this.time);
  }

  #age(seconds: number): void {
    if (this.bolt && (this.bolt.age += seconds) > BOLT_LASTS) this.bolt = null;
    if (this.sweep !== null && (this.sweep += seconds) > SWEEP_LASTS) this.sweep = null;
    if (this.gone && (this.gone.age += seconds) > SWEEP_LASTS) this.gone = null;
  }

  #move(seconds: number): void {
    for (const track of this.tracks) {
      track.done = Math.min(1, track.done + seconds / track.lasts);
      if (track.done < 1 || this.calm || this.quarks.length > MOST_QUARKS - 3) continue;
      const angle = this.#random();
      for (const kind of [0, 1, 2] as const) this.quarks.push({ x: track.x, y: track.y, angle: angle + kind * 2.09, done: 0, kind });
    }
    this.tracks = this.tracks.filter(({ done }) => done < 1);
    for (const quark of this.quarks) quark.done += seconds / 0.95;
    this.quarks = this.quarks.filter(({ done }) => done < 1);
  }

  /** From a body, or from nowhere. */
  #fly({ width, height }: Size, from: Point | null, strong: boolean): void {
    if (this.tracks.length >= (this.slow ? MOST_TRACKS_SLOW : MOST_TRACKS)) return;
    const random = this.#random;
    const r = (26 + random() * 62) * scale({ width, height }) * (strong ? 1.25 : 1);
    const angle = random() * Math.PI * 2;
    const [x, y] = from ? [from[0] + Math.cos(angle) * r, from[1] + Math.sin(angle) * r] : [(0.08 + random() * 0.84) * width, (0.24 + random() * 0.7) * height];
    this.tracks.push({
      x, y, r, angle: angle + Math.PI, turn: (random() < 0.5 ? -1 : 1) * (9 + random() * 9), done: 0, lasts: 1.6 + random() * 1.9,
      cold: random() < 0.33, thick: strong ? 1.9 : 1.15 + random() * 0.4,
    });
  }

  #strike({ width, height }: Size): Bolt {
    const random = this.#random;
    const path: Point[] = [[0, height * 0.55]];
    const branches: Bolt['branches'] = [];
    let y = height * 0.55;
    for (let i = 1; i <= 34; i++) {
      y += (random() - 0.5) * 34;
      y += (height * 0.58 - y) * 0.08;
      path.push([i / 34 * width, y]);
      if (random() >= 0.3) continue;
      const branch: Point[] = [[i / 34 * width, y]];
      const side = random() < 0.5 ? -1 : 1;
      let [X, Y] = branch[0]!;
      for (let j = 4 + random() * 5; j > 0; j--) { X += 8 + random() * 16; Y += side * (6 + random() * 18); branch.push([X, Y]); }
      branches.push({ from: i, path: branch });
    }
    return { age: 0, path, branches };
  }
}
