/** What the list of upgrades says in Intergalactic: facts of the game in, lines out. No page and no game here. */

import { grows, says, TITLES, write, type Item, type Line, type Pair, type Titles, type Words } from './upgrades.ts';

export interface GalaxyFacts {
  dust: number;
  /** "Max create" counts now. */
  max: boolean;
  /** Milestones that open Nebulas, Star clusters, then Galaxies. */
  opened: [boolean, boolean, boolean];
  /** Hypercompact stellar system is owned. */
  galaxies: boolean;
  /** The milestone that opens Merge. */
  merge: boolean;
  /** Universes, when the game lets them open upgrades here: else -1. */
  universes: number;
  /** They open special researches too. */
  stable: boolean;
  /** Levels of the two researches that let Merge make Groups, then Clusters. */
  results: [number, number];
  /** What only true vacuum has, or null outside it. */
  vacuum: { automatic: boolean; /** Levels of Upgrade automatization. */ bought: number } | null;
  /** Collapse no longer resets this stage. */
  bound: boolean;
  items: Item[];
  /** Already written the way the game writes them. */
  numbers: {
    nebulas: string;
    clusters: string;
    /** What each Galaxy multiplies the two others by. */
    galaxy: Pair;
    burst: string;
    explosion: string;
    /** What each one made multiplies its kind by. */
    swarms: Pair;
    clouds: Pair;
    /** Galaxies in a Group, and with one more level. */
    group: Pair;
    /** What Groups are multiplied by. */
    dominant: Pair;
    /** Merges in one Stage reset. */
    merges: string;
    /** What the next level adds, or null at the last one. */
    makes: string | null;
    boosts: string | null;
    /** What Auto Structures would make next. `undefined`: the game does not name it yet. */
    auto: string | null | undefined;
  };
}

const each = ([now, then]: Pair): string => `×${now}${then === null ? '' : ` → ×${then}`} each`;
/** In the order one can afford them. */
const words = ({ results: [groups, clusters], vacuum }: Pick<GalaxyFacts, 'results' | 'vacuum'>): Record<string, Words<GalaxyFacts['numbers']>> => ({
  upgrades0: says('nebula', ({ nebulas }) => `Nebulas are ${nebulas}× stronger`),
  upgrades1: says('cluster', ({ clusters }) => `Star clusters are ${clusters}× stronger`),
  upgrades2: says('galaxy', 'Each Galaxy boosts more', ({ galaxy }) => each(galaxy), { needs: 'Needs a Galaxy first' }),
  upgrades3: says('merge', 'Unlocks Merge', () => 'Brings Galaxies together'),
  upgrades4: says('nebula', ({ burst }) => `Nebulas are ${burst}× stronger`),
  upgrades5: says('cluster', ({ burst }) => `Star clusters are ${burst}× stronger`),
  upgrades6: says('galaxy', ({ explosion }) => `Galaxies are ${explosion}× stronger`),
  researchesExtra0: says('galaxy', 'Unlocks Galaxies', () => (vacuum ? 'Stars need no Solar mass then' : 'No more Solar mass limits'), { needs: 'Needs Gravitational bound' }),
  researchesExtra1: says('merge', groups < 1 ? 'Merge also makes Galaxy groups' : 'Groups use Galaxies left by other Merges', ({ group }) => `${group[0]} Galaxies each`),
  researchesExtra2: says('merge', 'Galaxy groups boost more', ({ dominant }) => grows('Groups', dominant), { after: 'researchesExtra1' }),
  researchesExtra3: says('merge', 'One more Merge before a Stage reset', ({ merges }) => `Up to ${merges} now`),
  researchesExtra4: says('merge', clusters < 1 ? 'Merge also makes Galaxy clusters' : 'Clusters use Galaxies left by other Merges', () => '100 Galaxies each'),
  researchesExtra5: says('merge', 'A Galaxy group takes fewer Galaxies', ({ group: [now, then] }) => `${now}${then === null ? '' : ` → ${then}`} Galaxies each`, { after: 'researchesExtra1' }),
  researches0: says('nebula', 'Nebulas are 2× stronger', ({ makes }) => (makes === null ? `They make all ${vacuum ? 'five' : 'four'} stars` : `Also make ${makes}`)),
  researches1: says('cluster', 'Star clusters are 2× stronger', ({ boosts }) => (boosts === null ? `They boost all ${vacuum ? 'five' : 'four'} stars` : `Also boost ${boosts}`)),
  // The original describes these two the other way round. This is what they do.
  researches2: says('cluster', 'Each Star cluster you make boosts them all', ({ swarms }) => each(swarms)),
  researches3: says('nebula', 'Each Nebula you make boosts them all', ({ clouds }) => each(clouds)),
  researches4: says('all', 'Starbursts and Globular cluster are 10× stronger', () => 'The boosts that Universes open'),
  ...(vacuum && { researchesAuto0: says('all', 'Buys special researches for you', () => 'In every Stage', { needs: `Buy it in ${vacuum.bought < 1 ? 'Submerged' : 'Accretion'} first` }) }),
  ASR0: says('all', 'Makes structures for you', ({ auto }) => (auto === null ? 'All three' : `Next: ${auto ?? 'still unknown'}`)),
});

