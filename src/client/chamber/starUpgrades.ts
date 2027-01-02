/** What the list of upgrades says in Interstellar: facts of the game in, lines out. No page and no game here. */

import { grows, says, TITLES, write, type Item, type Line, type Pair, type Titles, type Words } from './upgrades.ts';

export interface StarsInVacuum {
  /** The game shows each of these. */
  capture: boolean;
  inner: boolean;
  quark: boolean;
  white: boolean;
  automatic: boolean;
  /** Iron opens Intergalactic space too. */
  intergalactic: boolean;
  /** Quasi-stars can be made: in the Void, they have to be unlocked elsewhere first. */
  quasi: boolean;
  /** Levels of Upgrade automatization: Submerged sells the first, Accretion the second. */
  bought: number;
  /** Collapse no longer resets Submerged. */
  spared: boolean;
  /** In the Void, a Rank starts this stage over too. */
  ranked: boolean;
  /** What Black holes multiply by, already written the way the game writes it. */
  holes: string;
}
export interface StarFacts {
  dust: number;
  /** "Max create" counts now. */
  max: boolean;
  /** Collapse is owned, and would take researches back. */
  loses: boolean;
  /** Red giants, Neutron stars and Black holes: whether there are some, or a Galaxy that stands for them. */
  remnants: [boolean, boolean, boolean];
  /** Levels of the milestone that opens more: Planetary nebula, White dwarfs, Helium fusion. */
  opened: number;
  /** The game lets Nucleosynthesis be seen. */
  nucleosynthesis: boolean;
  /** The heaviest Element ever made: only the next three are shown. */
  heaviest: number;
  /** Why a line is closed, for those that are. */
  needs: Record<string, string>;
  /** What only true vacuum has, or null outside it. */
  vacuum: StarsInVacuum | null;
  items: Item[];
  /** Already written the way the game writes them. */
  numbers: {
    /** What all stars are multiplied by. */
    planets: Pair;
    /** What each star multiplies the others by. */
    each: Pair;
    burst: Pair;
    transfer: string;
    /** Solar mass the next kind of star needs: empty when it is there already, null when there is no other kind. */
    nova: string | null;
    /** The boost of Red giants is raised to. */
    carbon: string;
    chromium: string;
    beryllium: string;
    /** What Auto Structures would make next. `undefined`: the game does not name it yet. */
    auto: string | null | undefined;
  };
}

