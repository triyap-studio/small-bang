import { describe, expect, test } from 'vitest';
import { galaxyHint, galaxyLines, galaxyTitles, type GalaxyFacts } from '../../src/client/chamber/galaxyUpgrades.ts';
import { arrange, type Item } from '../../src/client/chamber/upgrades.ts';

const COSTS = { upgrades: [1e56, 1e60, 1e120, 1e150, 1e240, 1e260], researches: [1e54, 1e58], researchesExtra: [1e80] } as const;
type Over = Partial<GalaxyFacts> & { levels?: Record<string, number>; closed?: string[] };
function facts({ levels = {}, closed = [], ...over }: Over = {}): GalaxyFacts {
  const items: Item[] = [
    ...Object.entries(COSTS).flatMap(([kind, costs]) => costs.map((cost, index) => ({ kind: kind as Item['kind'], index, cost, scaling: kind === 'researches' ? 1e8 : 0, max: kind === 'researches' ? 3 : 1 }))),
    { kind: 'ASR' as const, index: 0, cost: 1e56, scaling: 0, max: 3 },
  ].map((item) => {
    const id = `${item.kind}${item.index}`;
    return { ...item, name: id, level: levels[id] ?? 0, open: !closed.includes(id) };
  });
  return {
    dust: 0, max: false, opened: [false, false, false], galaxies: false, merge: false, universes: -1, bound: false, items,
    numbers: { nebulas: '3', clusters: '2', galaxy: ['6', '6.5'], burst: '1000', makes: 'Main sequence', boosts: 'Red supergiants', auto: undefined },
    ...over,
  };
}
const LATE: Over = { opened: [true, true, true], galaxies: true, merge: true, universes: 2, bound: true };
const ids = (over: Over = {}): string[] => galaxyLines(facts(over)).map(({ id }) => id).toSorted();
const find = (id: string, over: Over = {}) => galaxyLines(facts({ ...LATE, ...over })).find((line) => line.id === id)!;
const numbers = (over: Partial<GalaxyFacts['numbers']>): GalaxyFacts['numbers'] => ({ ...facts().numbers, ...over });

describe('what is shown, when the original shows it', () => {
  test('nothing but Auto Structures on a first visit', () => expect(ids()).toEqual(['ASR0']));
  test('each milestone opens its own', () => {
    expect(ids({ opened: [true, false, false] })).toEqual(['ASR0', 'researches0', 'upgrades0']);
    expect(ids({ opened: [false, true, false] })).toEqual(['ASR0', 'researches1', 'upgrades1']);
    expect(ids({ opened: [false, false, true] })).toEqual(['ASR0', 'researchesExtra0']);
  });
  test('with Galaxies, then Merge, then Universes', () => {
    expect(ids({ galaxies: true })).toEqual(['ASR0', 'upgrades2']);
    expect(ids({ merge: true }), 'Merge needs Galaxies too').toEqual(['ASR0']);
    expect(ids({ galaxies: true, merge: true })).toEqual(['ASR0', 'upgrades2', 'upgrades3']);
    expect(ids({ universes: 0 })).toEqual(['ASR0']);
    expect(ids({ universes: 1 })).toEqual(['ASR0', 'upgrades4', 'upgrades5']);
  });
  test('all of them at the end', () => expect(ids(LATE)).toHaveLength(6 + 2 + 1 + 1));
});

test('real numbers', () => {
  expect(find('upgrades0').effect).toBe('Nebulas are 3× stronger');
  expect(find('upgrades2').detail).toBe('×6 → ×6.5 each');
  expect(find('upgrades2', { closed: ['upgrades2'] })).toMatchObject({ state: 'locked', detail: 'Needs a Galaxy first' });
  expect(find('upgrades2', { levels: { upgrades2: 1 }, numbers: numbers({ galaxy: ['6.5', null] }) }).detail).toBe('×6.5 each');
  expect(find('researchesExtra0', { closed: ['researchesExtra0'] }).detail).toBe('Needs Gravitational bound');
  expect(find('researches0').detail).toBe('Also make Main sequence');
  expect(find('researches1', { numbers: numbers({ boosts: null }) }).detail).toBe('They boost all four stars');
});

test('a line is as tall in every state', () => {
  for (const { id, max } of galaxyLines(facts(LATE))) {
    const none = find(id).detail === null;
    for (const change of [{ closed: [id] }, { levels: { [id]: max }, numbers: numbers({ makes: null, boosts: null, auto: null }) }, { dust: Infinity }]) expect(find(id, change).detail === null, id).toBe(none);
    expect((find(id).detail ?? '').length, id).toBeLessThanOrEqual(31);
  }
});

test('endless Stardust', () => {
  for (const line of galaxyLines(facts({ ...LATE, dust: Infinity }))) expect(line).toMatchObject({ state: 'ready', filled: 1, missing: 0 });
});

test('what takes the upgrades back is said', () => {
  const titles = (over: Over): string[] => arrange(galaxyLines(facts(over)), new Set(), galaxyTitles(facts(over))).map(({ title }) => title);
  const two = [true, true, false] as [boolean, boolean, boolean];
  expect(titles({ opened: two })).toEqual(['Upgrades, lost at each Collapse', 'Researches, lost at each Collapse', 'Automation']);
  expect(titles({ opened: two, bound: true })).toEqual(['Upgrades', 'Researches', 'Automation']);
  expect(titles(LATE)).toEqual(['Upgrades, lost at each Galaxy', 'Special research', 'Researches, lost at each Galaxy', 'Automation']);
  expect(galaxyHint(facts())).toContain('Milestones');
  expect(galaxyHint(facts({ opened: two }))).toContain('Collapse takes them back');
  expect(galaxyHint(facts({ opened: two, bound: true }))).toContain('does not touch');
  expect(galaxyHint(facts(LATE))).toContain('but not Merge');
  expect(galaxyHint(facts({ ...LATE, merge: false }))).not.toContain('Merge');
});
