import { beforeEach, describe, expect, test } from 'vitest';
import { beneath, bodies, change, charge, Fading, World, type Reading } from '../../src/client/chamber/world.ts';

const reading = (over: Partial<Reading> = {}): Reading => ({ made: [24, 9, 3], have: [194, 31, 3], energy: 129, next: 150, goals: 0, discharge: true, ...over });
const EMPTY = reading({ made: [0, 0, 0], have: [0, 0, 0], energy: 0 });
const SIZE = { width: 760, height: 430 };

test('bodies follow what was made, and stop at the limits', () => {
  expect(bodies([0, 0, 0], false)).toMatchObject({ atoms: 0, molecules: 0 });
  expect(bodies([24, 9, 3], false)).toEqual({ atoms: 4, molecules: 1, orbits: 2, shape: 0 });
  expect(bodies([412, 236, 120], false)).toEqual({ atoms: 7, molecules: 3, orbits: 3, shape: 2 });
  expect(bodies([412, 236, 120], true)).toMatchObject({ atoms: 4, molecules: 2 });
  expect(bodies([Infinity, Infinity, Infinity], false)).toEqual({ atoms: 7, molecules: 3, orbits: 4, shape: 2 });
});

test('the charge shows how close the next goal is', () => {
  expect(charge(reading({ energy: 75 }))).toBe(0.5);
  expect(charge(reading({ energy: 900 }))).toBe(1);
  expect(charge(reading({ discharge: false }))).toBe(0);
  expect(charge(reading({ next: 0 }))).toBe(1);
});

test('a change is told from two readings', () => {
  expect(change(null, reading())).toBe('none');
  expect(change(reading(), reading())).toBe('none');
  expect(change(reading(), reading({ made: [25, 9, 3] }))).toBe('made');
  expect(change(reading(), reading({ made: [0, 0, 0] }))).toBe('sweep');
  expect(change(reading(), reading({ goals: 1, made: [0, 0, 0] }))).toBe('sweep');
});

test.each([30, 60, 120, 240])('old tracks end up gone at %i pictures a second, though a canvas only counts to 255', (rate) => {
  const fading = new Fading();
  let left = 255;
  for (let frame = 0; frame < rate * 40; frame++) left = Math.round(left * (1 - fading.now(1 / rate, 0.2)));
  expect(left).toBeLessThanOrEqual(8);
});

test('the fade takes the same time at any speed', () => {
  const after = (rate: number): number => {
    const fading = new Fading();
    let left = 1;
    for (let frame = 0; frame < rate * 4; frame++) left *= 1 - fading.now(1 / rate, 0.2);
    return left;
  };
  expect(Math.abs(after(30) - after(240))).toBeLessThan(0.08);
});

