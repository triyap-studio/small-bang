import type { Moment } from '../../../Source_TS/Bridge.ts';
import type { Heard } from '../lib/sound.svelte.ts';
import type { Affects } from './upgrades.ts';
import type { Size } from './world.ts';

/** What one stage shows over the game's own panel. It reads the game and never changes it. */
export interface Scene {
  /** Reduced motion. */
  calm: boolean;
  /** This device cannot follow. */
  slow: boolean;
  /** One more picture, `seconds` after the last one: endless when nobody was looking. */
  show(seconds: number, size: Size): void;
  /** Something happened in the game, while this scene is on screen. */
  told(moment: Moment): void;
  /** The player bought an upgrade. */
  boost(affects: Affects): void;
  /** What was just made sounds like. */
  made(): Heard;
  /** From 0 to 1, or null when nothing charges. */
  charge(): number | null;
  /** Takes what it added to the page away. */
  remove(): void;
}

/** From 0 to 1, never the game's own `Math.random`. */
export function luck(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
}

/** Copies what the original wrote: no number is worked out here. */
export function copy(from: HTMLElement, to: HTMLElement): void {
  say(from.textContent!, to);
}
/** Only what changed: the page is not laid out again for the same words. */
export function say(text: string, to: HTMLElement): void {
  if (to.textContent !== text) to.textContent = text;
}

/** An element of the page, from its HTML. What scenes add is said elsewhere, for those who cannot see it. */
export function element(html: string): HTMLElement {
  const box = document.createElement('template');
  box.innerHTML = html;
  const made = box.content.firstElementChild as HTMLElement;
  made.ariaHidden = 'true';
  return made;
}

/** Tells which structure was made since the last look, the largest one first. */
export class Counted {
  #made: number[] = [];
  seen(made: number[]): void { this.#made = made; }
  /** Its index, or -1. */
  last(made: number[]): number {
    const before = this.#made;
    this.#made = made;
    return made.findLastIndex((count, i) => count > (before[i] ?? count));
  }
}
