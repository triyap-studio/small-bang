/** What the list of upgrades says in Abyss: facts of the game in, lines out. No page and no game here. */

import { says, TITLES, write, type Item, type Line, type Pair, type Titles, type Words } from './upgrades.ts';

export interface DarkFacts {
  matter: number;
  energy: number;
  /** "Max create" counts now. */
  max: boolean;
  /** The Strangeness that opens this stage's upgrades. */
  darkness: boolean;
  /** Dark nucleation is owned. */
  nucleation: boolean;
  /** The game offers Reset automatization. */
  resets: boolean;
  vacuum: boolean;
  items: Item[];
  /** Already written the way the game writes them. */
  numbers: {
    /** What the next level of Dark aggregation multiplies by, and for how many levels it is 3. */
    makes: string;
    strong: string;
    /** The level of Dark aggregation that unlocks something next, or null. */
    unlocks: string | null;
    speed: string;
    /** How many times later each of these makes the softcap start. */
    later: Pair;
    delay: Pair;
    planets: Pair;
    energies: Pair;
    galaxies: string;
    universes: Pair;
    power: Pair;
    /** What Reset automatization would do next, or null at the end. */
    reset: string | null;
  };
}

const KEPT = 'Kept at Nucleation';
const from = ([now, then]: Pair): string => `×${now}${then === null ? '' : ` → ×${then}`}`;
/** In the order one can afford them. */
const WORDS: Record<string, Words<DarkFacts['numbers']>> = {
  researches0: says('universe', ({ makes }) => `Universes make ${makes}× more`, ({ unlocks, strong }) => (unlocks === null ? `3× up to level ${strong}, then 2×` : `Level ${unlocks} unlocks something`)),
  researches1: says('all', ({ speed }) => `Everything is ${speed}× faster`, ({ later }) => `Softcap later: ${from(later)}`),
  researches2: says('planet', 'Dark planets help each other', ({ planets }) => `${from(planets)} each, and cheaper`),
  upgrades0: says('nucleation', 'Unlocks Nucleation', () => 'Start over with Dark fluid'),
  researches3: says('planet', 'Dark planets give more energy', ({ energies }) => `${from(energies)}, kept`),
  upgrades1: says('galaxy', ({ galaxies }) => `Galaxies cost ${galaxies}× less`, () => 'Lost at each Nucleation'),
  researchesExtra0: says('universe', 'One more level at 3×', () => 'For Dark aggregation'),
  researchesExtra1: says('all', 'Two more levels of Acceleration', () => 'Global boost softcap later too'),
  researchesExtra2: says('planet', 'Dark energy delays the softcap', ({ delay }) => from(delay)),
  researchesExtra3: says('universe', 'A later softcap boosts Universes', ({ universes }) => from(universes)),
  researchesExtra4: says('nucleation', 'Nucleation gives more fluid', ({ power: [now, then] }) => `Gain ^${now}${then === null ? '' : ` → ^${then}`}`),
  researchesAuto2: says('all', 'Does resets for you', ({ reset }) => (reset === null ? 'All of them' : `Next: ${reset}`)),
  ASR0: says('planet', 'Makes Dark planets for you', () => KEPT),
};

export function darkLines({ matter, energy, max, darkness, nucleation, resets, vacuum, items, numbers }: DarkFacts): Line[] {
  const level = items.find(({ kind, index }) => kind === 'researches' && index === 0)?.level ?? 0;
  const reached = (least: number): boolean => darkness && (nucleation || level >= least);
  const open = darkness && nucleation;
  const shown: Record<string, boolean> = {
    researches0: darkness, researches1: reached(10), researches2: reached(12), researches3: open,
    upgrades0: reached(20), upgrades1: open && vacuum,
    researchesExtra0: open, researchesExtra1: open, researchesExtra2: open, researchesExtra3: open, researchesExtra4: open,
    researchesAuto2: resets, ASR0: darkness,
  };
  const pays = { free: false, max };
  // Dark energy pays for the special ones, each level a fixed amount more.
  const extra = (id: string): boolean => id.startsWith('researchesExtra');
  return [
    ...write(items, WORDS, numbers, { ...pays, has: matter, multiplies: true }, (id) => !extra(id) && shown[id]!),
    ...write(items, WORDS, numbers, { ...pays, has: energy, multiplies: false }, (id) => extra(id) && shown[id]!).map((line) => ({ ...line, currency: 'Dark energy' })),
  ];
}

export function darkTitles({ nucleation }: DarkFacts): Titles {
  return { ...TITLES, researchesExtra: 'Special researches, paid in Dark energy', ...(nucleation && { researches: 'Researches, lost at Nucleation unless kept' }) };
}
export function darkHint({ darkness, nucleation, vacuum }: DarkFacts): string {
  if (!darkness) return 'The other upgrades of this stage come with Strangeness.';
  // In true vacuum the reset of any stage empties them all.
  const loss = `${vacuum ? 'Any Stage reset or new Universe' : 'A Stage reset from Abyss or a new Universe'} takes all of it back.`;
  return `Dark matter comes from your Universes${nucleation ? ', Dark energy from Dark planets' : ''}. ${loss}`;
}
