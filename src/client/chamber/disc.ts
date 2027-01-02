import { global, player } from '../../../Source_TS/Player.ts';
import Overlimit from '../../../Source_TS/Limit.ts';
import { calculateEffects } from '../../../Source_TS/Stage.ts';
import { drawDust } from './drawDust.ts';
import { Dust, type DustReading } from './dust.ts';
import { copy, Counted, element, luck, type Scene } from './scene.ts';

const STAGE = 3;
const NAMES = ['grain', 'rock', 'globe', 'globe', 'globe'] as const;
const AROUND = 2 * Math.PI * 15;

/** From the second level of that milestone, all the Mass ever made counts. */
const ofAll = (): boolean => player.strangeness[STAGE][4]! >= 2;
/** Ranks then come by themselves too and reset nothing: in true vacuum, only once the Void gave it. */
export const byThemselves = (): boolean => ofAll() && (!player.inflation.vacuum || player.challenges.supervoid[3]! >= 2);
const mass = (): Overlimit => player.buildings[STAGE][0][ofAll() ? 'total' : 'current'];

/** From 0 to 1, by orders of magnitude: up to the next Rank, or to what the next stage asks for. */
function progress(): number {
  // All the Mass there is after a reset: what the first grain costs.
  const first = global.buildingsInfo.firstCost[STAGE]![1]!;
  const from = new Overlimit(first).log(10).toNumber();
  const to = new Overlimit(calculateEffects.rankCost()).log(10).toNumber();
  const now = new Overlimit(mass()).max(first).log(10).toNumber();
  return Math.max(0, Math.min(1, (now - from) / (to - from)));
}
/** As the original decides it. */
function ready(): boolean {
  const { rank } = player.accretion;
  return rank < global.accretionInfo.maxRank && !byThemselves() && (rank === 0 || !mass().lessThan(calculateEffects.rankCost()));
}

function read(): DustReading {
  const structures = player.buildings[STAGE];
  const upgrades = player.upgrades[STAGE];
  return {
    rank: player.accretion.rank,
    progress: progress(),
    made: (player.inflation.vacuum ? [1, 2, 3, 4, 5] as const : [1, 2, 3, 4] as const).map((i) => structures[i].true),
    magma: upgrades[6] === 1,
    atmosphere: upgrades[9] === 1,
    rings: upgrades[12] === 1,
  };
}

/** Accretion: a disc of dust that falls on what it makes. */
export function openDisc(screen: CanvasRenderingContext2D, space: CanvasRenderingContext2D, section: HTMLElement): Scene {
  const numbers = element('<p class="ofDisc"><b></b><span>Mass<i>, +<span></span> a second</i></span></p>');
  const big = numbers.querySelector('b')!;
  const gaining = numbers.querySelector('i')!;
  const perSecond = gaining.querySelector('span')!;
  section.append(numbers);
  const gauge = element('<div class="gauge ofDisc"><svg viewBox="0 0 38 38"><circle cx="19" cy="19" r="15"/><circle cx="19" cy="19" r="15" transform="rotate(-90 19 19)"/></svg><p><b></b><span>Rank <span></span></span></p></div>');
  const arc = gauge.querySelectorAll('circle')[1]!;
  const name = gauge.querySelector('b')!;
  const number = gauge.querySelector<HTMLElement>('span > span')!;
  const reset = document.getElementById('reset0Main')!;
  reset.prepend(gauge);
  const copied = ([['footerStat1Span', big], ['rankName', name]] as const).map(([id, to]) => [document.getElementById(id)!, to] as const);

  const perSecondNow = document.getElementById('building1Prod')!;
  // There, Preons make the Mass: dust only lets them make more.
  const perSecondInVacuum = document.querySelector<HTMLElement>('#massProduction > span')!;

  const dust = new Dust(luck);
  const counted = new Counted();
  return {
    get calm() { return dust.calm; },
    set calm(calm) { dust.calm = calm; },
    get slow() { return dust.slow; },
    set slow(slow) { dust.slow = slow; },
    show(seconds, size) {
      const now = read();
      counted.seen(now.made);
      if (size.width) {
        dust.step(seconds, now, size);
        drawDust(screen, space, dust, now, size);
      }
      for (const [from, to] of copied) copy(from, to);
      const { vacuum } = player.inflation;
      copy(vacuum ? perSecondInVacuum : perSecondNow, perSecond);
      gaining.hidden = now.rank === 0 || !new Overlimit(global.buildingsInfo.producing[vacuum ? 1 : STAGE]![1]!).moreThan(0);
      number.textContent = String(now.rank);
      const full = ready();
      arc.setAttribute('stroke-dasharray', `${(now.rank === 0 ? 1 : now.progress) * AROUND} ${AROUND}`);
      reset.classList.toggle('full', full);
    },
    told() { /* The disc tells it by itself, whoever takes the Rank. */ },
    boost: (affects) => dust.boost(affects),
    made: () => NAMES[counted.last(read().made)] ?? 'made',
    charge: () => null,
    remove() { numbers.remove(); gauge.remove(); },
  };
}
