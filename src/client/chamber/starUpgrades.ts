/** What the list of upgrades says in Interstellar: facts of the game in, lines out. No page and no game here. */

import { grows, says, TITLES, write, type Item, type Line, type Pair, type Titles, type Words } from './upgrades.ts';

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
/** Of those that come after the first ten, until Iron. */
const AHEAD = 3;

/** The game says what an Element does only once it was made. */
export const isSecret = ({ kind, index, level }: Item, heaviest: number): boolean => kind === 'elements' && level === 0 && index > heaviest;

export function starLines({ dust, max, remnants: [giant, , hole], opened, nucleosynthesis, heaviest, needs, items, numbers }: StarFacts): Line[] {
  const open = new Map(items.map((item) => [`${item.kind}${item.index}`, item.open]));
  const shown = (id: string): boolean => {
    if (id.startsWith('elements')) {
      const index = Number(id.slice('elements'.length));
      return !!open.get(id) && (index < 11 || index > 26 || index <= Math.max(heaviest + AHEAD, 10));
    }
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
  return write(items, WORDS, numbers, { has: dust, free: false, max, multiplies: true }, shown)
    .map((line) => {
      if (isSecret(line, heaviest)) return { ...line, affects: 'all', effect: 'Effect not known yet', detail: line.detail === null ? null : 'Make it to find out' };
      return line.state === 'locked' && needs[line.id] ? { ...line, detail: needs[line.id]! } : line;
    });
}

export const starTitles = ({ loses }: StarFacts): Titles =>
  ({ ...TITLES, researchesExtra: 'Special researches', researches: loses ? 'Researches, lost at each Collapse' : TITLES.researches });
export const starHint = ({ loses }: StarFacts): string => loses
  ? 'Upgrades cost Stardust. Collapse takes researches back, except the one for new stars. The rest stays.'
  : 'Upgrades cost Stardust, like your stars do.';
