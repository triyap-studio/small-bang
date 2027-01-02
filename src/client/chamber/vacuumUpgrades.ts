/** What the list of upgrades says in Microworld once in true vacuum: facts of the game in, lines out. No page and no game here. */

import { grows, says, TITLES, write, type Item, type Line, type Pair, type Titles, type Words } from './upgrades.ts';

export interface VacuumFacts {
  energy: number;
  /** Buying spends nothing. */
  free: boolean;
  /** "Max create" counts now. */
  max: boolean;
  superposition: boolean;
  /** Its level: 1 opened Accretion, 2 Submerged. */
  accretion: number;
  rank: number;
  /** The Strangeness that opens the last ones. */
  fission: boolean;
  items: Item[];
  /** Already written the way the game writes them: now, then after buying. */
  numbers: {
    particles: [string, string];
    atoms: [string, string];
    molecules: [string, string];
    /** Prices: of Particles, of Atoms with each of the two that lower it. */
    particle: [string, string];
    electrons: [string, string];
    strong: [string, string];
    deuterium: string;
    tritium: string;
    formula: Pair;
    preons: Pair;
    impulse: string;
    decay: Pair;
    /** What Auto Structures would make next. */
    auto: string | null;
  };
}

const price = ([now, then]: [string, string]): string => `Price: ${now} → ${then}`;
const rate = ([now, then]: [string, string]): string => `${now} → ${then} a second`;
const words = (accretion: number, automatic: number): Record<string, Words<VacuumFacts['numbers']>> => ({
  upgrades0: says('particle', 'Particles make 8× more', ({ particles }) => rate(particles)),
  upgrades1: says('particle', 'Particles cost 16× less', ({ particle }) => price(particle)),
  upgrades2: says('atom', 'Atoms cost 8× less', ({ electrons }) => price(electrons)),
  upgrades3: says('atom', 'Atoms make 6× more', ({ atoms }) => rate(atoms), { needs: 'Needs an atom first' }),
  upgrades4: says('molecule', 'Molecules make 4× more', ({ molecules }) => rate(molecules), { needs: 'Needs a molecule first' }),
  upgrades5: says('discharge', 'Unlocks Discharge', () => 'Structures start over, in every Stage'),
  upgrades6: says('all', 'Prices rise more slowly'),
  upgrades7: says('all', 'Structures you make boost their own kind', ({ deuterium }) => `×${deuterium} for each one, Preons more`),
  upgrades8: says('molecule', 'Molecules make molecules'),
  upgrades9: says('molecule', 'Energy you keep speeds up Tritium', undefined, { after: 'upgrades8' }),
  upgrades10: says('all', 'Energy you keep counts twice', () => 'All of it in Nuclear fusion'),
  researches0: says('all', 'Prices rise even more slowly', undefined, { after: 'upgrades6' }),
  researches1: says('all', 'Deuterium boosts more', undefined, { after: 'upgrades7' }),
  researches2: says('molecule', ({ tritium }) => `Molecules make molecules ${tritium}× faster`, undefined, { after: 'upgrades8' }),
  researches3: says('discharge', 'Discharge goals rise more slowly'),
  researches4: says('discharge', 'Each Discharge goal boosts more'),
  researches5: says('discharge', 'Discharge goals speed up Tritium', undefined, { after: 'upgrades8' }),
  researchesExtra0: says('atom', 'Atoms cost 16× less', ({ strong }) => price(strong)),
  researchesExtra2: says('all', accretion >= 2 ? 'Opens Accretion and Submerged' : accretion === 1 ? 'Opens Submerged' : 'Opens Accretion', () => 'Its structures give Energy too'),
  researchesExtra3: says('preon', 'Energy you keep boosts Preons, and their limit', ({ preons }) => grows('Preons', preons)),
  researchesExtra1: says('molecule', 'A better formula for Tritium', ({ formula }) => grows('Molecules', formula), { after: 'upgrades8' }),
  researchesExtra4: says('discharge', 'Discharge goals boost Stars', ({ impulse }) => `Stars ×${impulse}`),
  researchesExtra5: says('discharge', 'Impulse boosts Stars more', ({ decay }) => grows('Stars', decay), { after: 'researchesExtra4' }),
  researchesAuto1: says('all', automatic === 0 ? 'Elements work without a Collapse' : 'Makes Elements for you', () => 'Kept until a Stage reset'),
  ASR0: says('all', 'Makes structures for you', ({ auto }) => (auto === null ? 'All five' : `Next: ${auto}`)),
});

export function vacuumLines({ energy, free, max, superposition, accretion, rank, fission, items, numbers }: VacuumFacts): Line[] {
  const automatic = items.find(({ kind }) => kind === 'researchesAuto')?.level ?? 0;
  const shown: Record<string, boolean> = {
    upgrades10: superposition && fission,
    researchesExtra1: superposition && accretion >= 2, researchesExtra3: superposition && accretion >= 1,
    researchesExtra4: superposition && rank >= 6, researchesExtra5: superposition && rank >= 6 && fission,
    researchesAuto1: rank >= 6,
  };
  const first = (id: string): boolean => /^upgrades[0-5]$/.test(id);
  return write(items, words(accretion, automatic), numbers, { has: energy, free, max, multiplies: false }, (id) => shown[id] ?? (superposition || first(id)));
}

export const vacuumTitles: Titles = { ...TITLES, researchesExtra: 'Special researches', researchesAuto: 'Elements' };

export function vacuumHint({ free, superposition, accretion }: VacuumFacts): string {
  const from = free ? 'Upgrades no longer spend Energy, you only need to have it.' : accretion > 0 ? 'Structures of every Stage give Energy.' : 'Structures you make give Energy.';
  if (!superposition) return free ? from : `${from} Spend it here.`;
  if (accretion === 0) return `${from} Discharge lets you earn it again; upgrades stay.`;
  return `${from} Discharge keeps all of this. Vaporization can take the upgrades, a Rank researches too, Collapse or a Galaxy special ones too.`;
}
