/** What the list of upgrades says in Accretion: facts of the game in, lines out. No page and no game here. */

import { says, TITLES, write, type Item, type Line, type Titles, type Words } from './upgrades.ts';

/** Now, then with one more level, or null at the last one. */
export type Pair = [string, string | null];
export interface DustFacts {
  mass: number;
  /** "Max create" counts now. */
  max: boolean;
  rank: number;
  /** The next Rank would take upgrades and researches back. */
  loses: boolean;
  /** A Planetesimal was ever made in this stage. */
  planetesimal: boolean;
  /** Gravitational field is owned. */
  field: boolean;
  /** The game lets Protoplanets boost each other. */
  equilibrium: boolean;
  items: Item[];
  /** Already written the way the game writes them. */
  numbers: {
    /** What each one made multiplies the others by. */
    dust: Pair;
    planetesimal: Pair;
    protoplanet: string;
    gas: Pair;
    magma: Pair;
    pebbles: Pair;
    gravity: Pair;
    rank: Pair;
    /** One level of Rank boost. */
    boost: string;
    /** There is a next Rank, with more levels of it. */
    higher: boolean;
    /** What each Satellite multiplies the price of the next one by: with Tidal force, and without. */
    satellitePrice: [string, string];
    /** Before and after Ring system, or what it is now. */
    satellites: Pair;
    /** What Auto Structures would make next. `undefined`: the game does not name it yet. */
    auto: string | null | undefined;
  };
}

const grows = (what: string, [now, then]: Pair): string => `${what} ×${now}${then === null ? '' : ` → ×${then}`}`;
const each = ([now, then]: Pair): string => `×${now}${then === null ? '' : ` → ×${then}`} each`;
/** In the order one can afford them. */
const WORDS: Record<string, Words<DustFacts['numbers']>> = {
  upgrades0: says('dust', 'Each Cosmic dust you make boosts them all', ({ dust: [now] }) => `×${now} for each one`),
  upgrades1: says('dust', 'Cosmic dust boosts itself', ({ gas: [now] }) => `×${now} stronger`),
  upgrades2: says('planetesimal', 'Unlocks Planetesimals', () => 'Cosmic dust 2× stronger'),
  upgrades3: says('planetesimal', 'Each Planetesimal you make boosts them all', ({ planetesimal: [now] }) => `×${now} for each one`, { needs: 'Needs a higher Rank' }),
  upgrades10: says('dust', ({ pebbles: [now] }) => `Cosmic dust is ${now}× stronger`),
  upgrades6: says('dust', ({ magma: [now] }) => `Cosmic dust is ${now}× stronger`),
  upgrades4: says('protoplanet', 'Unlocks Protoplanets', () => 'Planetesimals 3× stronger'),
  upgrades5: says('dust', 'Cosmic dust is 3× stronger'),
  upgrades8: says('satellite', 'Unlocks Satellites', () => 'They boost Protoplanets'),
  upgrades7: says('protoplanet', 'Each Protoplanet you make boosts them all', ({ protoplanet }) => `×${protoplanet} for each one`),
  upgrades9: says('dust', 'Cosmic dust is 2× stronger'),
  upgrades11: says('satellite', 'Satellite prices rise more slowly', ({ satellitePrice: [now, before] }) => `×${now} each time, not ×${before}`),
  upgrades12: says('satellite', 'Each Satellite boosts more', ({ satellites }) => grows('Protoplanets', satellites)),
  researchesExtra0: says('dust', ({ boost }) => `Cosmic dust is ${boost}× stronger`, ({ higher }) => higher ? 'More levels at each Rank' : 'All its levels are open'),
  researchesExtra1: says('rank', 'Your Rank boosts Cosmic dust', ({ rank }) => grows('Dust', rank)),
  researchesExtra3: says('dust', 'Cosmic dust boosts itself more', ({ gas }) => grows('Dust', gas), { after: 'upgrades1' }),
  researchesExtra2: says('protoplanet', 'Protoplanets are 2× stronger'),
  researches0: says('dust', 'Cosmic dust is 3× stronger'),
  researches1: says('dust', 'Each Cosmic dust boosts the others more', ({ dust }) => each(dust), { after: 'upgrades0' }),
  researches2: says('planetesimal', 'Planetesimals make 3× more dust'),
  researches3: says('dust', 'Cosmic dust is 2× stronger'),
  researches4: says('planetesimal', 'Each Planetesimal boosts the others more', ({ planetesimal }) => each(planetesimal), { after: 'upgrades3' }),
  researches5: says('dust', 'Cosmic dust is 3× stronger'),
  researches8: says('dust', 'Pebbles make dust stronger', ({ pebbles }) => grows('Dust', pebbles), { after: 'upgrades10' }),
  researches7: says('dust', 'Magma makes dust stronger', ({ magma }) => grows('Dust', magma), { after: 'upgrades6' }),
  researches6: says('planetesimal', 'Mass you keep boosts Planetesimals', ({ gravity }) => `×${gravity[0]}${gravity[1] === null ? '' : ` → ×${gravity[1]}`}`),
  ASR0: says('all', 'Makes structures for you', ({ auto }) => (auto === null ? 'All four' : `Next: ${auto ?? 'still unknown'}`)),
};
/** The Rank from which the original shows it. */
const RANKS: Record<string, number> = {
  upgrades2: 2, upgrades4: 3, upgrades6: 4, upgrades7: 4, upgrades8: 4, upgrades9: 4, upgrades10: 5, upgrades11: 5, upgrades12: 5,
  researches4: 3, researches5: 3, researches7: 4, researches8: 5,
  researchesExtra0: 2, researchesExtra1: 3, researchesExtra2: 4, researchesExtra3: 5,
};
const WITH_PLANETESIMALS = ['upgrades3', 'researches2', 'researches3'];
const WITH_FIELD = ['upgrades5', 'researches6'];

export function dustLines({ mass, max, rank, planetesimal, field, equilibrium, items, numbers }: DustFacts): Line[] {
  return write(items, WORDS, numbers, { has: mass, free: false, max, multiplies: true }, (id) => {
    if (id === 'ASR0') return true;
    if (rank < (RANKS[id] ?? 1)) return false;
    if (WITH_PLANETESIMALS.includes(id)) return planetesimal;
    if (WITH_FIELD.includes(id)) return field || rank >= 4;
    return equilibrium || id !== 'upgrades7';
  });
}

export const dustTitles = ({ rank, loses }: DustFacts): Titles => ({
  ...TITLES, researchesExtra: 'Rank',
  ...(loses && rank > 0 ? { upgrades: 'Upgrades, lost at each Rank', researches: 'Researches, lost at each Rank' } : {}),
});
export function dustHint({ rank, loses }: DustFacts): string {
  if (rank === 0) return 'Take your first Rank: it is free, and your upgrades start there.';
  return loses ? 'Upgrades cost Mass. A new Rank takes them back, and researches too, except its own.' : 'Upgrades cost Mass, like your structures do.';
}
