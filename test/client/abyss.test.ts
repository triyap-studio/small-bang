import { beforeEach, describe, expect, test } from 'vitest';
import { Abyss, shown, specks, spot, threads, tide, type AbyssReading, type Kind } from '../../src/client/chamber/abyss.ts';

const reading = (over: Partial<AbyssReading> = {}): AbyssReading => ({ matter: 1e12, energy: 40, fluid: 2, universes: 3, planets: 3, multiverses: 0, ...over });
const KINDS = [0, 1] as Kind[];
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
  expect(KINDS.map((kind) => shown(Infinity, kind, false))).toEqual([8, 15]);
  expect(KINDS.map((kind) => shown(1e300, kind, true))).toEqual([5, 9]);
  expect([NaN, -1].map((made) => shown(made, 0, false))).toEqual([0, 0]);
  expect([threads(Infinity, false), threads(Infinity, true), threads(0, false)]).toEqual([34, 14, 0]);
  expect([specks(Infinity, false), specks(Infinity, true), specks(0, false)]).toEqual([60, 24, 0]);
  expect([tide(0), tide(Infinity)]).toEqual([0, 1]);
});

test('everything is on the picture, under the numbers, each in its own place', () => {
  const places = KINDS.flatMap((kind) => Array.from({ length: shown(Infinity, kind, false) }, (_, i) => spot(kind, i)));
  for (const [x, y] of places) { expect(x).toBeGreaterThan(0.05); expect(x).toBeLessThan(0.95); expect(y).toBeGreaterThan(0.43); expect(y).toBeLessThan(0.91); }
  expect(new Set(places.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`)).size).toBe(places.length);
});

describe('the abyss', () => {
  let abyss: Abyss;
  const run = (now: AbyssReading, seconds: number): void => { for (let time = 0; time < seconds; time += 0.05) abyss.step(0.05, now, SIZE); };
  const count = (kind: Kind): number => abyss.bodies.filter((body) => body.kind === kind && !body.leaves && !body.sinks).length;
  const AFTER = reading({ matter: 0, energy: 0, planets: 0, fluid: 5 });
  beforeEach(() => {
    let seed = 11;
    abyss = new Abyss(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
  });

  test('is there at once for who comes back', () => {
    abyss.step(Infinity, reading(), SIZE);
    expect(KINDS.map(count)).toEqual([3, 3]);
    expect(abyss.bodies.every(({ seen, hot }) => seen === 1 && hot === 0)).toBe(true);
    expect(abyss.threads).toBe(threads(1e12, false));
  });

  test('a new planet appears, or another one shines', () => {
    abyss.step(Infinity, reading(), SIZE);
    run(reading({ planets: 4 }), 0.1);
    run(reading({ planets: 1000 }), 2);
    expect(count(1)).toBe(15);
    run(reading({ planets: 1001 }), 0.05);
    expect(abyss.bodies.filter(({ hot }) => hot > 0.9)).toHaveLength(1);
  });

  test('Nucleation: planets sink, Universes stay, then the wall goes by', () => {
    abyss.step(Infinity, reading(), SIZE);
    run(AFTER, 0.5);
    expect(abyss.sinking).toBeGreaterThan(0);
    expect(abyss.wall).toBe(0);
    expect(KINDS.map(count)).toEqual([3, 0]);
    run(AFTER, 1);
    expect(abyss.sinking).toBe(0);
    expect(abyss.wall).toBeGreaterThan(0);
    expect(abyss.bodies.some(({ kind }) => kind === 1)).toBe(false);
    run(AFTER, 2);
    expect(abyss.wall).toBe(0);
  });

  test('many in a second show as one', () => {
    abyss.step(Infinity, reading(), SIZE);
    let walls = 0;
    let before = 0;
    for (let i = 0; i < 200; i++) {
      abyss.step(0.05, reading({ fluid: 3 + i }), SIZE);
      if (abyss.wall && !before) walls++;
      before = abyss.wall;
    }
    // Ten seconds.
    expect(walls).toBeLessThanOrEqual(4);
  });

  test('with reduced motion planets only fade', () => {
    abyss.calm = true;
    abyss.step(Infinity, reading(), SIZE);
    run(AFTER, 0.2);
    expect([abyss.sinking, abyss.wall]).toEqual([0, 0]);
    expect(abyss.bodies.filter(({ kind }) => kind === 1).every(({ leaves, sinks }) => leaves && !sinks)).toBe(true);
    run(AFTER, 1);
    expect(abyss.bodies.some(({ kind }) => kind === 1)).toBe(false);
  });

  test('endless or missing numbers break nothing', () => {
    for (const n of [Infinity, 1e300, NaN]) {
      const now = { matter: n, energy: n, fluid: n, universes: n, planets: n, multiverses: n };
      abyss.step(Infinity, now, SIZE);
      run(now, 0.5);
      expect(abyss.bodies.every((body) => Number.isFinite(body.x + body.y + body.r))).toBe(true);
      expect(abyss.far).toBeLessThanOrEqual(4);
    }
    expect([abyss.threads, abyss.specks, abyss.tide].every(Number.isFinite)).toBe(true);
  });
});
