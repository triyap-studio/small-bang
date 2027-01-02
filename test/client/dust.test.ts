import { beforeEach, describe, expect, test } from 'vitest';
import { disc, Dust, grainsShown, place, radius, shown, type DustReading } from '../../src/client/chamber/dust.ts';

const reading = (over: Partial<DustReading> = {}): DustReading => ({ rank: 4, progress: 0.5, made: [220, 60, 12, 3], magma: false, atmosphere: false, rings: false, ...over });
const FRESH = reading({ made: [0, 0, 0, 0], progress: 0 });
const MAD = reading({ rank: Infinity, progress: NaN, made: [Infinity, Infinity, Infinity, Infinity] });
const SIZE = { width: 760, height: 430 };

test('the body grows with Mass, then with each Rank', () => {
  let before = 0;
  for (const rank of [1, 2, 3, 4, 5, 6, 7]) for (const progress of [0, 0.5, 1]) {
    expect(radius(rank, progress)).toBeGreaterThan(before);
    before = radius(rank, progress);
  }
  expect(radius(0, 1), 'the ocean world is whole').toBe(radius(0, 0));
  expect(radius(1e15, 0), 'Ranks over the last look').toBe(radius(7, 0));
  expect(radius(NaN, NaN)).toBeGreaterThan(0);
});

test('as many as made, then fewer and fewer, up to a limit', () => {
  expect([0, 1, 2, 3].map((made) => shown(made, 1))).toEqual([0, 1, 2, 3]);
  let before = 3;
  for (let made = 4; made < 1000; made++) { expect(shown(made, 1)).toBeGreaterThanOrEqual(before); before = shown(made, 1); }
  expect(([1, 2, 3, 4] as const).map((kind) => shown(Infinity, kind))).toEqual([22, 5, 8, 8]);
  expect(grainsShown(reading({ rank: 0 }), false)).toBe(0);
  expect(grainsShown(FRESH, false)).toBeGreaterThan(0);
  expect(grainsShown(MAD, false)).toBe(260);
  expect(grainsShown(MAD, true)).toBe(100);
});

test('all of the disc is on the picture', () => {
  for (const size of [SIZE, { width: 860, height: 430 }, { width: 336, height: 290 }]) for (let angle = 0; angle < 6.3; angle += 0.1) {
    const { at: [x, y] } = place(size, 1, angle);
    expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(size.width);
    expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(size.height);
  }
  expect(disc(SIZE).wide).toBeGreaterThan(radius(7, 1) * 2);
});

