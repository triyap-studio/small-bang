import { describe, expect, test } from 'vitest';
import { darkHint, darkLines, darkTitles, type DarkFacts } from '../../src/client/chamber/darkUpgrades.ts';
import { arrange, type Item } from '../../src/client/chamber/upgrades.ts';

const COSTS = { upgrades: [8e12, 2e22], researches: [2e6, 2e9, 8e9, 5e15], researchesExtra: [25, 25, 50, 100, 100] } as const;
const SCALING = { upgrades: [0, 0], researches: [2, 2, 3, 20], researchesExtra: [25, 25, 50, 100, 200] } as const;
type Over = Partial<DarkFacts> & { levels?: Record<string, number> };
function facts({ levels = {}, ...over }: Over = {}): DarkFacts {
  const items: Item[] = [
    ...Object.entries(COSTS).flatMap(([kind, costs]) => costs.map((cost, index) => ({ kind: kind as Item['kind'], index, cost, scaling: SCALING[kind as keyof typeof SCALING][index]!, max: kind === 'upgrades' ? 1 : 20 }))),
    { kind: 'researchesAuto' as const, index: 2, cost: 1200, scaling: 0, max: 4 },
    { kind: 'ASR' as const, index: 0, cost: 8e12, scaling: 0, max: 1 },
  ].map((item) => ({ ...item, name: `${item.kind}${item.index}`, level: levels[`${item.kind}${item.index}`] ?? 0, open: true }));
  return {
    matter: 0, energy: 0, max: false, darkness: false, nucleation: false, resets: true, vacuum: true, items,
    numbers: { makes: '3', strong: '6', unlocks: '6', speed: '1.1', later: ['1', '2'], delay: ['1', '2.5'], planets: ['1', '1.01'], energies: ['1', '2'], galaxies: '1.5', universes: ['1', '1.2'], power: ['0.2', '0.25'], reset: 'Discharge' },
    ...over,
  };
}
const ids = (over: Over = {}): string[] => darkLines(facts(over)).map(({ id }) => id).toSorted();
const LATE: Over = { darkness: true, nucleation: true };
const find = (id: string, over: Over = {}) => darkLines(facts({ ...LATE, ...over })).find((line) => line.id === id)!;

describe('what is shown, when the original shows it', () => {
  test('only Reset automatization before Darkness', () => {
    expect(ids()).toEqual(['researchesAuto2']);
    expect(ids({ levels: { researches0: 20 }, nucleation: true })).toEqual(['researchesAuto2']);
    expect(ids({ resets: false })).toEqual([]);
  });
  test('levels of Dark aggregation open the others', () => {
    const at = (level: number): string[] => ids({ darkness: true, resets: false, levels: { researches0: level } });
    expect(at(9)).toEqual(['ASR0', 'researches0']);
    expect(at(10)).toEqual(['ASR0', 'researches0', 'researches1']);
    expect(at(12)).toEqual(['ASR0', 'researches0', 'researches1', 'researches2']);
    expect(at(20)).toEqual(['ASR0', 'researches0', 'researches1', 'researches2', 'upgrades0']);
  });
  test('Nucleation opens all, one of them only in true vacuum', () => {
    expect(ids(LATE)).toHaveLength(2 + 4 + 5 + 1 + 1);
    expect(ids({ ...LATE, vacuum: false })).not.toContain('upgrades1');
  });
});

test('each line counts with what pays for it', () => {
  const over = { matter: 1e10, energy: 30 };
  expect(find('researches0', over)).toMatchObject({ state: 'ready' });
  expect(find('researches0', over).currency).toBeUndefined();
  expect(find('researchesExtra0', over)).toMatchObject({ state: 'ready', currency: 'Dark energy' });
  expect(find('researchesExtra2', over)).toMatchObject({ state: 'short', missing: 20 });
  expect(find('researches0', { energy: 1e10 }).state).toBe('short');
});

test('"Buy max" counts as the game does', () => {
  // 2e6 then twice as much; 25 then 25 more.
  expect(find('researches0', { max: true, matter: 5.9e6 }).many).toBe(false);
  expect(find('researches0', { max: true, matter: 6e6 }).many).toBe(true);
  expect(find('researchesExtra0', { max: true, energy: 74 }).many).toBe(false);
  expect(find('researchesExtra0', { max: true, energy: 75 }).many).toBe(true);
});

test('a line is as tall in every state, and short enough', () => {
  const end: DarkFacts['numbers'] = { ...facts().numbers, makes: '2', unlocks: null, reset: null, later: ['17', null], delay: ['1.23456e10', null], planets: ['1.05', null], energies: ['5', null], universes: ['123.456', null], power: ['0.4', null] };
  for (const { id } of darkLines(facts(LATE))) {
    for (const change of [{}, { numbers: end }, { matter: Infinity, energy: Infinity }]) {
      const { detail, effect } = find(id, change);
      expect(detail, id).not.toBeNull();
      expect(detail!.length, id).toBeLessThanOrEqual(31);
      expect(effect.length, id).toBeLessThanOrEqual(33);
    }
  }
});

test('what pays and what takes them back is said', () => {
  const titles = (over: Over): string[] => arrange(darkLines(facts(over)), new Set(), darkTitles(facts(over))).map(({ title }) => title);
  expect(titles({})).toEqual(['Resets']);
  expect(titles({ darkness: true })).toEqual(['Researches', 'Resets', 'Automation']);
  expect(titles(LATE)).toEqual(['Upgrades', 'Special researches, paid in Dark energy', 'Researches, lost at Nucleation unless kept', 'Resets', 'Automation']);
  expect(darkHint(facts())).toContain('Strangeness');
  expect(darkHint(facts({ darkness: true }))).not.toContain('Dark energy');
  expect(darkHint(facts(LATE))).toContain('Dark energy');
  // In true vacuum each Stage reset empties all stages; outside it, only its own.
  for (const nucleation of [true, false]) {
    expect(darkHint(facts({ darkness: true, nucleation }))).toContain('Any Stage reset or new Universe');
    expect(darkHint(facts({ darkness: true, nucleation, vacuum: false }))).toContain('A Stage reset from Abyss or a new Universe');
  }
});
