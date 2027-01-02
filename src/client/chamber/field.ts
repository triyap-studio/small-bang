import Overlimit from '../../../Source_TS/Limit.ts';
import { global, player } from '../../../Source_TS/Player.ts';
import { calculateEffects } from '../../../Source_TS/Stage.ts';
import { format } from '../../../Source_TS/Update.ts';
import { Deep, type DeepReading } from './deep.ts';
import { drawDeep } from './drawDeep.ts';
import { copy, Counted, element, luck, type Scene } from './scene.ts';
import { rate } from './sky.ts';

const NAMES = ['cloud', 'swarm'] as const;

const made = (): number[] => [player.buildings[5][1].true, player.buildings[5][2].true];
function read(): DeepReading {
  const [, nebulas, clusters, galaxies] = player.buildings[5];
  const [, ...stars] = player.buildings[4];
  return {
    nebulas: nebulas.current.toNumber(),
    clusters: clusters.current.toNumber(),
    galaxies: galaxies.current.toNumber(),
    selfMade: galaxies.true,
    stars: new Overlimit(0).allPlus(...stars.map(({ current }) => current)).toNumber(),
  };
}

/** Merge only brings Galaxies together, as the player chose. Otherwise it changes the Vacuum. */
const keepsVacuum = (): boolean => player.inflation.vacuum
  ? !(global.sessionToggles[2]! && player.challenges.stability >= 4 && player.challenges.active === null)
  : global.sessionToggles[2]! && player.tree[0][4]! >= 1 && player.tree[1][9]! >= 1 && player.challenges.active !== 1;

/** Intergalactic: clouds, swarms and spirals among the stars of Interstellar. */
export function openField(screen: CanvasRenderingContext2D, space: CanvasRenderingContext2D, section: HTMLElement): Scene {
  const numbers = element('<p class="ofField"><b></b><span>Stardust<i>, +<span></span> a second</i></span><span><span></span> Stars</span><span><span></span> Solar mass</span></p>');
  const big = numbers.querySelector('b')!;
  const gaining = numbers.querySelector('i')!;
  const [perSecond, stars, mass] = numbers.querySelectorAll<HTMLElement>('span span');
  section.append(numbers);
  const gauge = element('<div class="gauge ofField"><svg viewBox="0 0 24 24"><path d="M9 11a3 3 0 1 0-3 3c4 0 6-3 5-7M15 13a3 3 0 1 0 3-3c-4 0-6 3-5 7M2 9c1-4 5-6 8-5M22 15c-1 4-5 6-8 5"/></svg><p><b>Merge</b><span class="toGo"></span><span class="after">Boost ×<span></span>² after it</span></p></div>');
  const toGo = gauge.querySelector<HTMLElement>('.toGo')!;
  const after = gauge.querySelector<HTMLElement>('.after')!;
  const stronger = after.querySelector('span')!;
  const reset = document.getElementById('reset0Main')!;
  reset.prepend(gauge);
  const copied = ([['footerStat1Span', big], ['footerStat3Span', stars], ['footerStat2Span', mass]] as const).map(([id, to]) => [document.getElementById(id)!, to!] as const);
  const strongerNow = document.querySelector<HTMLElement>('#mergeBoostTotal > span')!;

  const deep = new Deep(luck);
  const counted = new Counted();
  return {
    get calm() { return deep.calm; },
    set calm(calm) { deep.calm = calm; },
    get slow() { return deep.slow; },
    set slow(slow) { deep.slow = slow; },
    show(seconds, size) {
      counted.seen(made());
      if (size.width) {
        deep.step(seconds, read(), size);
        drawDeep(screen, space, deep, size);
      }
      for (const [from, to] of copied) copy(from, to);
      copy(strongerNow, stronger);
      const dust = rate();
      const text = format(dust, { padding: true });
      if (perSecond!.textContent !== text) perSecond!.textContent = text;
      gaining.hidden = !dust.moreThan(0);
      // True vacuum asks for none to go back.
      const needed = player.inflation.vacuum ? 0 : calculateEffects.mergeRequirement();
      const keeps = keepsVacuum();
      const galaxies = player.buildings[5][3].true;
      after.hidden = !keeps;
      // Once the Vacuum was changed it needs none.
      toGo.hidden = keeps || needed <= 0;
      const count = galaxies >= needed ? 'Enough Galaxies' : `${format(galaxies)} of ${format(needed)} Galaxies`;
      if (toGo.textContent !== count) toGo.textContent = count;
      // The first time, the button still says what it requires: nothing else tells that it works.
      reset.classList.toggle('full', !keeps && needed > 0 && galaxies >= needed && player.upgrades[5][3] === 1);
    },
    told() { /* The field tells it by itself, whoever makes a Galaxy. */ },
    boost: (affects) => deep.boost(affects),
    made: () => NAMES[counted.last(made())] ?? 'made',
    charge: () => null,
    remove() { numbers.remove(); gauge.remove(); },
  };
}
