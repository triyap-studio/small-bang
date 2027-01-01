import { describe, expect, test } from 'vitest';
import { arrange, fitsBeside, hint, lines, owned as ownedOnes, type Facts, type Item } from '../../src/client/chamber/upgrades.ts';

const PRICES = { 2: 12, 3: 36, 4: 120, 5: 240, 6: 480, 7: 1600, 8: 3200, 9: 20800 };
const RESEARCHES = [[600, 200, 5], [2000, 400, 4], [4000, 2000, 8], [4000, 12000, 2], [6000, 4000, 4], [6000, 6000, 3]] as const;

const NAMES: Record<string, string> = { upgrades6: 'Protium', upgrades7: 'Deuterium', upgrades8: 'Tritium' };

/** The game at its first upgrades. `levels` and `closed` by line. */
function facts({ levels = {}, closed = [], ...over }: Partial<Facts> & { levels?: Record<string, number>; closed?: string[] } = {}): Facts {
  const items: Item[] = [
    ...Object.entries(PRICES).map(([index, cost]) => ({ kind: 'upgrades' as const, index: Number(index), cost, scaling: 0, max: 1 })),
    ...RESEARCHES.map(([cost, scaling, max], index) => ({ kind: 'researches' as const, index, cost, scaling, max })),
    { kind: 'ASR' as const, index: 0, cost: 2000, scaling: 0, max: 3 },
  ].map((item) => ({ ...item, name: NAMES[`${item.kind}${item.index}`] ?? `${item.kind}${item.index}`, level: levels[`${item.kind}${item.index}`] ?? 0, open: !closed.includes(`${item.kind}${item.index}`) }));
  return {
    energy: 0, free: false, max: false, superposition: false, items,
    numbers: { particle: ['120', '15'], atoms: ['1.55', '6.20'], molecules: ['0.15', '0.60'], deuterium: '1.02', tritium: '20', auto: 'Particles' },
    ...over,
  };
}
const find = (id: string, over: Parameters<typeof facts>[0]) => lines(facts(over)).find((line) => line.id === id)!;

describe('what is shown', () => {
  test('before Superposition, only the first four', () => expect(lines(facts()).map(({ id }) => id)).toEqual(['upgrades2', 'upgrades3', 'upgrades4', 'upgrades5']));
  test('after it, all fifteen', () => expect(lines(facts({ superposition: true }))).toHaveLength(15));
  test('real numbers', () => {
    expect(find('upgrades2', {}).detail).toBe('Price: 120 → 15');
    expect(find('upgrades3', {}).detail).toBe('1.55 → 6.20 a second');
    expect(find('upgrades4', {}).detail).toBe('0.15 → 0.60 a second');
    expect(find('upgrades7', { superposition: true }).detail).toBe('×1.02 for each one');
    expect(find('researches2', { superposition: true }).effect).toBe('Molecules make molecules 20× faster');
    expect(find('ASR0', { superposition: true }).detail).toBe('Next: Particles');
  });
});

