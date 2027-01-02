import Overlimit from '../../../Source_TS/Limit.ts';
import { global, player } from '../../../Source_TS/Player.ts';
import { assignBuildingsProduction } from '../../../Source_TS/Stage.ts';
import { draw } from './draw.ts';
import { copy, Counted, element, luck, say, type Scene } from './scene.ts';
import { charge, World, type Reading } from './world.ts';

const NAMES = ['particle', 'atom', 'molecule'] as const;
const NAMES_IN_VACUUM = ['preon', 'quark', ...NAMES] as const;
const AROUND = 2 * Math.PI * 15;

function read(): Reading {
  const { vacuum } = player.inflation;
  const structures = (vacuum ? [3, 4, 5] : [1, 2, 3]).map((i) => player.buildings[1][i as 1]);
  return {
    made: structures.map(({ true: made }) => made),
    ...(vacuum && { under: [player.buildings[1][1].true, player.buildings[1][2].true] }),
    have: structures.map(({ current }) => current.toNumber()),
    energy: player.discharge.energy,
    next: global.dischargeInfo.next,
    goals: player.discharge.current,
    discharge: player.upgrades[1][5] === 1,
  };
}

const MARGIN = 1.05;
/** Preons would make more without their limit. The margin is for what was bought since the game last counted. */
function isHeld(): boolean {
  return player.inflation.vacuum && assignBuildingsProduction.S1Build1(true).moreThan(new Overlimit(global.buildingsInfo.producing[1][1]).multiply(MARGIN));
}
/** In the original's order. */
const made = ({ made: structures, under = [] }: Reading): number[] => [...under, ...structures];

/** Microworld: a bubble chamber. In true vacuum, with what particles are made of. */
export function openBubbles(screen: CanvasRenderingContext2D, trails: CanvasRenderingContext2D, section: HTMLElement): Scene {
  const numbers = element('<p class="ofBubbles"><b></b><span><span></span>, +<span></span> a second<span></span></span></p>');
  const quarks = numbers.querySelector('b')!;
  const [what, rate, limit] = numbers.querySelectorAll<HTMLElement>('span > span') as unknown as [HTMLElement, HTMLElement, HTMLElement];
  section.append(numbers);
  const gauge = element(`<div class="gauge ofBubbles"><svg viewBox="0 0 38 38"><circle cx="19" cy="19" r="15"/><circle cx="19" cy="19" r="15" transform="rotate(-90 19 19)"/></svg><p><b>Discharge</b><span><span></span> Energy</span></p></div>`);
  const arc = gauge.querySelectorAll('circle')[1]!;
  const energy = gauge.querySelector<HTMLElement>('span > span')!;
  const reset = document.getElementById('reset0Main')!;
  reset.prepend(gauge);
  const [quarksNow, rateNow, energyNow] = ['footerStat1Span', 'building1Prod', 'footerStat2Span'].map((id) => document.getElementById(id)!);

  const world = new World(luck);
  const counted = new Counted();
  return {
    get calm() { return world.calm; },
    set calm(calm) { world.calm = calm; },
    get slow() { return world.slow; },
    set slow(slow) { world.slow = slow; },
    show(seconds, size) {
      const now = read();
      const held = isHeld();
      counted.seen(made(now));
      if (size.width) {
        world.step(seconds, now, size);
        draw(screen, trails, world, now, size, Math.min(0.05, seconds), held);
      }
      copy(quarksNow!, quarks);
      say(now.under ? 'Mass' : 'quarks', what);
      say(held ? ', at the limit of Preons' : '', limit);
      copy(rateNow!, rate);
      copy(energyNow!, energy);
      const full = charge(now);
      arc.setAttribute('stroke-dasharray', `${full * AROUND} ${AROUND}`);
      reset.classList.toggle('full', full === 1);
      document.documentElement.classList.toggle('chamberDischarge', now.discharge);
    },
    told(moment) { if (moment === 'discharge') world.discharge(); },
    boost: (affects) => world.boost(affects),
    made: () => (player.inflation.vacuum ? NAMES_IN_VACUUM : NAMES)[counted.last(made(read()))] ?? 'made',
    charge: () => charge(read()),
    remove() { numbers.remove(); gauge.remove(); },
  };
}
