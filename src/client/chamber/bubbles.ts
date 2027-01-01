import { global, player } from '../../../Source_TS/Player.ts';
import { draw } from './draw.ts';
import { copy, Counted, element, luck, type Scene } from './scene.ts';
import { charge, World, type Reading } from './world.ts';

const NAMES = ['particle', 'atom', 'molecule'] as const;
const AROUND = 2 * Math.PI * 15;

function read(): Reading {
  const structures = [1, 2, 3].map((i) => player.buildings[1][i as 1 | 2 | 3]);
  return {
    made: structures.map(({ true: made }) => made),
    have: structures.map(({ current }) => current.toNumber()),
    energy: player.discharge.energy,
    next: global.dischargeInfo.next,
    goals: player.discharge.current,
    discharge: player.upgrades[1][5] === 1,
  };
}

/** Microworld: a bubble chamber. */
export function openBubbles(screen: CanvasRenderingContext2D, trails: CanvasRenderingContext2D, section: HTMLElement): Scene {
  const numbers = element('<p class="ofBubbles"><b></b><span>quarks, +<span></span> a second</span></p>');
  const quarks = numbers.querySelector('b')!;
  const rate = numbers.querySelector<HTMLElement>('span > span')!;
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
      counted.seen(now.made);
      if (size.width) {
        world.step(seconds, now, size);
        draw(screen, trails, world, now, size, Math.min(0.05, seconds));
      }
      copy(quarksNow!, quarks);
      copy(rateNow!, rate);
      copy(energyNow!, energy);
      const full = charge(now);
      arc.setAttribute('stroke-dasharray', `${full * AROUND} ${AROUND}`);
      reset.classList.toggle('full', full === 1);
      document.documentElement.classList.toggle('chamberDischarge', now.discharge);
    },
    told(moment) { if (moment === 'discharge') world.discharge(); },
    boost: (affects) => world.boost(affects),
    made: () => NAMES[counted.last(read().made)] ?? 'made',
    charge: () => charge(read()),
    remove() { numbers.remove(); gauge.remove(); },
  };
}