describe('the state of a line', () => {
  test('locked says what it needs, even with enough Energy', () => {
    expect(find('upgrades3', { energy: 1e6, closed: ['upgrades3'] })).toMatchObject({ state: 'locked', detail: 'Needs an atom first' });
    expect(find('upgrades4', { energy: 1e6, closed: ['upgrades4'] })).toMatchObject({ state: 'locked', detail: 'Needs a molecule first' });
  });
  test('too expensive: what is missing', () => expect(find('upgrades4', { energy: 117 })).toMatchObject({ state: 'short', missing: 3, filled: 117 / 120 }));
  test('exactly the price is enough', () => expect(find('upgrades2', { energy: 12 }).state).toBe('ready'));
  test('the last level is owned', () => {
    expect(find('ASR0', { superposition: true, energy: 1e6, levels: { ASR0: 3 } }).state).toBe('owned');
  });
  test('a line is as tall locked, for sale and owned: nothing moves under the pointer', () => {
    const over = { superposition: true, energy: 1e6 };
    for (const id of ['upgrades2', 'upgrades3', 'upgrades4', 'upgrades5', 'upgrades7', 'ASR0']) {
      const level = id === 'ASR0' ? 3 : 1;
      for (const change of [{}, { closed: [id] }, { levels: { [id]: level } }]) expect(find(id, { ...over, ...change }).detail, id).not.toBeNull();
    }
    const numbers = { ...facts().numbers, auto: null };
    expect(find('ASR0', { ...over, numbers, levels: { ASR0: 3 } }).detail).toBe('All three');
  });
  test('what does nothing alone says so', () => {
    const over = { superposition: true };
    expect(find('researches0', over).detail).toBe('Works once you own Protium');
    expect(find('researches1', over).detail).toBe('Works once you own Deuterium');
    for (const id of ['upgrades9', 'researches2', 'researches5']) expect(find(id, over).detail).toBe('Works once you own Tritium');
    expect(find('researches0', { ...over, levels: { upgrades6: 1 } }).detail).toBeNull();
  });
  test('"Buy max" only when two levels are affordable', () => {
    const many = (over: Partial<Facts>): boolean => find('researches0', { superposition: true, ...over }).many;
    expect(many({ max: true, energy: 1399 })).toBe(false);
    expect(many({ max: true, energy: 1400 })).toBe(true);
    expect(many({ max: false, energy: 1400 })).toBe(false);
    expect(many({ max: true, free: true, energy: 800 })).toBe(true);
    expect(many({ max: true, energy: 1e6, levels: { researches0: 4 } } as Partial<Facts>)).toBe(false);
    expect(find('ASR0', { superposition: true, max: true, energy: 1e6 }).many, 'the game buys it one level at a time').toBe(false);
  });
  test('endless Energy', () => {
    for (const line of lines(facts({ superposition: true, energy: Infinity }))) expect(line).toMatchObject({ state: 'ready', filled: 1, missing: 0 });
  });
});

describe('the order', () => {
  const owned = { upgrades2: 1, upgrades3: 1 };
  const shape = (...groups: ReturnType<typeof arrange>) => groups.map(({ title, lines: all }) => [title, ...all.map(({ id }) => id)]);
  test('owned ones go last, except the one just bought', () => {
    expect(shape(...arrange(lines(facts({ levels: owned })), new Set(['upgrades2'])))).toEqual([['Upgrades', 'upgrades3', 'upgrades4', 'upgrades5'], ['Owned', 'upgrades2']]);
    expect([...ownedOnes(lines(facts({ levels: owned })))]).toEqual(['upgrades2', 'upgrades3']);
  });
  test('one that is lost stays where it was, as long as it is said to be there', () => {
    expect(shape(...arrange(lines(facts()), new Set(['upgrades2'])))).toEqual([['Upgrades', 'upgrades3', 'upgrades4', 'upgrades5'], ['Owned', 'upgrades2']]);
  });
  test('no empty group', () => {
    expect(arrange(lines(facts()), new Set()).map(({ title }) => title)).toEqual(['Upgrades']);
    expect(arrange(lines(facts({ superposition: true })), new Set()).map(({ title }) => title)).toEqual(['Upgrades', 'Researches', 'Automation']);
  });
});

test.each([[1280, 16, true], [1088, 16, true], [1087, 16, false], [1280, 32, false], [360, 16, false]])('%i px with text of %i: beside is %s', (width, rem, beside) => {
  expect(fitsBeside(width, rem)).toBe(beside);
});

test('the sentence about Energy', () => {
  expect(hint(facts())).toBe('Structures you make give Energy. Spend it here.');
  expect(hint(facts({ superposition: true }))).toBe('Structures you make give Energy. Discharge lets you earn it again; upgrades stay.');
  expect(hint(facts({ superposition: true, free: true }))).toBe('Upgrades no longer spend Energy, you only need to have it.');
});
