import { describe, expect, test } from 'vitest';
import { starHint, starLines, starTitles, type StarFacts } from '../../src/client/chamber/starUpgrades.ts';
import { arrange, owned, type Item } from '../../src/client/chamber/upgrades.ts';

const COUNTS = { upgrades: [1e2, 1e3, 1e10, 1e54, 1e140], researches: [1e3, 5e4, 1e8, 1e11, 1e28], researchesExtra: [4e4, 2e9, 1e50] } as const;
type Over = Partial<StarFacts> & { levels?: Record<string, number>; closed?: string[]; waiting?: string[]; elements?: number };
/** `elements`: how many of them the game lets be bought. */
function facts({ levels = {}, closed = [], waiting = [], elements = 0, ...over }: Over = {}): StarFacts {
  const items: Item[] = [
    ...Object.entries(COUNTS).flatMap(([kind, costs]) => costs.map((cost, index) => ({ kind: kind as Item['kind'], index, cost, scaling: kind === 'upgrades' ? 0 : 10, max: kind === 'upgrades' ? 1 : 3 }))),
    ...Array.from({ length: 30 }, (_, i) => ({ kind: 'elements' as const, index: i + 1, cost: 10 ** (i + 3), scaling: 0, max: 1 })),
    { kind: 'ASR' as const, index: 0, cost: 1e6, scaling: 0, max: 4 },
  ].map((item) => {
    const id = `${item.kind}${item.index}`;
    const open = !closed.includes(id) && (item.kind !== 'elements' || item.index <= elements);
    return { ...item, name: id, level: levels[id] ?? (waiting.includes(id) ? 1 : 0), open, waits: waiting.includes(id) };
  });
  return {
    dust: 0, max: false, loses: true, remnants: [false, false, false], opened: 0, nucleosynthesis: false, heaviest: 0, needs: {}, items,
    numbers: { planets: ['1.00', '1.40'], each: ['1', '1.01'], burst: ['1.00', '2.10'], transfer: '1.2', nova: '0.23', carbon: '1.5', chromium: '1.70', beryllium: '1.4', auto: 'Brown dwarfs' },
    ...over,
  };
}
const LATE: Over = { remnants: [true, true, true], opened: 3, nucleosynthesis: true, heaviest: 26, elements: 30 };
const ids = (over: Over = {}): string[] => starLines(facts(over)).map(({ id }) => id);
const find = (id: string, over: Over = {}) => starLines(facts({ ...LATE, ...over })).find((line) => line.id === id)!;
const numbers = (over: Partial<StarFacts['numbers']>): StarFacts['numbers'] => ({ ...facts().numbers, ...over });

describe('what is shown, when the original shows it', () => {
  test('at first', () => expect(ids().toSorted()).toEqual(['ASR0', 'researches0', 'researches1', 'researches2', 'researchesExtra0', 'upgrades0', 'upgrades1', 'upgrades2']));
  test('with remnants', () => {
    const added = (over: Over): string[] => ids(over).filter((id) => !ids().includes(id)).toSorted();
    expect(added({ remnants: [true, false, false] })).toEqual(['researchesExtra1']);
    expect(added({ remnants: [true, false, false], opened: 2 })).toEqual(['researches3', 'researchesExtra1', 'researchesExtra2']);
    expect(added({ remnants: [false, false, true], opened: 2 })).toEqual(['researches4']);
  });
  test('with milestones', () => {
    expect(ids({ opened: 3 })).toContain('upgrades3');
    expect(ids({ nucleosynthesis: true })).toContain('upgrades4');
  });
  test('Elements: those that can be bought, and after the tenth only the next three', () => {
    const shown = (over: Over): number => ids(over).filter((id) => id.startsWith('elements')).length;
    expect(shown({ elements: 5 })).toBe(5);
    expect(shown({ elements: 26 })).toBe(10);
    expect(shown({ elements: 26, heaviest: 9 })).toBe(12);
    expect(shown({ elements: 26, heaviest: 23 })).toBe(26);
    expect(shown({ elements: 28, heaviest: 26 })).toBe(28);
  });
  test('all of them at the end', () => expect(ids(LATE)).toHaveLength(5 + 5 + 3 + 30 + 1));
});

