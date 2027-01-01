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
    /** What the next level adds, or null at the last one. */
    makes: string | null;
    boosts: string | null;
    /** What Auto Structures would make next. `undefined`: the game does not name it yet. */
    auto: string | null | undefined;
  };
}

/** In the order one can afford them. */
const WORDS: Record<string, Words<GalaxyFacts['numbers']>> = {
  upgrades0: says('nebula', ({ nebulas }) => `Nebulas are ${nebulas}× stronger`),
  upgrades1: says('cluster', ({ clusters }) => `Star clusters are ${clusters}× stronger`),
  upgrades2: says('galaxy', 'Each Galaxy boosts more', ({ galaxy: [now, then] }) => `×${now}${then === null ? '' : ` → ×${then}`} each`, { needs: 'Needs a Galaxy first' }),
  upgrades3: says('merge', 'Unlocks Merge', () => 'Brings Galaxies together'),
  upgrades4: says('nebula', ({ burst }) => `Nebulas are ${burst}× stronger`),
  upgrades5: says('cluster', ({ burst }) => `Star clusters are ${burst}× stronger`),
  researchesExtra0: says('galaxy', 'Unlocks Galaxies', () => 'No more Solar mass limits', { needs: 'Needs Gravitational bound' }),
  researches0: says('nebula', 'Nebulas are 2× stronger', ({ makes }) => (makes === null ? 'They make all four stars' : `Also make ${makes}`)),
  researches1: says('cluster', 'Star clusters are 2× stronger', ({ boosts }) => (boosts === null ? 'They boost all four stars' : `Also boost ${boosts}`)),
  ASR0: says('all', 'Makes structures for you', ({ auto }) => (auto === null ? 'All three' : `Next: ${auto ?? 'still unknown'}`)),
};

export function galaxyLines({ dust, max, opened: [nebulas, clusters, system], galaxies, merge, universes, items, numbers }: GalaxyFacts): Line[] {
  const shown: Record<string, boolean> = {
    upgrades0: nebulas, upgrades1: clusters, upgrades2: galaxies, upgrades3: galaxies && merge, upgrades4: universes >= 1, upgrades5: universes >= 1,
    researches0: nebulas, researches1: clusters, researchesExtra0: system, ASR0: true,
  };
  return write(items, WORDS, numbers, { has: dust, free: false, max, multiplies: true }, (id) => shown[id]!);
}

/** What takes upgrades and researches back. */
const loss = ({ bound, galaxies }: GalaxyFacts): string | null => !bound ? 'Collapse' : galaxies ? 'Galaxy' : null;
export function galaxyTitles(facts: GalaxyFacts): Titles {
  const by = loss(facts);
  return { ...TITLES, researchesExtra: 'Special research', ...(by && { upgrades: `Upgrades, lost at each ${by}`, researches: `Researches, lost at each ${by}` }) };
}
export function galaxyHint(facts: GalaxyFacts): string {
  if (!facts.opened[0] && !facts.opened[1]) return 'Milestones of the first stages open this one.';
  switch (loss(facts)) {
    case 'Collapse': return 'Upgrades cost Stardust, from your stars. Collapse takes them back.';
    case 'Galaxy': return `Upgrades cost Stardust. A new Galaxy takes them back, with your stars${facts.merge ? ', but not Merge' : ''}.`;
    default: return 'Upgrades cost Stardust, from your stars. Collapse does not touch them.';
  }
}
