import { beforeEach, describe, expect, test } from 'vitest';
import { cloudsShown, ground, HOLLOWS, horizon, level, rainfall, surface, Water, type WaterReading } from '../../src/client/chamber/water.ts';

const reading = (over: Partial<WaterReading> = {}): WaterReading => ({ made: [274, 118, 44, 0, 0], drops: 6e11, clouds: 0, rain: 0, stream: false, river: false, ...over });
const EMPTY = reading({ made: [0, 0, 0, 0, 0], drops: 0 });
const SIZE = { width: 760, height: 430 };
const MAD = reading({ made: [Infinity, Infinity, Infinity, Infinity, Infinity], drops: Infinity, clouds: Infinity, rain: 3 });

test('each hollow fills with its own structure, and never overflows', () => {
  const full = (made: number[]): number[] => HOLLOWS.map((hollow) => level(hollow, made));
  expect(full([500, 0, 0, 0, 0])).toEqual([0, 0, 0, 0, 0, 0, 0]);
  expect(full([0, 1, 0, 0, 0]).map((one) => one > 0)).toEqual([true, false, false, false, false, false, false]);
  expect(full([0, 9, 9, 1, 0]).map((one) => one > 0)).toEqual([true, true, true, true, true, true, false]);
  for (const one of full(MAD.made)) expect(one).toBe(0.97);
  for (const hollow of HOLLOWS) {
    const middle = (hollow.from + Math.min(1, hollow.to)) / 2;
    expect(surface(hollow, 0.97), 'the water is over the bottom').toBeLessThan(ground(middle));
    expect(surface(hollow, 0.97), 'and under the rim').toBeGreaterThanOrEqual(Math.max(ground(hollow.from), ground(Math.min(1, hollow.to)) - (hollow.made === 4 ? 1 : 0)));
  }
});

test('more Clouds, more clouds, up to a limit', () => {
  expect(cloudsShown(0, false)).toBe(0);
  expect(cloudsShown(0.5, false)).toBeGreaterThanOrEqual(1);
  expect(cloudsShown(1e300, false)).toBe(8);
  expect(cloudsShown(Infinity, true)).toBe(5);
});

test('rain follows what was made', () => {
  expect(rainfall(EMPTY, false)).toBe(0);
  expect(rainfall(reading({ made: [1, 0, 0, 0, 0], drops: 1 }), false)).toBeLessThan(rainfall(reading(), false));
  expect(rainfall(MAD, false)).toBe(52);
  expect(rainfall(MAD, true)).toBe(14);
});