test('what closes a line, and only while it is closed', () => {
  const needs = { upgrades1: 'Needs 0.076 Solar mass' };
  expect(find('upgrades1', { needs, closed: ['upgrades1'] })).toMatchObject({ state: 'locked', detail: 'Needs 0.076 Solar mass' });
  expect(find('upgrades1', { needs }).detail).toBe('Each one is a boost');
});

test('real numbers', () => {
  expect(find('researches0').detail).toBe('Stars ×1.00 → ×1.40');
  expect(find('researches0', { numbers: numbers({ planets: ['9.00', null] }) }).detail).toBe('Stars ×9.00');
  expect(find('researches1').detail).toBe('×1 → ×1.01 each');
  expect(['0.23', '', null].map((nova) => find('researchesExtra0', { numbers: numbers({ nova }) }).detail)).toEqual(['It needs 0.23 Solar mass', 'You have the Solar mass', 'All of them']);
  expect(find('ASR0', { numbers: numbers({ auto: undefined }) }).detail).toBe('Next: still unknown');
});

test('every line that can be closed has a detail, and it fits', () => {
  for (const line of starLines(facts(LATE))) {
    if (line.kind === 'upgrades' || line.kind === 'researches') expect(line.detail, line.id).not.toBeNull();
    expect((line.detail ?? '').length, line.id).toBeLessThanOrEqual(31);
  }
});

test('an Element that waits for a Collapse stays where it was bought, then joins the others', () => {
  const groups = (over: Over): Record<string, string[]> => {
    const all = starLines(facts({ elements: 2, ...over }));
    return Object.fromEntries(arrange(all, owned(all), starTitles(facts(over))).map(({ key, lines }) => [key, lines.map(({ id }) => id)]));
  };
  expect(groups({ waiting: ['elements1'] })).toMatchObject({ elements: ['elements1', 'elements2'] });
  expect(groups({ waiting: ['elements1'] })).not.toHaveProperty('owned');
  expect(groups({ levels: { elements1: 1 } })).toMatchObject({ elements: ['elements2'], owned: ['elements1'] });
});

test('what an Element does stays a secret until it was made once, and the line is as tall', () => {
  const secret = (id: string, over: Over = {}) => find(id, { heaviest: 4, elements: 10, ...over });
  expect(secret('elements7')).toMatchObject({ effect: 'Effect not known yet', detail: null, affects: 'all' });
  expect(secret('elements6')).toMatchObject({ effect: 'Effect not known yet', detail: 'Make it to find out', affects: 'all' });
  expect(secret('elements4').effect).toBe('All stars are 1.4× stronger');
  expect(secret('elements6', { waiting: ['elements6'] }).detail).toBe('Their boost ^1.5');
  expect(secret('elements7', { levels: { elements7: 1 } }).effect).toBe('Star system: 2 more levels');
});

test('a waiting Element is not for sale again', () => expect(find('elements1', { dust: 1e9, waiting: ['elements1'] }).state).toBe('owned'));

test('endless Stardust', () => {
  for (const line of starLines(facts({ ...LATE, dust: Infinity }))) expect(line).toMatchObject({ state: 'ready', filled: 1, missing: 0 });
});

test('the groups, and what a Collapse takes back', () => {
  const titles = (over: Over): string[] => arrange(starLines(facts(over)), new Set(), starTitles(facts(over))).map(({ title }) => title);
  expect(titles({ elements: 5 })).toEqual(['Upgrades', 'Elements', 'Special researches', 'Researches, lost at each Collapse', 'Automation']);
  expect(titles({ loses: false })).toEqual(['Upgrades', 'Special researches', 'Researches', 'Automation']);
  expect(starHint(facts())).toContain('Collapse');
  expect(starHint(facts({ loses: false }))).not.toContain('Collapse');
});