export function galaxyLines(facts: GalaxyFacts): Line[] {
  const { dust, max, opened: [nebulas, clusters, system], galaxies, merge, universes, vacuum, items, numbers } = facts;
  const special = facts.stable ? universes : -1;
  const shown: Record<string, boolean> = {
    upgrades0: nebulas, upgrades1: clusters, upgrades2: galaxies, upgrades3: galaxies && merge, upgrades4: universes >= 1, upgrades5: universes >= 1, upgrades6: universes >= 4,
    researches0: nebulas, researches1: clusters, researches2: universes >= 3, researches3: universes >= 3, researches4: universes >= 9,
    researchesExtra0: system, researchesExtra1: special >= 2, researchesExtra2: special >= 4, researchesExtra3: special >= 4, researchesExtra4: special >= 6, researchesExtra5: special >= 8,
    researchesAuto0: vacuum?.automatic === true, ASR0: true,
  };
  return write(items, words(facts), numbers, { has: dust, free: false, max, multiplies: true }, (id) => shown[id]!);
}

/** What takes upgrades and researches back. */
const loss = ({ bound, galaxies }: GalaxyFacts): string | null => !bound ? 'Collapse' : galaxies ? 'Galaxy' : null;
export function galaxyTitles(facts: GalaxyFacts): Titles {
  const by = loss(facts);
  return { ...TITLES, researchesExtra: facts.stable && facts.universes >= 2 ? 'Special researches' : 'Special research', ...(facts.vacuum && { researchesAuto: 'For all Stages' }), ...(by && { upgrades: `Upgrades, lost at each ${by}`, researches: `Researches, lost at each ${by}` }) };
}
export function galaxyHint(facts: GalaxyFacts): string {
  if (!facts.opened[0] && !facts.opened[1]) return 'Milestones of the first stages open this one.';
  if (facts.vacuum) {
    const galaxy = facts.galaxies ? ` A new Galaxy takes them back and starts every Stage again${facts.merge ? '. Merge and special researches stay' : ''}.` : '';
    return `Upgrades cost Stardust, from your stars.${galaxy}${facts.bound ? '' : ' In the Void, Collapse and a Rank take them back too.'}`;
  }
  switch (loss(facts)) {
    case 'Collapse': return 'Upgrades cost Stardust, from your stars. Collapse takes them back.';
    case 'Galaxy': return `Upgrades cost Stardust. A new Galaxy takes them back, with your stars${facts.merge ? ', but not Merge' : ''}.`;
    default: return 'Upgrades cost Stardust, from your stars. Collapse does not touch them.';
  }
}