describe('the valley', () => {
  let water: Water;
  beforeEach(() => {
    let seed = 11;
    water = new Water(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
  });
  const run = (seconds: number, now: (time: number) => WaterReading, each: (time: number) => void = () => {}): void => {
    for (let frame = 0; frame < seconds * 60; frame++) { water.step(1 / 60, now(frame / 60), SIZE); each(frame / 60); }
  };
  const moving = (): number => water.drops.length + water.ripples.length + water.moles.length + water.vapour.length;

  test('no Drop, nothing moves', () => run(5, () => EMPTY, () => expect(moving()).toBe(0)));
  test('opened on a game already going, the water is there at once', () => {
    water.step(Infinity, reading(), SIZE);
    expect(water.levels).toEqual(HOLLOWS.map((hollow) => level(hollow, reading().made)));
  });
  test('it rains, splashes, and Moles leave', () => {
    run(4, () => reading());
    expect(water.drops.length).toBeGreaterThan(0);
    expect(water.ripples.length).toBeGreaterThan(0);
    expect(water.moles.length).toBeGreaterThan(0);
    for (const { x } of water.drops) { expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(SIZE.width); }
  });
  test('from the clouds once there are some', () => {
    water.step(1 / 60, reading({ clouds: 40 }), SIZE);
    run(3, () => reading({ clouds: 40 }), () => { for (const { y } of water.drops) expect(y).toBeGreaterThan(SIZE.height * 0.3); });
  });
  test('a new Pond swells the ponds only', () => {
    run(1, () => reading());
    water.step(1 / 60, reading({ made: [274, 118, 45, 0, 0] }), SIZE);
    expect([...water.swelled.keys()]).toEqual([3, 4]);
  });
  test('Vaporization: the water goes up, the hollows empty, the clouds come', () => {
    run(1, () => reading());
    const after = { ...EMPTY, clouds: 12 };
    water.step(1 / 60, after, SIZE);
    expect(water.vapour.length).toBeGreaterThan(20);
    expect(water.clouds).toBeLessThan(1);
    run(6, () => after);
    expect(water.vapour).toEqual([]);
    for (const one of water.levels) expect(one).toBeLessThan(0.03);
    expect(water.clouds).toBe(cloudsShown(12, false));
  });
  test('a stage that starts again empties it, and nothing goes up', () => {
    run(1, () => reading({ clouds: 12 }));
    run(0.5, () => EMPTY, () => expect(water.vapour).toEqual([]));
  });
  test('Vaporization at every picture: the water goes up once a second at most', () => {
    let clouds = 0;
    let rises = 0;
    let before = 0;
    run(3, (time) => (Math.round(time * 60) % 2 ? reading({ clouds: ++clouds }) : { ...EMPTY, clouds: ++clouds }), () => {
      if (water.vapour.length > before) rises++;
      before = water.vapour.length;
    });
    expect(rises).toBeGreaterThan(0);
    expect(rises).toBeLessThanOrEqual(3);
  });
  test('endless amounts and autos stay within the limits', () => {
    let more = 0;
    run(5, () => ({ ...MAD, made: [1, 1, 1, 1, 1].map((one) => one + ++more) }), () => {
      expect(water.drops.length).toBeLessThanOrEqual(60);
      expect(water.ripples.length).toBeLessThanOrEqual(60);
      expect(water.moles.length).toBeLessThanOrEqual(26);
    });
    water.step(1 / 60, MAD, SIZE);
    for (const one of [...water.levels, water.clouds]) expect(one).toBeLessThanOrEqual(8);
  });
  test('reduced motion: nothing falls and nothing rises', () => {
    water.calm = true;
    run(2, () => reading(), () => expect(water.drops.length + water.moles.length).toBe(0));
    for (const { wet } of water.ripples) expect(wet).toBe(true);
    const full = water.levels[0]!;
    water.step(1 / 60, { ...EMPTY, clouds: 12 }, SIZE);
    expect(water.levels[0], 'it does not blink').toBeGreaterThan(full * 0.9);
    run(4, () => ({ ...EMPTY, clouds: 12 }), () => expect(water.vapour).toEqual([]));
    for (const one of water.levels) expect(one).toBeLessThan(0.03);
  });
  test('after a while away, nothing is left of before', () => {
    run(2, () => reading());
    water.step(30, EMPTY, SIZE);
    expect(moving()).toBe(0);
    expect(water.levels).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
});

describe('in true vacuum', () => {
  const vacuum = (made: number[], over: Partial<WaterReading> = {}): WaterReading => reading({ vacuum: true, made, ...over });
  test('Oceans raise the sea on the horizon, up to a limit', () => {
    expect(horizon([1, 1, 1, 1, 1])).toBe(0);
    expect(horizon([1, 1, 1, 1, 1, 0])).toBe(0);
    expect(horizon([1, 1, 1, 1, 1, 1])).toBeGreaterThan(0.3);
    expect(horizon([1, 1, 1, 1, 1, Infinity])).toBe(1);
  });
  test('Drops make no Moles there', () => {
    const left = (now: WaterReading): number => {
      const water = new Water(() => 0.05);
      let most = 0;
      for (let i = 0; i < 600; i++) { water.step(1 / 60, now, SIZE); most = Math.max(most, water.moles.length); }
      return most;
    };
    expect(left(reading())).toBeGreaterThan(0);
    expect(left(vacuum([274, 118, 44, 0, 0, 0]))).toBe(0);
  });
  test('another reset while Clouds come by themselves is not a Vaporization', () => {
    const water = new Water(() => 0.4);
    for (let i = 0; i < 60; i++) water.step(1 / 60, vacuum([274, 118, 44, 9, 2, 1], { clouds: 1000 }), SIZE);
    water.step(1 / 60, vacuum([10, 2, 0, 0, 0, 0], { clouds: 1001 }), SIZE);
    expect(water.vapour).toHaveLength(0);
    water.step(1 / 60, vacuum([0, 0, 0, 0, 0, 0], { clouds: 3000 }), SIZE);
    expect(water.vapour.length).toBeGreaterThan(0);
  });
  test('Oceans made without pause light the horizon once a second at most', () => {
    const water = new Water(() => 0.4);
    const lit = new Set<number>();
    for (let i = 0; i < 180; i++) { water.step(1 / 60, vacuum([1, 1, 1, 1, 1, 1 + Math.floor(i / 20)]), SIZE); lit.add(water.rolled); }
    expect(lit.size - 1).toBeLessThanOrEqual(3);
    expect(lit.size).toBeGreaterThan(2);
  });
});
