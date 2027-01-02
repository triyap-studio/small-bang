/** What the list of upgrades says in Submerged: facts of the game in, lines out. No page and no game here. */

import { grows, says, TITLES, write, type Item, type Line, type Pair, type Titles, type Words } from './upgrades.ts';

export interface InVacuum {
  /** The game shows each of these. */
  tide: boolean;
  megatsunami: boolean;
  accretion: boolean;
  jeans: boolean;
  automatic: boolean;
  /** Only Vaporization resets this stage: the game no longer lets the later ones do it. */
  spared: boolean;
  /** Levels of the two researches that lend Surface tension and stress. */
  levels: [number, number];
  /** Already written the way the game writes them. */
  oceans: string;
  moreSeas: string;
  /** Clouds that come by themselves each second, or null when Natural Vaporization does not do that. */
  clouds: Pair | null;
  stars: Pair;
  nebulas: Pair;
}
export interface WaterFacts {
  drops: number;
  /** "Max create" counts now. */
  max: boolean;
  /** Vaporization is owned. */
  vaporization: boolean;
  /** Whether each structure was ever made in this stage, from Drops to Seas. */
  seen: boolean[];
  /** The game lets Seas add Lakes. */
  tsunami: boolean;
  /** What only true vacuum has, or null outside it. */
  vacuum: InVacuum | null;
  items: Item[];
  /** Already written the way the game writes them. Pairs: now, then with one more level, or null at the last one. */
  numbers: {
    /** How many times more one level of the first two researches makes. */
    moles: string;
    puddles: string;
    drop: string;
    spread: string;
    tension: [string, string | null];
    stress: [string, string | null];
    rain: [string, string | null];
    storm: string;
    ponds: string;
    lakes: string;
    seas: string;
    /** The same, for each level of the research that improves it. */
    morePonds: string;
    moreLakes: string;
    /** What Auto Structures would make next. */
    auto: string | null;
  };
}

