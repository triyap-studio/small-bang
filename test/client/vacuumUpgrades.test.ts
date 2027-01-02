import { describe, expect, test } from 'vitest';
import type { Item, Kind } from '../../src/client/chamber/upgrades.ts';
import { vacuumHint, vacuumLines, vacuumTitles, type VacuumFacts } from '../../src/client/chamber/vacuumUpgrades.ts';

const item = (kind: Kind, index: number, cost: number, max = 1, scaling = 0): Item => ({ kind, index, name: `${kind}${index}`, level: 0, max, cost, scaling, open: true });
type Over = Partial<VacuumFacts> & { levels?: Record<string, number> };
function facts({ levels = {}, ...over }: Over = {}): VacuumFacts {
  const items = [
    ...[40, 60, 100, 120, 180, 360, 1200, 3600, 12000, 80000, 2.4e6].map((cost, index) => item('upgrades', index, cost)),
    ...[5, 4, 8, 2, 4, 3].map((max, index) => item('researches', index, 1600, max, 400)),
    ...[1, 4, 2, 4, 1, 2].map((max, index) => item('researchesExtra', index, 2000, max, 16000)),
    item('researchesAuto', 1, 136000, 2), item('ASR', 0, 2000, 5),
  ].map((one) => ({ ...one, level: levels[`${one.kind}${one.index}`] ?? 0 }));
  return {
    energy: 0, free: false, max: false, superposition: false, accretion: 0, rank: 0, fission: false, items,
    numbers: {
      particles: ['1', '8'], atoms: ['1', '6'], molecules: ['1', '4'], particle: ['16', '1'], electrons: ['8', '1'], strong: ['16', '1'], deuterium: '1.02', tritium: '20',
      formula: ['1', '1.31'], preons: ['1', '1.5'], impulse: '12', decay: ['12', '30'], auto: 'Preons',
    },
    ...over,
  };
}
const ids = (over: Over = {}): string[] => vacuumLines(facts(over)).map(({ id }) => id).toSorted();
const find = (id: string, over: Over = {}) => vacuumLines(facts({ ...LATE, ...over })).find((line) => line.id === id)!;
const LATE: Over = { superposition: true, accretion: 2, rank: 6, fission: true };

describe('shown when the original shows it', () => {
  test('before Superposition, the first six', () => expect(ids()).toEqual([0, 1, 2, 3, 4, 5].map((i) => `upgrades${i}`)));
  test('then the others, and the first special researches', () => {
    const shown = ids({ superposition: true });
    expect(shown).toEqual(expect.arrayContaining(['upgrades9', 'researches5', 'researchesExtra0', 'researchesExtra2', 'ASR0']));
    for (const id of ['upgrades10', 'researchesExtra1', 'researchesExtra3', 'researchesExtra4', 'researchesExtra5', 'researchesAuto1']) expect(shown).not.toContain(id);
  });
  test('Accretion, then Submerged, then the sixth Rank open the rest', () => {
    expect(ids({ superposition: true, accretion: 1 })).toContain('researchesExtra3');
    expect(ids({ superposition: true, accretion: 1 })).not.toContain('researchesExtra1');
    expect(ids({ superposition: true, accretion: 2 })).toContain('researchesExtra1');
    expect(ids({ superposition: true, rank: 6 })).toEqual(expect.arrayContaining(['researchesExtra4', 'researchesAuto1']));
    expect(ids({ superposition: true, rank: 6 })).not.toContain('researchesExtra5');
    expect(ids({ superposition: true, fission: true })).toContain('upgrades10');
    expect(ids(LATE)).toHaveLength(25);
  });
});

test('what each level of Accretion opens', () => {
  expect(find('researchesExtra2', { accretion: 0 }).effect).toBe('Opens Accretion');
  expect(find('researchesExtra2', { accretion: 1 }).effect).toBe('Opens Submerged');
  expect(find('researchesExtra2', { accretion: 2, levels: { researchesExtra2: 2 } })).toMatchObject({ state: 'owned', effect: 'Opens Accretion and Submerged' });
});

test('a line is as tall for sale and owned', () => {
  const most = facts().numbers;
  const end: Over = { numbers: { ...most, formula: ['7.27', null], preons: ['9', null], decay: ['60', null], auto: null } };
  for (const line of vacuumLines(facts(LATE))) {
    // What only works with another one says so until it is there.
    const others = { upgrades6: 1, upgrades7: 1, upgrades8: 1, researchesExtra4: 1 };
    const sold = find(line.id, { levels: others });
    const owned = find(line.id, { ...end, levels: { ...others, [line.id]: line.max } });
    expect(owned.state, line.id).toBe('owned');
    expect(owned.detail === null, line.id).toBe(sold.detail === null);
  }
});

test('the hint tells what a reset can take, once there is another Stage', () => {
  expect(vacuumHint(facts())).toContain('Energy');
  expect(vacuumHint(facts({ superposition: true }))).not.toContain('Vaporization');
  expect(vacuumHint(facts(LATE))).toContain('Collapse or a Galaxy');
  expect(vacuumHint(facts({ ...LATE, free: true }))).toContain('no longer spend');
});
test('Preons gain more from Deuterium than the others do', () => expect(find('upgrades7').detail).toBe('×1.02 for each one, Preons more'));
test('titles', () => expect(vacuumTitles).toMatchObject({ researchesExtra: 'Special researches', researchesAuto: 'Elements' }));
