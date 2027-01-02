import { player } from '../../../Source_TS/Player.ts';
import { calculateEffects } from '../../../Source_TS/Stage.ts';
import { Abyss, type AbyssReading } from './abyss.ts';
import { drawAbyss } from './drawAbyss.ts';
import { copy, Counted, element, luck, type Scene } from './scene.ts';

/** Under it, the original warns that Nucleation gives little. */
const WORTH = 1.1;

const made = (): number[] => [player.buildings[6][1].true];
function read(): AbyssReading {
  const [matter, planets] = player.buildings[6];
  const { energy, fluid } = player.darkness;
  return { matter: matter.current.toNumber(), energy, fluid, universes: player.verses[0].current, planets: planets.current.toNumber(), multiverses: player.verses[1].current };
}

/** What Nucleation would multiply Dark matter by, as the original writes it under "Total boost after Nucleation". */
function boostAfter(): number {
  const [now, post] = [calculateEffects.darkFluid(), calculateEffects.darkFluid(true)];
  return post / now * (calculateEffects.effectiveDarkEnergy(post) / calculateEffects.effectiveDarkEnergy(now)) ** (player.researchesExtra[6]![3]! / 40);
}

/** Abyss: bubbles of Universes and Dark planets in a web of Dark matter. In true vacuum too. */
export function openDark(screen: CanvasRenderingContext2D, space: CanvasRenderingContext2D, section: HTMLElement): Scene {
  const numbers = element('<p class="ofDark"><b></b><span>Dark matter, +<span></span> a second<i>, slowed</i></span><span class="more"><span></span> Dark energy</span><span class="more"><span></span> Dark fluid</span></p>');
  const big = numbers.querySelector('b')!;
  const slowed = numbers.querySelector('i')!;
  const more = numbers.querySelectorAll<HTMLElement>('.more');
  const [perSecond, energy, fluid] = numbers.querySelectorAll<HTMLElement>('span span');
  section.append(numbers);
  const gauge = element('<div class="gauge ofDark"><svg viewBox="0 0 24 24"><path d="M12 9.5a2.5 2.5 0 1 0 .1 0M12 5.5a6.5 6.5 0 1 0 .1 0M4 5a10.5 10.5 0 0 0-2 9M20 19a10.5 10.5 0 0 0 2-9"/></svg><p><b>Nucleation</b><span>Boost ×<span></span> after it</span></p></div>');
  const stronger = gauge.querySelector<HTMLElement>('span span')!;
  const reset = document.getElementById('reset0Main')!;
  reset.prepend(gauge);
  const copied = ([['footerStat1Span', big], ['verse0Prod', perSecond], ['footerStat2Span', energy], ['footerStat3Span', fluid]] as const).map(([id, to]) => [document.getElementById(id)!, to!] as const);
  const strongerNow = document.querySelector<HTMLElement>('#nucleationBoostTotal > span')!;

  const abyss = new Abyss(luck);
  const counted = new Counted();
  return {
    get calm() { return abyss.calm; },
    set calm(calm) { abyss.calm = calm; },
    get slow() { return abyss.slow; },
    set slow(slow) { abyss.slow = slow; },
    show(seconds, size) {
      counted.seen(made());
      const now = read();
      if (size.width) {
        abyss.step(seconds, now, size);
        drawAbyss(screen, space, abyss, size);
      }
      for (const [from, to] of copied) copy(from, to);
      copy(strongerNow, stronger);
      slowed.hidden = now.matter < calculateEffects.darkSoftcap();
      const nucleation = player.upgrades[6]![0] === 1;
      for (const line of more) line.hidden = !nucleation;
      reset.classList.toggle('full', nucleation && boostAfter() >= WORTH);
    },
    told() { /* The abyss tells it by itself, whoever nucleates. */ },
    boost: (affects) => abyss.boost(affects),
    made: () => (counted.last(made()) === 0 ? 'shade' : 'made'),
    charge: () => null,
    remove() { numbers.remove(); gauge.remove(); },
  };
}
