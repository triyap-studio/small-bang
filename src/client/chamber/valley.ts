import { global, player } from '../../../Source_TS/Player.ts';
import { calculateEffects } from '../../../Source_TS/Stage.ts';
import { drawWater } from './drawWater.ts';
import { copy, Counted, element, luck, type Scene } from './scene.ts';
import { Water, type WaterReading } from './water.ts';

const STAGE = 2;
const NAMES = ['drop', 'puddle', 'basin', 'basin', 'basin', 'basin'] as const;
/** Under this, the original asks whether one is sure. */
const WORTH = 2;

function read(): WaterReading {
  const structures = player.buildings[STAGE];
  const { vacuum } = player.inflation;
  return {
    vacuum,
    made: (vacuum ? [1, 2, 3, 4, 5, 6] as const : [1, 2, 3, 4, 5] as const).map((i) => structures[i].true),
    drops: structures[1].current.toNumber(),
    clouds: player.vaporization.clouds,
    rain: player.researchesExtra[STAGE][1]!,
    stream: player.upgrades[STAGE][5] === 1,
    river: player.upgrades[STAGE][6] === 1,
  };
}

/** As the original works it out before it asks. */
function gain(): number {
  const level = player.researchesExtra[STAGE][1]!;
  const [rain, more] = [calculateEffects.S2Extra1(level), calculateEffects.S2Extra1(level, true)];
  return calculateEffects.clouds(true) / calculateEffects.clouds() * (more / rain) * (calculateEffects.S2Extra2(more) / calculateEffects.S2Extra2(rain));
}

/** Submerged: a valley that fills up. */
export function openValley(screen: CanvasRenderingContext2D, backdrop: CanvasRenderingContext2D, section: HTMLElement): Scene {
  const numbers = element('<p class="ofValley"><b></b><span>Drops<i>, +<span></span> a second</i></span><span><span></span> Moles<i>, +<span></span> a second</i></span><span class="clouds"><span></span> Clouds</span></p>');
  const big = numbers.querySelector('b')!;
  const [perSecond, moles, molesPerSecond, clouds] = numbers.querySelectorAll<HTMLElement>('span span');
  const [gaining, making] = numbers.querySelectorAll('i') as unknown as [HTMLElement, HTMLElement];
  const cloudy = numbers.querySelector<HTMLElement>('.clouds')!;
  section.append(numbers);
  const gauge = element('<div class="gauge ofValley"><svg viewBox="0 0 24 24"><path d="M7 13a4 4 0 0 1 0-8 5 5 0 0 1 10-1 4.5 4.5 0 0 1 0 9zM8 21c-1.5-1.5 1.5-2 0-4M12 21c-1.5-1.5 1.5-2 0-4M16 21c-1.5-1.5 1.5-2 0-4"/></svg><p><b>Vaporization</b><span>Puddles ×<span></span></span></p></div>');
  const stronger = gauge.querySelector<HTMLElement>('span > span')!;
  const reset = document.getElementById('reset0Main')!;
  reset.prepend(gauge);
  const copied = ([['footerStat2Span', big], ['building2Prod', perSecond], ['footerStat1Span', moles], ['footerStat3Span', clouds]] as const)
    .map(([id, to]) => [document.getElementById(id)!, to!] as const);
  const [molesNow, molesInVacuum] = ['#building1Prod', '#molesProduction > span'].map((id) => document.querySelector<HTMLElement>(id)!);
  const strongerNow = document.querySelector<HTMLElement>('#vaporizationBoostTotal > span')!;

  const water = new Water(luck);
  const counted = new Counted();
  return {
    get calm() { return water.calm; },
    set calm(calm) { water.calm = calm; },
    get slow() { return water.slow; },
    set slow(slow) { water.slow = slow; },
    show(seconds, size) {
      const now = read();
      counted.seen(now.made);
      if (size.width) {
        water.step(seconds, now, size);
        drawWater(screen, backdrop, water, now, size);
      }
      for (const [from, to] of copied) copy(from, to);
      // There, Drops only improve the Tritium of Microworld, which makes them.
      copy(now.vacuum ? molesInVacuum! : molesNow!, molesPerSecond!);
      making.hidden = now.vacuum === true && player.upgrades[1][8] !== 1;
      copy(strongerNow, stronger);
      const vaporization = player.upgrades[STAGE][2] === 1;
      gaining.hidden = !(global.buildingsInfo.producing[STAGE]![2] as number > 0);
      cloudy.hidden = !vaporization;
      reset.classList.toggle('full', vaporization && global.vaporizationInfo.get > 0 && gain() >= WORTH);
    },
    told() { /* The water tells it by itself, whoever vaporizes it. */ },
    boost: (affects) => water.boost(affects),
    made: () => NAMES[counted.last(read().made)] ?? 'made',
    charge: () => null,
    remove() { numbers.remove(); gauge.remove(); },
  };
}
