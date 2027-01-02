import Overlimit from '../../../Source_TS/Limit.ts';
import { effectsCache, global, player } from '../../../Source_TS/Player.ts';
import { calculateEffects } from '../../../Source_TS/Stage.ts';
import { format } from '../../../Source_TS/Update.ts';
import { drawStars } from './drawStars.ts';
import { copy, Counted, element, luck, type Scene } from './scene.ts';
import { Stars, type StarReading } from './stars.ts';

const STAGE = 4;
const NAMES = ['ember', 'star', 'giant', 'giant', 'giant'] as const;
/** From how many times stronger it is worth the researches it takes back. As much as autos wait for, at first. */
const WORTH = 2;

/** What all stars make a second. */
export function rate(): Overlimit {
  const [, ...each] = global.buildingsInfo.producing[4]!;
  return new Overlimit(0).allPlus(...each.slice(0, 5).map((one) => new Overlimit(one!))).multiply(global.inflationInfo.globalSpeed);
}
function read(): StarReading {
  const structures = player.buildings[STAGE];
  return {
    made: (player.inflation.vacuum ? [1, 2, 3, 4, 5] as const : [1, 2, 3, 4] as const).map((i) => structures[i].true),
    remnants: [...player.collapse.stars],
    mass: player.collapse.mass,
    rate: rate().toNumber(),
    white: player.researchesExtra[STAGE][2]! >= 1,
  };
}

/** As the original decides it. */
function usable(): boolean {
  const { newMass, starCheck } = global.collapseInfo;
  const level = player.strangeness[STAGE][4]!;
  return player.upgrades[STAGE][0] === 1 && level < 3 &&
    (newMass > player.collapse.mass || (level < 2 && (starCheck.some((count) => count > 0) || player.elements.includes(0.5, 1))));
}
/** As the original works out its "Total boost after Collapse". */
function gain(): number {
  const { mass, S4Research4, S5Upgrade2, star } = calculateEffects;
  let gained = mass(true) / mass() * (S4Research4(true) / S4Research4()) *
    (1 + (S5Upgrade2(true) - S5Upgrade2()) / effectsCache.galaxyBase) ** (player.buildings[5][3].true * 2);
  if (player.strangeness[STAGE][4]! < 2) {
    gained *= star[1](true) / star[1]() * (star[2](true) / star[2]());
    const [, brown, main, ...large] = global.buildingsInfo.producing[STAGE]!;
    const rest = new Overlimit(brown!).allPlus(...large.slice(0, 3).map((one) => new Overlimit(one!)));
    const all = new Overlimit(rest).plus(main!);
    if (all.moreThan(0)) gained *= new Overlimit(main!).multiply(star[0](true) / star[0]()).plus(rest).divide(all).toNumber();
  }
  return gained;
}

/** Interstellar: stars that light up in a nebula. */
export function openSky(screen: CanvasRenderingContext2D, nebula: CanvasRenderingContext2D, section: HTMLElement): Scene {
  const numbers = element('<p class="ofSky"><b></b><span>Stardust<i>, +<span></span> a second</i></span><span><span></span> Solar mass</span></p>');
  const big = numbers.querySelector('b')!;
  const gaining = numbers.querySelector('i')!;
  const [perSecond, mass] = numbers.querySelectorAll<HTMLElement>('span span');
  section.append(numbers);
  const gauge = element('<div class="gauge ofSky"><svg viewBox="0 0 24 24"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 1v4M12 19v4M1 12h4M19 12h4M4 4l3 3M17 17l3 3M20 4l-3 3M7 17l-3 3"/></svg><p><b>Collapse</b><span class="after">Stars ×<span></span> after it</span></p></div>');
  const after = gauge.querySelector<HTMLElement>('.after')!;
  const stronger = after.querySelector('span')!;
  const reset = document.getElementById('reset0Main')!;
  reset.prepend(gauge);
  const copied = ([['footerStat1Span', big], ['footerStat2Span', mass]] as const).map(([id, to]) => [document.getElementById(id)!, to!] as const);
  const strongerNow = document.querySelector<HTMLElement>('#collapseBoostTotal > span')!;

  const stars = new Stars(luck);
  const counted = new Counted();
  return {
    get calm() { return stars.calm; },
    set calm(calm) { stars.calm = calm; },
    get slow() { return stars.slow; },
    set slow(slow) { stars.slow = slow; },
    show(seconds, size) {
      const now = read();
      counted.seen(now.made);
      if (size.width) {
        stars.step(seconds, now, size);
        drawStars(screen, nebula, stars, now, size);
      }
      for (const [from, to] of copied) copy(from, to);
      copy(strongerNow, stronger);
      const text = format(rate(), { padding: true });
      if (perSecond!.textContent !== text) perSecond!.textContent = text;
      gaining.hidden = !(now.rate > 0);
      // Without stars there is nothing to compare, and from that milestone all of it comes by itself.
      after.hidden = !(now.rate > 0) || player.strangeness[STAGE][4]! >= 3;
      reset.classList.toggle('full', usable() && gain() >= WORTH);
    },
    told() { /* The sky tells it by itself, whoever collapses it. */ },
    boost: (affects) => stars.boost(affects),
    made: () => NAMES[counted.last(read().made)] ?? 'made',
    charge: () => null,
    remove() { numbers.remove(); gauge.remove(); },
  };
}
