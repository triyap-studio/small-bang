/** What the list of upgrades says: facts of the game in, lines out. No page and no game here. */

export type Kind = 'upgrades' | 'researches' | 'ASR';
/** What an upgrade improves. */
export type Affects = 'particle' | 'atom' | 'molecule' | 'discharge' | 'all';
/** One thing to buy, as the game knows it. */
export interface Item {
  kind: Kind;
  index: number;
  name: string;
  level: number;
  max: number;
  /** Of the next level. */
  cost: number;
  /** Added to the price by each level. */
  scaling: number;
  /** The game lets it be bought, given enough Energy. */
  open: boolean;
}
export interface Facts {
  energy: number;
  /** Buying spends nothing. */
  free: boolean;
  /** "Max create" counts now. */
  max: boolean;
  superposition: boolean;
  items: Item[];
  /** Already written the way the game writes them: now, then after buying. */
  numbers: {
    particle: [string, string];
    atoms: [string, string];
    molecules: [string, string];
    deuterium: string;
    tritium: string;
    /** What Auto Structures would make next. */
    auto: string | null;
  };
}
export type State = 'owned' | 'ready' | 'short' | 'locked';
export interface Line extends Item {
  id: string;
  affects: Affects;
  effect: string;
  detail: string | null;
  state: State;
  /** Energy still to earn. */
  missing: number;
  /** From 0 to 1. */
  filled: number;
  /** Several levels would be bought at once. */
  many: boolean;
}

interface Words { affects: Affects; effect: (numbers: Facts['numbers']) => string; detail?: (numbers: Facts['numbers']) => string | null; needs?: string; /** Does nothing without this one. */ after?: string }
const says = (affects: Affects, effect: string, detail?: Words['detail'], needs?: string): Words => ({ affects, effect: () => effect, detail, needs });
const WORDS: Record<string, Words> = {
  upgrades2: says('particle', 'Particles cost 8× less', ({ particle: [now, then] }) => `Price: ${now} → ${then}`),
  upgrades3: says('atom', 'Atoms make 4× more', ({ atoms: [now, then] }) => `${now} → ${then} a second`, 'Needs an atom first'),
  upgrades4: says('molecule', 'Molecules make 4× more', ({ molecules: [now, then] }) => `${now} → ${then} a second`, 'Needs a molecule first'),
  upgrades5: says('discharge', 'Unlocks Discharge', () => 'Start over with a boost'),
  upgrades6: says('all', 'Prices rise more slowly'),
  upgrades7: says('all', 'Structures you make boost their own kind', ({ deuterium }) => `×${deuterium} for each one`),
  upgrades8: says('molecule', 'Molecules make molecules'),
  upgrades9: { ...says('molecule', 'Energy you keep speeds up Tritium'), after: 'upgrades8' },
  researches0: { ...says('all', 'Prices rise even more slowly'), after: 'upgrades6' },
  researches1: { ...says('all', 'Deuterium boosts more'), after: 'upgrades7' },
  researches2: { affects: 'molecule', effect: ({ tritium }) => `Molecules make molecules ${tritium}× faster`, after: 'upgrades8' },
  researches3: says('discharge', 'Discharge goals rise more slowly'),
  researches4: says('discharge', 'Each Discharge goal boosts more'),
  researches5: { ...says('discharge', 'Discharge goals speed up Tritium'), after: 'upgrades8' },
  ASR0: says('all', 'Makes structures for you', ({ auto }) => (auto ? `Next: ${auto}` : 'All three')),
};
const KINDS: Kind[] = ['upgrades', 'researches', 'ASR'];
/** The last upgrade shown from the start: Superposition, which opens the others. */
const FIRST = 5;

export function lines({ energy, free, max, superposition, items, numbers }: Facts): Line[] {
  const alone = ({ after }: Words): string | null => {
    const other = items.find(({ kind, index }) => `${kind}${index}` === after);
    return other && other.level === 0 ? `Works once you own ${other.name}` : null;
  };
  return items
    .filter(({ kind, index }) => `${kind}${index}` in WORDS && (superposition || (kind === 'upgrades' && index <= FIRST)))
    .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.index - b.index)
    .map((item) => {
      const id = `${item.kind}${item.index}`;
      const words = WORDS[id]!;
      const { level, cost, scaling, open } = item;
      const enough = energy >= cost;
      const state = level >= item.max ? 'owned' : !open ? 'locked' : enough ? 'ready' : 'short';
      return {
        ...item, id, state,
        affects: words.affects,
        effect: words.effect(numbers),
        detail: (state === 'locked' ? words.needs : null) ?? words.detail?.(numbers) ?? alone(words),
        missing: enough ? 0 : cost - energy,
        filled: enough ? 1 : Math.max(0, energy / cost),
        many: state === 'ready' && max && scaling > 0 && item.max - level > 1 && energy >= (free ? cost : cost * 2) + scaling,
      };
    });
}

/** What became owned between two looks, whoever bought it. */
export function turned(before: Line[], now: Line[]): string[] {
  const owned = new Set(before.filter(({ state }) => state === 'owned').map(({ id }) => id));
  return now.filter(({ id, state }) => state === 'owned' && !owned.has(id)).map(({ id }) => id);
}

export interface Group { title: 'Upgrades' | 'Researches' | 'Automation' | 'Owned'; lines: Line[] }
const TITLES = { upgrades: 'Upgrades', researches: 'Researches', ASR: 'Automation' } as const;

/** Owned ones go last, but never while the pointer may still be on them: `fresh` were just bought. */
export function arrange(all: Line[], fresh: ReadonlySet<string>): Group[] {
  const away = (line: Line): boolean => line.state === 'owned' && !fresh.has(line.id);
  return [
    ...KINDS.map((kind): Group => ({ title: TITLES[kind], lines: all.filter((line) => line.kind === kind && !away(line)) })),
    { title: 'Owned' as const, lines: all.filter(away) },
  ].filter((group) => group.lines.length > 0);
}

export function hint({ free, superposition }: Facts): string {
  if (free) return 'Upgrades no longer spend Energy, you only need to have it.';
  return superposition ? 'Structures you make give Energy. Discharge lets you earn it again; upgrades stay.' : 'Structures you make give Energy. Spend it here.';
}

/** In widths of text, since the player can make it larger: three structures in a row, and the list. */
const WIDE = 68;
export const fitsBeside = (width: number, rem: number): boolean => width / rem >= WIDE;