describe('the disc', () => {
  let dust: Dust;
  beforeEach(() => {
    let seed = 11;
    dust = new Dust(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
  });
  const run = (seconds: number, now: (time: number) => DustReading, each: (time: number) => void = () => {}): void => {
    for (let frame = 0; frame < seconds * 60; frame++) { dust.step(1 / 60, now(frame / 60), SIZE); each(frame / 60); }
  };
  const count = (kind: number): number => dust.bodies.filter((body) => body.kind === kind && !body.leaves).length;

  test('opened on a game already going, all is there at once', () => {
    dust.step(Infinity, reading(), SIZE);
    expect(dust.grains).toHaveLength(grainsShown(reading(), false));
    expect([1, 2, 3].map(count)).toEqual([shown(60, 1), 5, 3]);
    for (const { seen, hot } of dust.bodies) expect([seen, hot]).toEqual([1, 0]);
    expect(dust.look).toBe(4);
  });
  test('grains turn, fall on the body, and others come', () => {
    let hits = 0;
    run(20, () => reading(), () => { hits += dust.hits.length; });
    expect(hits).toBeGreaterThan(0);
    expect(dust.grains.length).toBeGreaterThan(grainsShown(reading(), false) * 0.8);
  });
  test('a new Planetesimal shines, the others do not', () => {
    run(1, () => reading({ made: [220, 2, 0, 0] }));
    run(0.1, () => reading({ made: [220, 3, 0, 0] }));
    expect(count(1)).toBe(3);
    expect(dust.bodies.filter(({ hot }) => hot > 0).map(({ index }) => index)).toEqual([2]);
  });
  test('a new Rank: everything falls in, a ring leaves, then the larger body is there', () => {
    run(1, () => reading());
    const after = { ...FRESH, rank: 5 };
    run(0.3, () => after);
    expect(dust.look, 'still the old one while it falls').toBe(4);
    expect(dust.grains.every(({ rushes }) => rushes)).toBe(true);
    run(3, () => after);
    expect(dust.look).toBe(5);
    expect(dust.changed).toBe(1);
    expect(dust.size).toBeCloseTo(radius(5, 0), 0);
    expect(dust.bodies).toEqual([]);
    expect(dust.rang).toBeGreaterThan(1);
    expect(dust.grains.length).toBeLessThan(40);
  });
  test('the first Rank breaks the ocean world into dust', () => {
    run(1, () => reading({ rank: 0, made: [0, 0, 0, 0] }), () => expect(dust.grains).toEqual([]));
    dust.step(1 / 60, { ...FRESH, rank: 1 }, SIZE);
    expect(dust.grains.length).toBeGreaterThan(100);
    run(5, () => ({ ...FRESH, rank: 1 }));
    expect(dust.size).toBeCloseTo(radius(1, 0), 0);
    expect(dust.grains.length).toBeLessThan(40);
  });
  test('the second Rank right after the first: no grain is stuck', () => {
    for (const gap of [0.1, 0.5, 1.1]) {
      dust = new Dust(Math.random);
      run(0.1, () => reading({ rank: 0, made: [0, 0, 0, 0] }));
      run(gap, () => ({ ...FRESH, rank: 1 }));
      run(6, () => ({ ...FRESH, rank: 2 }));
      expect(dust.grains.length, `${gap}`).toBeLessThan(40);
      for (const { r } of dust.grains) expect(r).toBeGreaterThan(0);
    }
  });
  test('a stage that starts again: it fades, nothing falls in', () => {
    run(1, () => reading());
    run(3, () => reading({ rank: 0, made: [0, 0, 0, 0] }), () => expect(dust.grains.some(({ rushes }) => rushes)).toBe(false));
    expect(dust.grains.length + dust.bodies.length).toBe(0);
    expect(dust.rang).toBe(-Infinity);
  });
  test('a Rank at every picture: one ring a second at most', () => {
    const rings = new Set<number>();
    let rank = 0;
    run(4, () => reading({ rank: ++rank }), () => { if (dust.rang > 0) rings.add(dust.rang); });
    expect(rings.size).toBeGreaterThan(0);
    const at = [...rings];
    for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBeGreaterThanOrEqual(1);
  });
  test('endless amounts and autos stay within the limits', () => {
    let more = 0;
    run(5, () => ({ ...MAD, made: [1, 1, 1, 1].map((one) => one + ++more) }), () => {
      dust.boost('all');
      // Those that fade away are counted too.
      expect(dust.grains.length).toBeLessThanOrEqual(320);
      expect(dust.bodies.length).toBeLessThanOrEqual(35);
      expect(dust.hits.length).toBeLessThanOrEqual(24);
    });
    run(1, () => MAD);
    for (const { r, angle } of [...dust.grains, ...dust.bodies]) expect(Number.isFinite(r + angle)).toBe(true);
    expect(Number.isFinite(dust.size)).toBe(true);
  });
  test('reduced motion: nothing turns or falls, a Rank fades', () => {
    dust.calm = true;
    run(1, () => reading());
    const before = new Map(dust.grains.map((grain) => [grain, [grain.r, grain.angle]]));
    run(1, () => reading());
    for (const [grain, [r, angle]] of before) expect([grain.r, grain.angle]).toEqual([r, angle]);
    run(0.2, () => ({ ...FRESH, rank: 5 }));
    expect(dust.grains.some(({ rushes }) => rushes)).toBe(false);
    run(3, () => ({ ...FRESH, rank: 5 }));
    expect(dust.bodies).toEqual([]);
    expect(dust.look).toBe(5);
  });
  test('Subsatellites come with true vacuum, and a new one shines', () => {
    run(1, () => reading({ rank: 7, made: [220, 60, 12, 3, 2] }));
    expect([dust.look, count(4)]).toEqual([7, 2]);
    run(0.1, () => reading({ rank: 7, made: [220, 60, 12, 3, 3] }));
    expect(dust.bodies.filter(({ hot }) => hot > 0).map(({ kind, index }) => [kind, index])).toEqual([[4, 2]]);
    run(2, () => reading({ rank: 7 }));
    expect(count(4)).toBe(0);
  });
  test('after a while away, nothing is left of before', () => {
    run(2, () => reading());
    dust.step(30, { ...FRESH, rank: 0 }, SIZE);
    expect(dust.grains.length + dust.bodies.length + dust.hits.length).toBe(0);
    expect(dust.size).toBe(radius(0, 0));
  });
});
