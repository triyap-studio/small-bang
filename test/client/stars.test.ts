import { beforeEach, describe, expect, test } from 'vitest';
import { motesMade, shown, spot, Stars, type Kind, type StarReading } from '../../src/client/chamber/stars.ts';

const reading = (over: Partial<StarReading> = {}): StarReading => ({ made: [20, 6, 2, 1], remnants: [1, 1, 1], mass: 1, rate: 1e6, white: false, ...over });
const NONE = reading({ made: [0, 0, 0, 0], remnants: [0, 0, 0], rate: 0 });
const MAD = reading({ made: [Infinity, Infinity, Infinity, Infinity], remnants: [Infinity, Infinity, Infinity], mass: Infinity, rate: Infinity });
const KINDS = [0, 1, 2, 3, 4, 5, 6, 7] as Kind[];
const SIZE = { width: 760, height: 430 };

test('as many as made, then fewer and fewer, up to a limit', () => {
  for (const kind of KINDS) {
    let before = 0;
    for (let made = 0; made < 2000; made++) {
      const now = shown(made, kind, false);
      if (made <= 3) expect(now).toBe(made);
      expect(now).toBeGreaterThanOrEqual(before);
      before = now;
    }
  }
  expect(KINDS.map((kind) => shown(Infinity, kind, false))).toEqual([44, 22, 6, 4, 6, 5, 3, 3]);
  expect(KINDS.map((kind) => shown(1e300, kind, true))).toEqual([26, 13, 4, 3, 4, 3, 2, 2]);
  expect([NaN, -1].map((made) => shown(made, 0, false))).toEqual([0, 0]);
});

test('every star is on the picture, under the numbers, each in its own place', () => {
  const places = KINDS.flatMap((kind) => Array.from({ length: 44 }, (_, i) => spot(kind, i)).slice(0, shown(Infinity, kind, false)));
  for (const [x, y] of places) { expect(x).toBeGreaterThan(0.04); expect(x).toBeLessThan(0.96); expect(y).toBeGreaterThan(0.39); expect(y).toBeLessThan(0.93); }
  expect(new Set(places.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`)).size).toBe(places.length);
});

describe('the sky', () => {
  let stars: Stars;
  const run = (now: StarReading, seconds: number): void => { for (let time = 0; time < seconds; time += 0.05) stars.step(0.05, now, SIZE); };
  const count = (kind: Kind): number => stars.stars.filter((star) => star.kind === kind && !star.leaves && !star.falls).length;
  beforeEach(() => {
    let seed = 11;
    stars = new Stars(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
  });

  test('is there at once for who comes back', () => {
    stars.step(Infinity, reading(), SIZE);
    expect(KINDS.map(count)).toEqual([shown(20, 0, false), shown(6, 1, false), 2, 1, 1, 1, 1, 0]);
    expect(stars.stars.every(({ seen, hot }) => seen === 1 && hot === 0)).toBe(true);
  });
  test('a new star lights up', () => {
    stars.step(Infinity, NONE, SIZE);
    stars.step(0.05, reading({ made: [1, 0, 0, 0], remnants: [0, 0, 0] }), SIZE);
    expect(stars.stars).toHaveLength(1);
    expect(stars.stars[0]!.seen).toBeLessThan(0.3);
    expect(stars.stars[0]!.hot).toBeGreaterThan(0.9);
  });
  test('Collapse: stars fall, then what remains appears', () => {
    stars.step(Infinity, reading({ remnants: [0, 0, 0] }), SIZE);
    const after = reading({ made: [0, 0, 0, 0], remnants: [6, 2, 1], mass: 2, rate: 0 });
    stars.step(0.05, after, SIZE);
    expect(stars.stars.every(({ falls }) => falls > 0)).toBe(true);
    expect(count(4)).toBe(0);
    run(after, 0.8);
    expect(stars.rings.length).toBeGreaterThan(0);
    run(after, 2);
    expect(KINDS.map(count)).toEqual([0, 0, 0, 0, shown(6, 4, false), 2, 1, 0]);
    expect(stars.rings).toHaveLength(0);
  });
  test('Quasi-stars, in true vacuum, fall with the others', () => {
    stars.step(Infinity, reading({ made: [20, 6, 2, 1, 2] }), SIZE);
    expect(count(7)).toBe(2);
    stars.step(0.05, reading({ made: [0, 0, 0, 0, 0], remnants: [6, 2, 1], mass: 2 }), SIZE);
    expect(stars.stars.filter(({ kind }) => kind === 7).every(({ falls }) => falls > 0)).toBe(true);
    run(reading({ made: [0, 0, 0, 0, 0], remnants: [6, 2, 1], mass: 2 }), 2);
    expect(count(7)).toBe(0);
  });
  test('a second one in the same second only fades', () => {
    stars.step(Infinity, reading(), SIZE);
    stars.step(0.05, reading({ made: [0, 0, 0, 0], mass: 2 }), SIZE);
    run(reading({ made: [5, 0, 0, 0], mass: 2 }), 0.8);
    stars.step(0.05, reading({ made: [0, 0, 0, 0], mass: 3 }), SIZE);
    expect(stars.stars.some(({ falls }) => falls > 0)).toBe(false);
    run(reading({ made: [0, 0, 0, 0], mass: 3 }), 2);
    expect(count(0)).toBe(0);
  });
  test('stars taken away without a Collapse fade, and no ring is seen', () => {
    stars.step(Infinity, reading(), SIZE);
    const after = reading({ made: [0, 0, 0, 0], remnants: [0, 0, 0], mass: 0.01, rate: 0 });
    stars.step(0.05, after, SIZE);
    expect(stars.stars.every(({ leaves, falls }) => leaves && falls === 0)).toBe(true);
    run(after, 1.5);
    expect(stars.stars).toHaveLength(0);
    expect(stars.rings).toHaveLength(0);
  });
  test('reduced motion: nothing falls or flies', () => {
    stars.calm = true;
    stars.step(Infinity, reading(), SIZE);
    run(reading({ made: [0, 0, 0, 0], remnants: [2, 1, 1], mass: 2 }), 0.5);
    expect(stars.rings).toHaveLength(0);
    expect(stars.motes).toHaveLength(0);
    expect(stars.stars.every(({ falls }) => falls === 0)).toBe(true);
  });
  test('Collapses without end, and what no number holds', () => {
    stars.step(Infinity, MAD, SIZE);
    for (let i = 0; i < 400; i++) stars.step(0.05, i % 2 ? MAD : reading({ made: [0, 0, 0, 0], remnants: [i, i, i], mass: i }), SIZE);
    expect(stars.stars.length).toBeLessThan(200);
    expect(stars.motes.length).toBeLessThanOrEqual(40);
    expect(stars.rings.length).toBeLessThanOrEqual(12);
    for (const { x, y, r, seen } of stars.stars) expect([x, y, r, seen].every(Number.isFinite)).toBe(true);
    expect(motesMade(Infinity, false)).toBe(16);
    expect(motesMade(NaN, false)).toBe(0);
  });
});