/** In the order one can afford them. */
const WORDS: Record<string, Words<WaterFacts['numbers']>> = {
  upgrades0: says('drop', 'Each Drop you make boosts them all', ({ drop }) => `×${drop} for each one`, { needs: 'Make a Drop first' }),
  upgrades3: says('puddle', 'Moles boost Puddles', ({ tension: [now] }) => `Puddles ×${now}`),
  upgrades4: says('puddle', 'Drops boost Puddles', ({ stress: [now] }) => `Puddles ×${now}`),
  upgrades1: says('puddle', 'Each Puddle boosts them all', ({ spread }) => `Puddles ×${spread}`),
  upgrades5: says('pond', 'Each Pond adds Puddles', ({ ponds }) => `+${ponds} Puddles`),
  upgrades2: says('clouds', 'Unlocks Vaporization', () => 'Turn your water into Clouds'),
  upgrades6: says('lake', 'Each Lake adds Ponds', ({ lakes }) => `+${lakes} Ponds`),
  upgrades7: says('sea', 'Each Sea adds Lakes', ({ seas }) => `+${seas} Lakes`),
  researchesExtra1: says('clouds', 'Clouds rain Drops', ({ rain }) => grows('Puddles', rain)),
  researchesExtra0: says('clouds', 'Spent Drops count for Clouds too'),
  researchesExtra2: says('sea', 'Rain boosts Seas too', ({ storm }) => `Seas ×${storm}`, { after: 'researchesExtra1' }),
  researches0: says('drop', ({ moles }) => `Drops make ${moles}× more Moles`),
  researches1: says('puddle', ({ puddles }) => `Puddles make ${puddles}× more Drops`),
  researches2: says('puddle', 'Moles boost Puddles more', ({ tension }) => grows('Puddles', tension), { after: 'upgrades3' }),
  researches3: says('puddle', 'Drops boost Puddles more', ({ stress }) => grows('Puddles', stress), { after: 'upgrades4' }),
  researches4: says('pond', 'Each Pond adds one more Puddle', ({ morePonds }) => `+${morePonds} Puddles a level`, { after: 'upgrades5' }),
  researches5: says('lake', 'Each Lake adds one more Pond', ({ moreLakes }) => `+${moreLakes} Ponds a level`, { after: 'upgrades6' }),
  ASR0: says('all', 'Makes structures for you', ({ auto }) => (auto === null ? 'All five' : `Next: ${auto}`)),
};
/** Surface tension first, then stress: half of it, then all of it. */
const lent = (to: string, level: number): string => ['Surface tension boosts ', 'Surface stress boosts ', 'Surface stress fully boosts '][level]?.concat(to, level === 1 ? ' too' : '') ?? `Surface tension and stress boost ${to}`;
/** What changes in true vacuum, and what is only there. */
const vacuumWords = ({ oceans, moreSeas, clouds, stars, nebulas, levels }: InVacuum): typeof WORDS => ({
  upgrades0: says('drop', 'Each Drop you make speeds up Tritium', ({ drop }) => `×${drop} for each one`, { needs: 'Make a Drop first' }),
  upgrades8: says('ocean', 'Each Ocean adds a Sea', () => `+${oceans} Seas, and Oceans boost more`),
  ...(clouds && { researchesExtra0: says('clouds', 'Clouds come by themselves', () => `${clouds[0]}%${clouds[1] === null ? '' : ` → ${clouds[1]}%`} a second`) }),
  researchesExtra3: says('clouds', lent('Stars', levels[0]), () => grows('Stars', stars), { after: 'upgrades3' }),
  researchesExtra4: says('clouds', lent('Nebulas', levels[1]), () => grows('Nebulas', nebulas), { after: 'upgrades3' }),
  researches0: says('drop', ({ moles }) => `Drops speed up Tritium ${moles}× more`),
  researches6: says('sea', 'Each Sea adds one more Lake', () => `+${moreSeas} Lakes`, { after: 'upgrades7' }),
  researchesAuto0: says('all', 'Buys upgrades for you', () => 'In every Stage'),
  ASR0: says('all', 'Makes structures for you', ({ auto }) => (auto === null ? 'All six' : `Next: ${auto}`)),
});
const [PUDDLES, PONDS, LAKES, SEAS] = [1, 2, 3, 4];
/** The structure that has to have been made, as the original does. Those without one are always there. */
const NEEDS: Record<string, number> = {
  upgrades1: PUDDLES, upgrades3: PUDDLES, upgrades4: PUDDLES, upgrades2: PONDS, upgrades5: PONDS, upgrades6: LAKES, upgrades7: SEAS,
  researches1: PUDDLES, researches2: PUDDLES, researches3: PUDDLES, researches4: PONDS, researches5: LAKES, researchesExtra2: SEAS,
};

export function waterLines({ drops, max, vaporization, seen, tsunami, vacuum, items, numbers }: WaterFacts): Line[] {
  const only: Record<string, boolean> = vacuum ? { upgrades8: vacuum.tide, researches6: vacuum.megatsunami, researchesExtra3: vacuum.accretion, researchesExtra4: vacuum.jeans, researchesAuto0: vacuum.automatic } : {};
  return write(items, vacuum ? { ...WORDS, ...vacuumWords(vacuum) } : WORDS, numbers, { has: drops, free: false, max, multiplies: true }, (id) =>
    only[id] !== false && (!(id in NEEDS) || seen[NEEDS[id]!]!) && (vaporization || !id.startsWith('researchesExtra')) && (tsunami || id !== 'upgrades7'));
}

export const waterTitles = ({ vaporization, vacuum }: WaterFacts): Titles =>
  ({ ...TITLES, ...(vaporization && { upgrades: 'Upgrades, lost at each Vaporization' }), ...(vacuum && { researchesAuto: 'For all Stages' }) });
export function waterHint({ vaporization, vacuum }: WaterFacts): string {
  if (vacuum) {
    const later = vacuum.spared ? ' Later Stages take nothing here.' : ` A Rank can take them and researches${vacuum.accretion ? ', Collapse or a Galaxy what boosts other Stages too' : ''}.`;
    return `Upgrades cost Drops.${vaporization ? ' Vaporization takes them back.' : ''}${later}`;
  }
  return vaporization ? 'Upgrades cost Drops. Vaporization takes them back; researches stay.' : 'Upgrades cost Drops, like your Puddles do.';
}