/** In the order one can afford them. */
const WORDS: Record<string, Words<StarFacts['numbers']>> = {
  upgrades0: says('mass', 'Unlocks Collapse', () => 'Start over with a boost'),
  upgrades1: says('all', 'Unlocks the first 5 Elements', () => 'Each one is a boost'),
  upgrades2: says('all', 'Unlocks 5 more Elements', () => 'And more with a Neutron star'),
  upgrades3: says('all', 'Unlocks 2 more Elements', () => 'The ones after Iron'),
  upgrades4: says('all', 'Unlocks even more Elements', () => 'The heaviest ones'),
  elements1: says('brown', 'Brown dwarfs are 2× stronger'),
  elements2: says('stars', 'Star prices rise more slowly'),
  elements3: says('mass', 'Brown dwarfs give more Solar mass'),
  elements4: says('stars', ({ beryllium }) => `All stars are ${beryllium}× stronger`),
  elements5: says('mass', 'Brown dwarfs give Solar mass together', () => 'More for each one you make'),
  elements6: says('giant', 'Red giants boost more', ({ carbon }) => `Their boost ^${carbon}`),
  elements7: says('stars', 'Star system: 2 more levels'),
  elements8: says('stars', 'Star prices rise even more slowly'),
  elements9: says('stars', 'Planetary system: 12 more levels'),
  elements10: says('mass', 'Collapse gives 2× more Solar mass'),
  elements11: says('stars', 'Protoplanetary disk: 1 more level'),
  elements12: says('neutron', 'Neutron stars boost each other'),
  elements13: says('stars', 'Stars cost 100× less'),
  elements14: says('stars', ({ beryllium }) => `All stars are ${beryllium}× stronger`),
  elements15: says('mass', 'All your stars give Solar mass'),
  elements16: says('stars', 'Star system: 1 more level'),
  elements17: says('stars', 'Planetary system: 24 more levels'),
  elements18: says('hole', 'Black holes boost more'),
  elements19: says('stars', 'Planetary system counts one level more'),
  elements20: says('stars', 'Star system: 1 more level'),
  elements21: says('mass', 'Solar mass boosts more'),
  elements22: says('neutron', 'Red giants count as Neutron stars too'),
  elements23: says('mass', 'Solar mass makes Gamma-ray burst stronger'),
  elements24: says('stars', 'Stardust you keep boosts all stars', ({ chromium }) => `Stars ×${chromium}`),
  elements25: says('stars', 'Star system: 1 more level'),
  elements26: says('all', 'Opens Intergalactic space', () => 'The next stage'),
  elements27: says('giant', 'Red giants boost Brown dwarfs too', () => 'Chromium is stronger'),
  elements28: says('giant', 'Red giants count 1.5 times', () => 'Star system: 1 more level'),
  elements29: says('all', 'Iron rewards more at a Stage reset'),
  elements30: says('all', 'More Merges for each new Element'),
  elements31: says('stars', 'Star system: 1 more level'),
  elements32: says('all', 'Galaxy prices rise more slowly'),
  elements33: says('giant', 'Red giants boost Red supergiants too'),
  elements34: says('stars', 'Star system: 1 more level'),
  elements35: says('hole', 'Inner Black hole: 1 more level'),
  elements36: says('all', 'More levels of More Merges'),
  elements37: says('stars', 'Star system: 1 more level'),
  researchesExtra0: says('all', 'Unlocks a new kind of star', ({ nova }) => (nova === null ? 'All of them' : nova ? `It needs ${nova} Solar mass` : 'You have the Solar mass')),
  researchesExtra1: says('mass', 'Star system gives Solar mass', ({ transfer }) => `×${transfer}, and it is stronger`),
  researchesExtra2: says('giant', 'Carbon is stronger', () => 'Star system: 1 more level'),
  researches0: says('stars', 'Planets make all stars stronger', ({ planets }) => grows('Stars', planets)),
  researches1: says('stars', 'Each star you make boosts them all', ({ each: [now, then] }) => `×${now}${then === null ? '' : ` → ×${then}`} each`),
  researches2: says('stars', 'Planetary system is stronger', () => 'And has 3 more levels'),
  researches3: says('sequence', 'Main sequence is 2× stronger', () => 'Planetary system: +3 levels'),
  researches4: says('hole', 'Black holes boost all stars', ({ burst }) => grows('Stars', burst)),
  ASR0: says('all', 'Makes structures for you', ({ auto }) => (auto === null ? 'All four' : `Next: ${auto ?? 'still unknown'}`)),
};
/** What changes in true vacuum, and what is only there. Solar mass comes from Accretion there, and stars raise its limit. */
const vacuumWords = ({ intergalactic, quasi, bought, holes }: StarsInVacuum): typeof WORDS => ({
  // The original promises more Elements, but has none for it: nothing reads this upgrade.
  upgrades5: says('all', 'Does nothing yet', () => 'The game has no Element for it'),
  elements1: says('brown', 'Brown dwarfs and Puddles are 2× stronger'),
  elements3: says('mass', 'Brown dwarfs raise the limit of Solar mass more', () => 'And the limit of Cosmic dust'),
  elements4: says('stars', ({ beryllium }) => `All stars and Cosmic dust are ${beryllium}× stronger`),
  elements5: says('mass', 'Brown dwarfs raise the limit of Solar mass together', () => 'And the limit of Cosmic dust'),
  elements10: says('mass', 'The limit of Solar mass is 2× higher', () => 'And the limit of Preons'),
  elements14: says('stars', ({ beryllium }) => `All stars and Cosmic dust are ${beryllium}× stronger`),
  elements15: says('mass', 'All your stars raise the limit of Solar mass', () => 'And the limit of Cosmic dust'),
  elements26: quasi
    ? says('quasi', 'Unlocks Quasi-stars', () => (intergalactic ? 'And Intergalactic space' : 'The fifth kind of star'))
    : says('all', intergalactic ? 'Opens Intergalactic space' : 'A Stage reset gives more', () => 'No Quasi-stars in the Void yet'),
  researchesExtra1: says('mass', 'Star system raises the limit of Solar mass', ({ transfer }) => `×${transfer}, and it is stronger`),
  researchesExtra3: says('neutron', 'Neutron stars make stars cheaper', () => 'Star system: 1 more level'),
  researchesExtra4: says('hole', 'Black holes speed up everything', () => `×${holes}`),
  researches5: says('hole', 'Quasi-stars leave Black holes too', () => 'One each for every level'),
  researchesAuto0: says('all', 'Buys special researches for you', () => 'In every Stage', { needs: `Buy it in ${bought < 1 ? 'Submerged' : 'Accretion'} first` }),
  ASR0: says('all', 'Makes structures for you', ({ auto }) => (auto === null ? 'All five' : `Next: ${auto ?? 'still unknown'}`)),
});
/** Of those that come after the first ten, until Iron. */
const AHEAD = 3;