describe('the world', () => {
  let world: World;
  beforeEach(() => {
    let seed = 11;
    world = new World(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
  });
  /** Calls `each` after each step. */
  const run = (seconds: number, now: (time: number) => Reading, each: (time: number) => void = () => {}): void => {
    for (let frame = 0; frame < seconds * 60; frame++) { world.step(1 / 60, now(frame / 60), SIZE); each(frame / 60); }
  };

  test('no particle, no track', () => {
    run(10, () => EMPTY, () => expect(world.tracks).toHaveLength(0));
  });

  test('a finished track leaves three quarks', () => {
    for (let i = 0; i < 1200 && world.quarks.length === 0; i++) world.step(1 / 60, reading(), SIZE);
    expect(world.quarks).toHaveLength(3);
  });

  test('making a structure is seen at once', () => {
    world.step(1 / 60, EMPTY, SIZE);
    world.step(1 / 60, reading({ made: [1, 0, 0], have: [1, 0, 0] }), SIZE);
    expect(world.tracks.length).toBeGreaterThanOrEqual(2);
  });

  test('huge amounts keep the chamber readable', () => {
    const huge = reading({ made: [Infinity, Infinity, Infinity], have: [Infinity, Infinity, Infinity], energy: Infinity });
    let most = 0;
    run(20, () => huge, () => {
      most = Math.max(most, world.tracks.length);
      expect(world.tracks.length).toBeLessThanOrEqual(30);
      expect(world.quarks.length).toBeLessThanOrEqual(60);
      for (const { x, y, r } of world.tracks) expect([x, y, r].every(Number.isFinite)).toBe(true);
    });
    expect(most).toBeGreaterThan(8);
  });

  test('making without pause stays within the limits', () => {
    run(5, (time) => reading({ made: [24 + Math.floor(time * 60), 9, 3] }), () => expect(world.tracks.length).toBeLessThanOrEqual(30));
  });

  test("the player's discharge is lightning, once", () => {
    world.step(1 / 60, reading(), SIZE);
    world.discharge();
    world.step(1 / 60, EMPTY, SIZE);
    expect(world.bolt).not.toBeNull();
    run(2, () => EMPTY, () => expect(world.sweep).toBeNull());
    expect(world.bolt).toBeNull();
  });

  test('any other reset is a faint sweep, once a second at most', () => {
    let sweeps = 0;
    let before: number | null = null;
    run(3, (time) => Math.floor(time * 10) % 2 ? EMPTY : reading({ made: [9, 0, 0] }), () => {
      if (world.sweep !== null && (before === null || world.sweep < before)) sweeps++;
      before = world.sweep;
      expect(world.bolt).toBeNull();
    });
    expect(sweeps).toBeGreaterThan(0);
    expect(sweeps).toBeLessThanOrEqual(3);
  });

  test('lightning never comes twice in a second', () => {
    world.discharge();
    world.step(1 / 60, EMPTY, SIZE);
    const first = world.bolt;
    run(0.3, () => EMPTY);
    world.discharge();
    run(1.5, () => EMPTY, () => { if (world.bolt) expect(world.bolt).toBe(first); });
  });

  test('nothing missed is replayed', () => {
    run(1, () => reading());
    const before = world.tracks.length;
    world.step(600, EMPTY, SIZE);
    expect([world.bolt, world.sweep]).toEqual([null, null]);
    expect(world.tracks.length).toBeLessThanOrEqual(before + 1);
  });

  test('a boost makes the matching bodies swell', () => {
    world.step(1 / 60, reading(), SIZE);
    world.step(1 / 60, reading(), SIZE);
    world.boost('atom');
    world.step(1 / 60, reading(), SIZE);
    expect([...world.swelled.keys()]).toEqual(['atom0', 'atom1', 'atom2', 'atom3']);
    world.boost('all');
    world.step(1 / 60, reading(), SIZE);
    expect(world.swelled.has('molecule0')).toBe(true);
  });

  test('a boost while away is forgotten', () => {
    world.boost('all');
    world.step(600, reading(), SIZE);
    world.step(1 / 60, reading(), SIZE);
    expect(world.swelled.size).toBe(0);
  });

  test('what was going on when one left is over when one comes back', () => {
    run(3, () => reading());
    world.discharge();
    world.step(1 / 60, EMPTY, SIZE);
    expect(world.missed).toBe(false);
    world.step(600, EMPTY, SIZE);
    expect([world.bolt, world.sweep, world.gone, world.tracks, world.quarks, world.missed]).toEqual([null, null, null, [], [], true]);
  });

  test('reduced motion: no quark flies', () => {
    world.calm = true;
    run(10, () => reading(), () => expect(world.quarks).toHaveLength(0));
    expect(world.tracks.length).toBeGreaterThan(0);
  });

  test('slow frames mean fewer tracks', () => {
    world.slow = true;
    run(20, () => reading({ have: [1e16, 1e11, 1e7] }), () => expect(world.tracks.length).toBeLessThanOrEqual(8));
  });
});

describe('in true vacuum', () => {
  const deep = (under: number[], over: Partial<Reading> = {}): Reading => reading({ under, ...over });
  test('Preons and Quarks are more of them, up to a limit', () => {
    expect(beneath([0, 0], false)).toEqual({ preons: 12, trios: 0 });
    expect(beneath([908, 960], false).preons).toBeGreaterThan(beneath([5, 0], false).preons);
    expect(beneath([Infinity, Infinity], false)).toEqual({ preons: 80, trios: 10 });
    expect(beneath([Infinity, Infinity], true)).toEqual({ preons: 36, trios: 6 });
  });
  test('making or losing them is a change', () => {
    expect(change(deep([5, 2]), deep([6, 2]))).toBe('made');
    expect(change(deep([5, 2]), deep([0, 0]))).toBe('sweep');
    expect(change(reading(), deep([5, 2])), 'the vacuum itself changed').toBe('none');
  });
  test('a new Quark swells its trio', () => {
    const world = new World(() => 0.5);
    world.step(1 / 60, deep([5, 2]), SIZE);
    world.step(1 / 60, deep([5, 3]), SIZE);
    expect([...world.swelled.keys()]).toEqual([expect.stringMatching(/^quark\d$/)]);
  });
});
