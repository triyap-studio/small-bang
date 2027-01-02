/** What the list of upgrades says: facts of the game in, lines out. No page and no game here. */

export type Kind = 'upgrades' | 'elements' | 'researchesExtra' | 'researches' | 'researchesAuto' | 'ASR';
/** What an upgrade improves. */
export type Affects = 'preon' | 'particle' | 'atom' | 'molecule' | 'discharge' | 'drop' | 'puddle' | 'pond' | 'lake' | 'sea' | 'ocean' | 'clouds' | 'dust' | 'planetesimal' | 'protoplanet' | 'satellite' | 'subsatellite' | 'rank'
  | 'brown' | 'sequence' | 'supergiant' | 'hypergiant' | 'stars' | 'mass' | 'giant' | 'neutron' | 'hole' | 'quasi'
  | 'nebula' | 'cluster' | 'galaxy' | 'merge' | 'universe' | 'planet' | 'nucleation' | 'beyond' | 'all';
/** One thing to buy, as the game knows it. */
export interface Item {
  kind: Kind;
  index: number;
  name: string;
  level: number;
  max: number;
  /** Of the next level. */
  cost: number;
  /** What each level adds to the price, or multiplies it by. */
  scaling: number;
  /** The game lets it be bought, given enough of what pays for it. */
  open: boolean;
  /** Bought, but it works only after the next Collapse. */
  waits?: boolean;
  /** What pays for it, when it is not what pays for the others. */
  currency?: string;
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
  /** Still to earn. */
  missing: number;
  /** From 0 to 1. */
  filled: number;
  /** Several levels would be bought at once. */
  many: boolean;
}

/** Now, then with one more level, or null at the last one. */
export type Pair = [string, string | null];
export const grows = (what: string, [now, then]: Pair): string => `${what} ×${now}${then === null ? '' : ` → ×${then}`}`;

/** What the game does not say as plainly. The same lines are always as tall: a detail is there in every state, or never. */
export interface Words<N> { affects: Affects; effect: (numbers: N) => string; detail?: (numbers: N) => string; needs?: string; /** Does nothing without this one. */ after?: string }
export function says<N>(affects: Affects, effect: string | Words<N>['effect'], detail?: Words<N>['detail'], more: Pick<Words<N>, 'needs' | 'after'> = {}): Words<N> {
  return { affects, effect: typeof effect === 'string' ? () => effect : effect, detail, ...more };
}

/** What pays, and how: the same for every line of a stage. */
export interface Purse { has: number; /** Buying spends nothing. */ free: boolean; /** "Max create" counts now. */ max: boolean; /** Each level multiplies the price, or adds to it. */ multiplies: boolean }

/** The lines of `words`, in that order, without those the game does not show yet. */
export function write<N>(items: Item[], words: Record<string, Words<N>>, numbers: N, { has, free, max, multiplies }: Purse, shown: (id: string) => boolean): Line[] {
  const known = new Map(items.map((item) => [`${item.kind}${item.index}`, item]));
  return Object.entries(words).flatMap(([id, { affects, effect, detail, needs, after }]) => {
    const item = known.get(id);
    if (!item || !shown(id)) return [];
    const { level, cost, scaling, open } = item;
    const other = after === undefined ? undefined : known.get(after);
    const enough = has >= cost;
    const state = level >= item.max ? 'owned' : !open ? 'locked' : enough ? 'ready' : 'short';
    const second = multiplies ? cost * scaling : cost + scaling;
    return [{
      ...item, id, state, affects,
      effect: effect(numbers),
      detail: (state === 'locked' ? needs : undefined) ?? (other?.level === 0 ? `Works with ${other.name}` : undefined) ?? detail?.(numbers) ?? null,
      missing: enough ? 0 : cost - has,
      filled: enough ? 1 : Math.max(0, has / cost),
      many: state === 'ready' && max && scaling > 0 && item.max - level > 1 && has >= (free ? second : cost + second),
    }];
  });
}

