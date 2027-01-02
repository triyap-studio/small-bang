import { describe, expect, test } from 'vitest';
import { dustHint, dustLines, dustTitles, type DustFacts, type DustInVacuum } from '../../src/client/chamber/dustUpgrades.ts';
import { arrange, owned, revealed, type Item } from '../../src/client/chamber/upgrades.ts';

const UPGRADES = [1e-16, 1e-13, 1e-13, 1, 1e14, 1e17, 1e10, 1e22, 1e22, 1e23, 1e9, 1e26, 1e29];
const RESEARCHES = [[1e-16, 11, 9], [1e-15, 111, 3], [1e-5, 22, 8], [1e2, 10, 8], [1e10, 100, 2], [1e11, 100, 2], [1e15, 10, 6], [1e14, 1e4, 4], [1e12, 1e3, 4]] as const;
const EXTRA = [[1e-18, 10, 18], [1e-7, 100, 6], [1e26, 1, 1], [1e9, 1e5, 5]] as const;
const NAMES: Record<string, string> = { upgrades0: 'Brownian motion', upgrades1: 'Gas', upgrades6: 'Magma ocean' };

function facts({ levels = {}, closed = [], ...over }: Partial<DustFacts> & { levels?: Record<string, number>; closed?: string[] } = {}): DustFacts {
  const items: Item[] = [
    ...UPGRADES.map((cost, index) => ({ kind: 'upgrades' as const, index, cost, scaling: 0, max: 1 })),
    ...RESEARCHES.map(([cost, scaling, max], index) => ({ kind: 'researches' as const, index, cost, scaling, max })),
    ...EXTRA.map(([cost, scaling, max], index) => ({ kind: 'researchesExtra' as const, index, cost, scaling, max })),
    { kind: 'ASR' as const, index: 0, cost: 1e-7, scaling: 0, max: 4 },
  ].map((item) => {
    const id = `${item.kind}${item.index}`;
    return { ...item, name: NAMES[id] ?? id, level: levels[id] ?? 0, open: !closed.includes(id) };
  });
  return {
    mass: 0, max: false, rank: 1, loses: true, planetesimal: false, field: false, equilibrium: false, vacuum: null, items,
    numbers: {
      dust: ['1.01', '1.02'], planetesimal: ['1.02', null], protoplanet: '1.02', gas: ['5.20', '6.10'], magma: ['2', '3'], pebbles: ['8', '16'], gravity: ['1.00', '4.50'],
      rank: ['1.00', '1.37'], boost: '1.11', higher: true, satellitePrice: ['5', '10'], satellites: ['1.21', '1.30'], auto: 'Cosmic dust',
    },
    ...over,
  };
}
const ids = (over: Parameters<typeof facts>[0]) => dustLines(facts(over)).map(({ id }) => id);
const LATE = { rank: 5, planetesimal: true, field: true, equilibrium: true };
const find = (id: string, over: Parameters<typeof facts>[0] = {}) => dustLines(facts({ ...LATE, ...over })).find((line) => line.id === id)!;

describe('what is shown, when the original shows it', () => {
  test('nothing but Auto Structures before the first Rank', () => expect(ids({ rank: 0, planetesimal: true, field: true })).toEqual(['ASR0']));
  test('at each Rank', () => {
    const added = [1, 2, 3, 4, 5].map((rank) => ids({ rank }).filter((id) => !ids({ rank: rank - 1 }).includes(id)).toSorted());
    expect(added).toEqual([
      ['researches0', 'researches1', 'upgrades0', 'upgrades1'],
      ['researchesExtra0', 'upgrades2'],
      ['researches4', 'researches5', 'researchesExtra1', 'upgrades4'],
      ['researches6', 'researches7', 'researchesExtra2', 'upgrades5', 'upgrades6', 'upgrades8', 'upgrades9'],
      ['researches8', 'researchesExtra3', 'upgrades10', 'upgrades11', 'upgrades12'],
    ]);
  });
  test('with the first Planetesimal', () => {
    const added = ids({ rank: 2, planetesimal: true }).filter((id) => !ids({ rank: 2 }).includes(id));
    expect(added.toSorted()).toEqual(['researches2', 'researches3', 'upgrades3']);
  });
  test('with Gravitational field', () => {
    const added = ids({ rank: 3, field: true }).filter((id) => !ids({ rank: 3 }).includes(id));
    expect(added.toSorted()).toEqual(['researches6', 'upgrades5']);
  });
  test('Hydrostatic equilibrium only when the game allows it', () => {
    expect(ids({ rank: 4 })).not.toContain('upgrades7');
    expect(ids({ rank: 4, equilibrium: true })).toContain('upgrades7');
  });
  test('all of them at the end', () => expect(ids(LATE)).toHaveLength(13 + 9 + 4 + 1));
});

