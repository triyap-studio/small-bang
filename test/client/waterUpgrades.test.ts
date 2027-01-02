import { describe, expect, test } from 'vitest';
import { arrange, owned, type Item } from '../../src/client/chamber/upgrades.ts';
import { waterHint, waterLines, waterTitles, type InVacuum, type WaterFacts } from '../../src/client/chamber/waterUpgrades.ts';

const UPGRADES = [10, 1e6, 1e10, 1e3, 1e4, 2e9, 5e20, 1e28];
const RESEARCHES = [[10, 1.366, 8], [400, 5, 8], [1e4, 100, 4], [1e5, 1e3, 4], [1e14, 1e3, 2], [1e22, 1e4, 1]] as const;
const EXTRA = [[1e18, 1e4, 1], [1e12, 1e3, 3], [1e26, 1, 1]] as const;
const NAMES: Record<string, string> = { upgrades3: 'Surface tension', upgrades5: 'Stream', researchesExtra1: 'Rain Clouds' };
const ALL = [true, true, true, true, true];

function facts({ levels = {}, closed = [], ...over }: Partial<WaterFacts> & { levels?: Record<string, number>; closed?: string[] } = {}): WaterFacts {
  const items: Item[] = [
    ...UPGRADES.map((cost, index) => ({ kind: 'upgrades' as const, index, cost, scaling: 0, max: 1 })),
    ...RESEARCHES.map(([cost, scaling, max], index) => ({ kind: 'researches' as const, index, cost, scaling, max })),
    ...EXTRA.map(([cost, scaling, max], index) => ({ kind: 'researchesExtra' as const, index, cost, scaling, max })),
    { kind: 'ASR' as const, index: 0, cost: 1e10, scaling: 0, max: 5 },
  ].map((item) => {
    const id = `${item.kind}${item.index}`;
    return { ...item, name: NAMES[id] ?? id, level: levels[id] ?? 0, open: !closed.includes(id) };
  });
  return {
    drops: 0, max: false, vaporization: false, seen: [true, false, false, false, false], tsunami: false, vacuum: null, items,
    numbers: {
      moles: '3', puddles: '2', drop: '1.04', spread: '1.20', tension: ['1.11', '1.17'], stress: ['1.09', null], rain: ['1.00', '2.50'], storm: '1.05',
      ponds: '44', lakes: '12', seas: '3', morePonds: '44', moreLakes: '12', auto: 'Drops',
    },
    ...over,
  };
}
const ids = (over: Parameters<typeof facts>[0]) => waterLines(facts(over)).map(({ id }) => id);
const find = (id: string, over: Parameters<typeof facts>[0] = {}) => waterLines(facts({ seen: ALL, vaporization: true, tsunami: true, ...over })).find((line) => line.id === id)!;

describe('what is shown, when the original shows it', () => {
  test('at the start', () => expect(ids({})).toEqual(['upgrades0', 'researches0', 'ASR0']));
  test('with Puddles', () => expect(ids({ seen: [true, true, false, false, false] })).toEqual(
    ['upgrades0', 'upgrades3', 'upgrades4', 'upgrades1', 'researches0', 'researches1', 'researches2', 'researches3', 'ASR0']));
  test('with Ponds, then Lakes', () => {
    expect(ids({ seen: [true, true, true, false, false] })).toEqual(expect.arrayContaining(['upgrades5', 'upgrades2', 'researches4']));
    expect(ids({ seen: [true, true, true, false, false] })).not.toContain('upgrades6');
    expect(ids({ seen: [true, true, true, true, false] })).toEqual(expect.arrayContaining(['upgrades6', 'researches5']));
  });
  test('Clouds have their researches once Vaporization is owned, the last one with Seas', () => {
    const clouds = (over: Partial<WaterFacts>) => ids(over).filter((id) => id.startsWith('researchesExtra'));
    expect(clouds({ seen: ALL })).toEqual([]);
    expect(clouds({ vaporization: true })).toEqual(['researchesExtra1', 'researchesExtra0']);
    expect(clouds({ vaporization: true, seen: ALL })).toEqual(['researchesExtra1', 'researchesExtra0', 'researchesExtra2']);
  });
  test('Tsunami only when the game allows it', () => {
    expect(ids({ seen: ALL })).not.toContain('upgrades7');
    expect(ids({ seen: ALL, tsunami: true })).toContain('upgrades7');
  });
});

test('real numbers', () => {
  expect(find('upgrades3').detail).toBe('Puddles ×1.11');
  expect(find('upgrades5').detail).toBe('+44 Puddles');
  expect(find('researches0').effect).toBe('Drops make 3× more Moles');
  expect(find('researches2', { levels: { upgrades3: 1 } }).detail).toBe('Puddles ×1.11 → ×1.17');
  expect(find('researches3', { levels: { upgrades4: 1 } }).detail, 'no level left').toBe('Puddles ×1.09');
  expect(find('researchesExtra1').detail).toBe('Puddles ×1.00 → ×2.50');
});

