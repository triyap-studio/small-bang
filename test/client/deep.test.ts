import { beforeEach, describe, expect, test } from 'vitest';
import { Deep, points, shown, spot, type DeepReading, type Kind } from '../../src/client/chamber/deep.ts';

const reading = (over: Partial<DeepReading> = {}): DeepReading => ({ nebulas: 3, clusters: 2, galaxies: 2, selfMade: 2, stars: 400, ...over });
const NONE: DeepReading = { nebulas: 0, clusters: 0, galaxies: 0, selfMade: 0, stars: 0 };
const AFTER = reading({ ...NONE, galaxies: 3, selfMade: 3 });
const KINDS = [0, 1, 2] as Kind[];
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
  expect(KINDS.map((kind) => shown(Infinity, kind, false))).toEqual([8, 9, 13]);
  expect(KINDS.map((kind) => shown(1e300, kind, true))).toEqual([5, 6, 8]);
  expect([NaN, -1].map((made) => shown(made, 0, false))).toEqual([0, 0]);
  expect([0, 1, Infinity].map((stars) => points(stars, false))).toEqual([0, 4, 170]);
  expect(points(Infinity, true)).toBe(70);
});

test('everything is on the picture, under the numbers, each in its own place', () => {
  const places = KINDS.flatMap((kind) => Array.from({ length: shown(Infinity, kind, false) }, (_, i) => spot(kind, i)));
  for (const [x, y] of places) { expect(x).toBeGreaterThan(0.06); expect(x).toBeLessThan(0.94); expect(y).toBeGreaterThan(0.41); expect(y).toBeLessThan(0.9); }
  expect(new Set(places.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`)).size).toBe(places.length);
});

describe('the field', () => {
  let deep: Deep;
  const run = (now: DeepReading, seconds: number): void => { for (let time = 0; time < seconds; time += 0.05) deep.step(0.05, now, SIZE); };
  const count = (kind: Kind): number => deep.bodies.filter((body) => body.kind === kind && !body.leaves && !body.falls).length;
  beforeEach(() => {
    let seed = 11;
    deep = new Deep(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
  });

  test('is there at once for who comes back', () => {
    deep.step(Infinity, reading(), SIZE);
    expect(KINDS.map(count)).toEqual([3, 2, 2]);
    expect(deep.points).toBe(points(400, false));
    expect(deep.bodies.every(({ seen, hot }) => seen === 1 && hot === 0)).toBe(true);
  });
  test('a new Galaxy: all but Galaxies fall into its place, then it lights up', () => {
    deep.step(Infinity, reading(), SIZE);
    deep.step(0.05, AFTER, SIZE);
    expect(deep.falling).toBeGreaterThan(0);
    expect(deep.centre).toEqual(spot(2, 2));
    expect(KINDS.map(count), 'not there yet').toEqual([0, 0, 2]);
    expect(deep.bodies.filter(({ falls }) => falls > 0)).toHaveLength(5);
    run(AFTER, 1.1);
    expect(deep.falling).toBe(0);
    expect(KINDS.map(count)).toEqual([0, 0, 3]);
    expect(deep.bodies).toHaveLength(3);
    run(AFTER, 3);
    expect(deep.points).toBe(0);
  });
  test('stars that fell in do not come back', () => {
    deep.step(Infinity, reading({ stars: 1e30 }), SIZE);
    expect(deep.points).toBe(170);
    deep.step(0.05, AFTER, SIZE);
    while (deep.falling) deep.step(0.05, AFTER, SIZE);
    expect(deep.points).toBe(0);
  });
  test('a second one in the same second only fades', () => {
    deep.step(Infinity, reading(), SIZE);
    deep.step(0.05, AFTER, SIZE);
    run({ ...AFTER, nebulas: 2 }, 0.92);
    deep.step(0.02, { ...AFTER, galaxies: 4, selfMade: 4 }, SIZE);
    expect(deep.bodies.some(({ falls }) => falls > 0)).toBe(false);
    expect(deep.falling).toBe(0);
  });
  test('a Collapse that takes clouds back: they fade', () => {
    deep.step(Infinity, reading(), SIZE);
    const after = reading({ nebulas: 0, clusters: 0, stars: 0 });
    deep.step(0.05, after, SIZE);
    expect(deep.falling).toBe(0);
    run(after, 2);
    expect(KINDS.map(count)).toEqual([0, 0, 2]);
  });
  test('a Merge leans Galaxies together, and none is lost', () => {
    deep.step(Infinity, reading(), SIZE);
    const after = reading({ nebulas: 0, clusters: 0, stars: 0, selfMade: 0 });
    deep.step(0.05, after, SIZE);
    run(after, 0.8);
    expect(deep.leaning).toBeGreaterThan(0.9);
    run(after, 1);
    expect(deep.leaning).toBe(0);
    expect(count(2)).toBe(2);
  });
  test('reduced motion: nothing falls, leans or flies', () => {
    deep.calm = true;
    deep.step(Infinity, reading(), SIZE);
    run(AFTER, 0.2);
    run({ ...AFTER, selfMade: 0, nebulas: 3 }, 1);
    expect([deep.falling, deep.leaning, deep.sparks.length]).toEqual([0, 0, 0]);
    expect(KINDS.map(count)).toEqual([3, 0, 3]);
  });
  test('Galaxies without end, and what no number holds', () => {
    const mad: DeepReading = { nebulas: Infinity, clusters: Infinity, galaxies: Infinity, selfMade: Infinity, stars: Infinity };
    deep.step(Infinity, mad, SIZE);
    for (let i = 0; i < 600; i++) deep.step(0.05, i % 3 ? mad : reading({ nebulas: i, galaxies: i, selfMade: i, stars: i ** 9 }), SIZE);
    expect(deep.bodies.length).toBeLessThan(90);
    expect(deep.sparks.length).toBeLessThanOrEqual(24);
    for (const { x, y, r, seen, falls } of deep.bodies) expect([x, y, r, seen, falls].every(Number.isFinite)).toBe(true);
    expect(Number.isFinite(deep.points)).toBe(true);
  });
});