test('real numbers', () => {
  expect(find('upgrades0').detail).toBe('×1.01 for each one');
  expect(find('researches1', { levels: { upgrades0: 1 } }).detail).toBe('×1.01 → ×1.02 each');
  expect(find('researches4', { levels: { upgrades3: 1 } }).detail, 'no level left').toBe('×1.02 each');
  expect(find('upgrades6').effect).toBe('Cosmic dust is 2× stronger');
  expect(find('upgrades11').detail).toBe('×5 each time, not ×10');
  expect(find('upgrades12').detail).toBe('×1.21 → ×1.30');
  expect(find('researchesExtra0', { numbers: { ...facts().numbers, higher: false } }).detail, 'the last Rank').toBe('All its levels are open');
  expect(find('researches6').detail).toBe('×1.00 → ×4.50');
});

test('Auto Structures never names what the game keeps unknown', () => {
  const next = (auto: string | null | undefined) => find('ASR0', { numbers: { ...facts().numbers, auto } }).detail;
  expect(next('Planetesimals')).toBe('Next: Planetesimals');
  expect(next(undefined)).toBe('Next: still unknown');
  expect(next(null)).toBe('All four');
});

describe('the state of a line', () => {
  test('what does nothing alone says so', () => {
    expect(find('researches1').detail).toBe('Works with Brownian motion');
    expect(find('researches7').detail).toBe('Works with Magma ocean');
    expect(find('researchesExtra3').detail).toBe('Works with Gas');
  });
  test('a line is as tall in every state, bought or lost again', () => {
    for (const { id, max } of dustLines(facts(LATE))) {
      const tall = find(id).detail === null;
      for (const change of [{ closed: [id] }, { levels: { [id]: max }, numbers: { ...facts().numbers, auto: null } }, { levels: { upgrades0: 1, upgrades1: 1, upgrades3: 1, upgrades6: 1, upgrades10: 1 } }]) {
        expect(find(id, { mass: 1e35, ...change }).detail === null, id).toBe(tall);
      }
    }
  });
  test('"Buy max" when two levels are affordable: each multiplies the price', () => {
    expect(find('researches3', { max: true, mass: 1099 }).many).toBe(false);
    expect(find('researches3', { max: true, mass: 1100 }).many).toBe(true);
  });
  test('tiny and endless Mass', () => {
    expect(find('upgrades0', { mass: 1e-17 })).toMatchObject({ state: 'short', filled: 0.1 });
    for (const line of dustLines(facts({ ...LATE, mass: Infinity }))) expect(line).toMatchObject({ state: 'ready', filled: 1, missing: 0 });
  });
});

test('the groups, and what a Rank takes back', () => {
  const titles = (over: Parameters<typeof facts>[0]): string[] => { const all = dustLines(facts(over)); return arrange(all, owned(all), dustTitles(facts(over))).map(({ title }) => title); };
  expect(titles({ rank: 0 })).toEqual(['Automation']);
  expect(titles({ rank: 2, levels: { upgrades0: 1 } })).toEqual(['Upgrades, lost at each Rank', 'Rank', 'Researches, lost at each Rank', 'Automation', 'Owned']);
  expect(titles({ ...LATE, loses: false })).toEqual(['Upgrades', 'Rank', 'Researches', 'Automation']);
  expect(dustHint(facts({ rank: 0 }))).toContain('free');
  expect(dustHint(facts())).toContain('takes them back');
  expect(dustHint(facts({ ...LATE, loses: false }))).not.toContain('Rank');
});