describe('the state of a line', () => {
  test('the first needs a Drop', () => expect(find('upgrades0', { drops: 50, closed: ['upgrades0'] })).toMatchObject({ state: 'locked', detail: 'Make a Drop first' }));
  test('what does nothing alone says so', () => {
    expect(find('researches2').detail).toBe('Works with Surface tension');
    expect(find('researches4').detail).toBe('Works with Stream');
    expect(find('researchesExtra2').detail).toBe('Works with Rain Clouds');
  });
  test('a line is as tall in every state, bought or lost again', () => {
    for (const { id, max } of waterLines(facts({ seen: ALL, vaporization: true, tsunami: true }))) {
      const tall = find(id).detail === null;
      const auto = { ...facts().numbers, auto: null };
      for (const change of [{ closed: [id] }, { levels: { [id]: max }, numbers: auto }, { levels: { upgrades3: 1, upgrades4: 1, upgrades5: 1, upgrades6: 1, researchesExtra1: 1 } }]) {
        expect(find(id, { drops: 1e30, ...change }).detail === null, id).toBe(tall);
      }
    }
  });
  test('"Buy max" when two levels are affordable: each multiplies the price', () => {
    expect(find('researches1', { max: true, drops: 2399 }).many).toBe(false);
    expect(find('researches1', { max: true, drops: 2400 }).many).toBe(true);
    expect(find('researches1', { max: false, drops: 2400 }).many).toBe(false);
  });
  test('endless Drops', () => {
    for (const line of waterLines(facts({ seen: ALL, vaporization: true, drops: Infinity }))) expect(line).toMatchObject({ state: 'ready', filled: 1, missing: 0 });
  });
});

test('the groups, and what Vaporization takes back', () => {
  const titles = (over: Parameters<typeof facts>[0]): string[] => { const all = waterLines(facts(over)); return arrange(all, owned(all), waterTitles(facts(over))).map(({ title }) => title); };
  expect(titles({})).toEqual(['Upgrades', 'Researches', 'Automation']);
  expect(titles({ vaporization: true, levels: { upgrades2: 1 }, seen: ALL })).toEqual(['Upgrades, lost at each Vaporization', 'Clouds', 'Researches', 'Automation', 'Owned']);
  expect(waterHint(facts())).toBe('Upgrades cost Drops, like your Puddles do.');
  expect(waterHint(facts({ vaporization: true }))).toBe('Upgrades cost Drops. Vaporization takes them back; researches stay.');
});

test('the title changes, the group stays the same one: its lines are not made again', () => {
  const keys = (vaporization: boolean) => { const over = facts({ vaporization, seen: ALL }); return arrange(waterLines(over), new Set(), waterTitles(over)).map(({ key }) => key); };
  expect(keys(false)[0]).toBe('upgrades');
  expect(keys(true)[0]).toBe('upgrades');
});

describe('in true vacuum', () => {
  const vacuum: InVacuum = {
    tide: false, megatsunami: false, accretion: false, jeans: false, automatic: false, spared: false, levels: [0, 0], oceans: '2', moreSeas: '7', clouds: null, stars: ['1', '5'], nebulas: ['1', '5'],
  };
  const all: InVacuum = { ...vacuum, tide: true, megatsunami: true, accretion: true, jeans: true, automatic: true, clouds: ['1', '2.5'] };
  const extra: Item[] = [
    { kind: 'upgrades' as const, index: 8 }, { kind: 'researches' as const, index: 6 }, { kind: 'researchesExtra' as const, index: 3 }, { kind: 'researchesExtra' as const, index: 4 }, { kind: 'researchesAuto' as const, index: 0 },
  ].map((one) => ({ ...one, name: 'x', level: 0, max: 1, cost: 1, scaling: 0, open: true }));
  const LATE = { seen: ALL, vaporization: true, tsunami: true };
  const shown = (one: InVacuum) => { const base = facts({ ...LATE, vacuum: one }); return waterLines({ ...base, items: [...base.items, ...extra] }); };
  const line = (id: string, one: InVacuum) => shown(one).find((each) => each.id === id)!;
  const ONLY = ['upgrades8', 'researches6', 'researchesExtra3', 'researchesExtra4', 'researchesAuto0'];

  test('what only it has comes when the game shows it', () => {
    for (const id of ONLY) { expect(line(id, vacuum), id).toBeUndefined(); expect(line(id, all), id).toBeDefined(); }
  });
  test('Drops no longer make Moles', () => {
    expect(line('upgrades0', all).effect).toContain('Tritium');
    expect(line('researches0', all).effect).toBe('Drops speed up Tritium 3× more');
  });
  test('each level of a lent boost says what it adds', () => {
    const says = [0, 1, 2, 3].map((level) => line('researchesExtra3', { ...all, levels: [level, 0] }).effect);
    expect(says).toEqual(['Surface tension boosts Stars', 'Surface stress boosts Stars too', 'Surface stress fully boosts Stars', 'Surface tension and stress boost Stars']);
  });
  test('Natural Vaporization gives Clouds only once the game does', () => {
    expect(line('researchesExtra0', all).detail).toBe('1% → 2.5% a second');
    expect(line('researchesExtra0', vacuum).effect).toBe('Spent Drops count for Clouds too');
  });
  test('the hint tells what other Stages take', () => {
    expect(waterHint(facts({ ...LATE, vacuum: all }))).toContain('Collapse');
    expect(waterHint(facts({ ...LATE, vacuum: { ...all, spared: true } }))).not.toMatch(/Rank|Collapse/);
    expect(waterHint(facts({ vacuum }))).not.toContain('Vaporization');
  });
});