/** The game says what an Element does only once it was made. */
export const isSecret = ({ kind, index, level }: Item, heaviest: number): boolean => kind === 'elements' && level === 0 && index > heaviest;

export function starLines({ dust, max, remnants: [giant, , hole], opened, nucleosynthesis, heaviest, needs, vacuum, items, numbers }: StarFacts): Line[] {
  const only: Record<string, boolean> = vacuum ? { upgrades5: vacuum.capture, researches5: vacuum.inner, researchesExtra3: vacuum.quark, researchesExtra4: vacuum.white, researchesAuto0: vacuum.automatic } : {};
  const open = new Map(items.map((item) => [`${item.kind}${item.index}`, item.open]));
  const shown = (id: string): boolean => {
    if (id.startsWith('elements')) {
      const index = Number(id.slice('elements'.length));
      return !!open.get(id) && (index < 11 || index > 26 || index <= Math.max(heaviest + AHEAD, 10));
    }
    if (id in only) return only[id]!;
    switch (id) {
      case 'upgrades3': return opened >= 3;
      case 'upgrades4': return nucleosynthesis;
      case 'researches3': return giant && opened >= 1;
      case 'researches4': return hole;
      case 'researchesExtra1': return giant;
      case 'researchesExtra2': return giant && opened >= 2;
      default: return true;
    }
  };
  return write(items, vacuum ? { ...WORDS, ...vacuumWords(vacuum) } : WORDS, numbers, { has: dust, free: false, max, multiplies: true }, shown)
    .map((line) => {
      if (isSecret(line, heaviest)) return { ...line, affects: 'all', effect: 'Effect not known yet', detail: line.detail === null ? null : 'Make it to find out' };
      return line.state === 'locked' && needs[line.id] ? { ...line, detail: needs[line.id]! } : line;
    });
}

export const starTitles = ({ loses, vacuum }: StarFacts): Titles =>
  ({ ...TITLES, ...(vacuum && { researchesAuto: 'For all Stages' }), researchesExtra: 'Special researches', researches: loses ? 'Researches, lost at each Collapse' : TITLES.researches });
export function starHint({ loses, vacuum }: StarFacts): string {
  if (vacuum) {
    const taken = loses ? ` Collapse takes researches back, except the one for new stars, and starts the Stages before this one again${vacuum.spared ? ', but not Submerged' : ''}.` : '';
    const voided = vacuum.ranked ? ' In the Void, a Rank takes researches back too, except the special ones.' : '';
    return `Upgrades cost Stardust. Solar mass comes from your Mass in Accretion, up to a limit.${taken}${voided}`;
  }
  return loses
    ? 'Upgrades cost Stardust. Collapse takes researches back, except the one for new stars. The rest stays.'
    : 'Upgrades cost Stardust, like your stars do.';
}