test('a Rank while the pointer is on the list: what it unlocks waits, nothing moves', () => {
  const before = dustLines(facts({ rank: 3, planetesimal: true }));
  const known = new Set(before.map(({ id }) => id));
  const order = (lines: typeof before): string[] => arrange(lines, new Set(), dustTitles(facts()), known).flatMap((group) => group.lines.map(({ id }) => id));
  expect(order(dustLines(facts({ rank: 4, planetesimal: true })))).toEqual(order(before));
});

test('buying from the list shows what it unlocks, not what was still waiting', () => {
  const set = (...ids: string[]): Set<string> => new Set(ids);
  expect(revealed(set('a', 'b'), set('a', 'b', 'waiting'), set('a', 'b', 'waiting', 'unlocked'))).toEqual(set('a', 'b', 'unlocked'));
  expect(revealed(set('a', 'b'), set('a', 'b', 'waiting'), set('a', 'waiting'))).toEqual(set('a'));
});

describe('in true vacuum', () => {
  const vacuum: DustInVacuum = { gravity: false, submersion: false, armor: false, automatic: false, collapse: false, vaporized: false, unlimited: false, clusters: '1.50', puddles: ['1.00', '5.19'], limit: '8e46', delay: '2.50' };
  const all: DustInVacuum = { ...vacuum, gravity: true, submersion: true, armor: true, automatic: true, collapse: true };
  const extra: Item[] = ([['upgrades', 13], ['researchesExtra', 4], ['researchesExtra', 5], ['researchesAuto', 0]] as const)
    .map(([kind, index]) => ({ kind, index, name: 'x', level: 0, max: 1, cost: 1, scaling: 0, open: true }));
  const shown = (one: DustInVacuum) => { const base = facts({ ...LATE, rank: 7, vacuum: one }); return dustLines({ ...base, items: [...base.items, ...extra] }); };
  const line = (id: string, one: DustInVacuum) => shown(one).find((each) => each.id === id)!;

  test('what only it has comes when the game shows it', () => {
    for (const { kind, index } of extra) {
      const id = `${kind}${index}`;
      expect(line(id, vacuum), id).toBeUndefined();
      expect(line(id, all), id).toBeDefined();
    }
  });
  test('before the first Rank, the first ones are there but closed', () => {
    const closed = ['upgrades0', 'upgrades1', 'researches0', 'researches1'];
    const lines = dustLines(facts({ rank: 0, vacuum, closed })).filter(({ id }) => id !== 'ASR0');
    expect(lines.map(({ id }) => id)).toEqual(closed);
    expect(lines.every(({ state }) => state === 'locked')).toBe(true);
    expect(lines[0]!.detail).toBe('Take a Rank first');
  });
  test('Tidal force unlocks a structure there', () => {
    expect(line('upgrades11', vacuum)).toMatchObject({ affects: 'subsatellite', effect: 'Unlocks Subsatellites' });
    expect(find('upgrades11').affects).toBe('satellite');
  });
  test('Ablative armor says what its next level does', () => {
    expect(line('researchesExtra5', all)).toMatchObject({ effect: 'Cosmic dust has no limit any more', detail: 'Its limit: 8e46' });
    expect(line('researchesExtra5', { ...all, unlimited: true }).detail).toBe('Dust ×2.50');
  });
  test('the hint tells what a Rank and Collapse take', () => {
    const hint = (over: Partial<DustFacts>) => dustHint(facts({ ...LATE, ...over }));
    expect(hint({ vacuum })).toMatch(/Preons.*new Rank/);
    expect(hint({ vacuum })).not.toMatch(/Collapse|Void/);
    expect(hint({ vacuum: { ...vacuum, vaporized: true } })).toContain('In the Void, Vaporization');
    expect(hint({ vacuum: all, loses: false })).toContain('Collapse');
    expect(hint({ vacuum: all, loses: false })).not.toContain('new Rank');
  });
});
