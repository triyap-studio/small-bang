/** What the list of upgrades says in Intergalactic: facts of the game in, lines out. No page and no game here. */

import { says, TITLES, write, type Item, type Line, type Pair, type Titles, type Words } from './upgrades.ts';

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
  /** What only true vacuum has, or null outside it. */
  vacuum: { automatic: boolean; /** Levels of Upgrade automatization. */ bought: number; /** Nebulas may make Quasi-stars: not always in the Void. */ quasi: boolean; /** Submerged is no longer reset with the others. */ spared: boolean } | null;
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
    /** What each one made multiplies its kind by. */
    swarms: Pair;
    clouds: Pair;
    /** Galaxies in a Group. */
    group: string;
    /** What the next level adds, or null at the last one. */
    makes: string | null;
    boosts: string | null;
    /** What Auto Structures would make next. `undefined`: the game does not name it yet. */
    auto: string | null | undefined;
  };
}

const each = ([now, then]: Pair): string => `×${now}${then === null ? '' : ` → ×${then}`} each`;
/** In the order one can afford them. Those that always cost more than a number holds are not here: see `isHeld`. */
const words = ({ vacuum }: Pick<GalaxyFacts, 'vacuum'>): Record<string, Words<GalaxyFacts['numbers']>> => ({
  upgrades0: says('nebula', ({ nebulas }) => `Nebulas are ${nebulas}× stronger`),
  upgrades1: says('cluster', ({ clusters }) => `Star clusters are ${clusters}× stronger`),
  upgrades2: says('galaxy', 'Each Galaxy boosts more', ({ galaxy }) => each(galaxy), { needs: 'Needs a Galaxy first' }),
  upgrades3: says('merge', 'Unlocks Merge', () => 'Brings Galaxies together'),
  upgrades4: says('nebula', ({ burst }) => `Nebulas are ${burst}× stronger`),
  upgrades5: says('cluster', ({ burst }) => `Star clusters are ${burst}× stronger`),
  researchesExtra0: says('galaxy', 'Unlocks Galaxies', () => (vacuum ? 'Stars need no Solar mass then' : 'No more Solar mass limits'), { needs: 'Needs Gravitational bound' }),
  researchesExtra1: says('merge', 'Merge also makes Galaxy groups', ({ group }) => `${group} Galaxies each`),
  researches0: says('nebula', 'Nebulas are 2× stronger', ({ makes }) => (makes === null ? (vacuum?.quasi === false ? 'No Quasi-stars in the Void' : `They make all ${vacuum ? 'five' : 'four'} stars`) : `Also make ${makes}`)),
  researches1: says('cluster', 'Star clusters are 2× stronger', ({ boosts }) => (boosts === null ? `They boost all ${vacuum ? 'five' : 'four'} stars` : `Also boost ${boosts}`)),
  // The original describes these two the other way round. This is what they do.
  researches2: says('cluster', 'Each Star cluster you make boosts them all', ({ swarms }) => each(swarms)),
  researches3: says('nebula', 'Each Nebula you make boosts them all', ({ clouds }) => each(clouds)),
  ...(vacuum && { researchesAuto0: says('all', 'Buys special researches for you', () => 'In every Stage', { needs: `Buy it in ${vacuum.bought < 1 ? 'Submerged' : 'Accretion'} first` }) }),
  ASR0: says('all', 'Makes structures for you', ({ auto }) => (auto === null ? 'All three' : `Next: ${auto ?? 'still unknown'}`)),
});

export function galaxyLines(facts: GalaxyFacts): Line[] {
  const { dust, max, opened: [nebulas, clusters, system], galaxies, merge, universes, vacuum, items, numbers } = facts;
  const special = facts.stable ? universes : -1;
  const shown: Record<string, boolean> = {
    upgrades0: nebulas, upgrades1: clusters, upgrades2: galaxies, upgrades3: galaxies && merge, upgrades4: universes >= 1, upgrades5: universes >= 1,
    researches0: nebulas, researches1: clusters, researches2: universes >= 3, researches3: universes >= 3,
    researchesExtra0: system, researchesExtra1: special >= 2,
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
    const { spared } = facts.vacuum;
    const galaxy = facts.galaxies ? ` A new Galaxy${facts.merge ? ' or a Merge' : ''} takes them back and starts the Stages before Abyss again${spared ? ', except Submerged' : ''}.${facts.merge ? ' Special researches and the upgrade that unlocks Merge stay.' : ''}` : '';
    const others = facts.bound ? '' : ` In the Void, Collapse and a Rank take them back too${spared ? '' : ', and Vaporization takes the upgrades'}.`;
    return `Upgrades cost Stardust, from your stars.${galaxy}${others}`;
  }
  switch (loss(facts)) {
    case 'Collapse': return 'Upgrades cost Stardust, from your stars. Collapse takes them back.';
    case 'Galaxy': return `Upgrades cost Stardust. A new Galaxy${facts.merge ? ' or a Merge' : ''} takes them back, with your stars.${facts.merge ? ' The upgrade that unlocks Merge stays.' : ''}`;
    default: return 'Upgrades cost Stardust, from your stars. Collapse does not touch them.';
  }
}