type Said = Words<Facts['numbers']>;
const WORDS: Record<string, Said> = {
  upgrades2: says('particle', 'Particles cost 8× less', ({ particle: [now, then] }) => `Price: ${now} → ${then}`),
  upgrades3: says('atom', 'Atoms make 4× more', ({ atoms: [now, then] }) => `${now} → ${then} a second`, { needs: 'Needs an atom first' }),
  upgrades4: says('molecule', 'Molecules make 4× more', ({ molecules: [now, then] }) => `${now} → ${then} a second`, { needs: 'Needs a molecule first' }),
  upgrades5: says('discharge', 'Unlocks Discharge', () => 'Start over with a boost'),
  upgrades6: says('all', 'Prices rise more slowly'),
  upgrades7: says('all', 'Structures you make boost their own kind', ({ deuterium }) => `×${deuterium} for each one`),
  upgrades8: says('molecule', 'Molecules make molecules'),
  upgrades9: says('molecule', 'Energy you keep speeds up Tritium', undefined, { after: 'upgrades8' }),
  researches0: says('all', 'Prices rise even more slowly', undefined, { after: 'upgrades6' }),
  researches1: says('all', 'Deuterium boosts more', undefined, { after: 'upgrades7' }),
  researches2: says('molecule', ({ tritium }) => `Molecules make molecules ${tritium}× faster`, undefined, { after: 'upgrades8' }),
  researches3: says('discharge', 'Discharge goals rise more slowly'),
  researches4: says('discharge', 'Each Discharge goal boosts more'),
  researches5: says('discharge', 'Discharge goals speed up Tritium', undefined, { after: 'upgrades8' }),
  ASR0: says('all', 'Makes structures for you', ({ auto }) => (auto ? `Next: ${auto}` : 'All three')),
};
export type Titles = Record<Kind, string>;
export const TITLES: Titles = { upgrades: 'Upgrades', elements: 'Elements', researchesExtra: 'Clouds', researches: 'Researches', researchesAuto: 'Resets', ASR: 'Automation' };
/** Shown from the start: up to Superposition, which opens the others. */
const FIRST = ['upgrades2', 'upgrades3', 'upgrades4', 'upgrades5'];

export function lines({ energy, free, max, superposition, items, numbers }: Facts): Line[] {
  return write(items, WORDS, numbers, { has: energy, free, max, multiplies: false }, (id) => superposition || FIRST.includes(id));
}

/** One that waits stays where it was bought, to say so. */
export const owned = (all: Line[]): Set<string> => new Set(all.filter(({ state, waits }) => state === 'owned' && !waits).map(({ id }) => id));

/** The lines on the list after a purchase: those that were there, and what it unlocked. What was still waiting waits on. */
export const revealed = (known: ReadonlySet<string>, before: ReadonlySet<string>, now: ReadonlySet<string>): Set<string> =>
  new Set([...now].filter((id) => known.has(id) || !before.has(id)));

/** `key` stays the same when the title changes. */
export interface Group { key: Kind | 'owned'; title: string; lines: Line[] }
/** Only the `known` lines: one that has just been unlocked would push the others down.
 * `away` go last, under "Owned". It is not always what is owned: nothing moves while the pointer may be on a line. */
export function arrange(all: Line[], away: ReadonlySet<string>, titles: Titles = TITLES, known: ReadonlySet<string> | null = null): Group[] {
  if (known) all = all.filter(({ id }) => known.has(id));
  const kinds = (Object.keys(titles) as Kind[]).map((key): Group => ({ key, title: titles[key], lines: all.filter(({ id, kind }) => kind === key && !away.has(id)) }));
  return [...kinds, { key: 'owned' as const, title: 'Owned', lines: all.filter(({ id }) => away.has(id)) }].filter((group) => group.lines.length > 0);
}

export function hint({ free, superposition }: Facts): string {
  if (free) return 'Upgrades no longer spend Energy, you only need to have it.';
  return superposition ? 'Structures you make give Energy. Discharge lets you earn it again; upgrades stay.' : 'Structures you make give Energy. Spend it here.';
}

/** In widths of text, since the player can make it larger: three structures in a row, and the list. */
const WIDE = 68;
export const fitsBeside = (width: number, rem: number): boolean => width / rem >= WIDE;
