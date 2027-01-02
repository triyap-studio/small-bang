import type { Moment } from '../../../Source_TS/Bridge.ts';
import type { Box } from './storage.ts';

/** What the game tells, and what the chamber makes of it. */
export type Heard = Moment | 'preon' | 'quark' | 'particle' | 'atom' | 'molecule' | 'drop' | 'puddle' | 'basin' | 'grain' | 'rock' | 'globe' | 'ember' | 'star' | 'giant' | 'cloud' | 'swarm' | 'shade';

const KEY = 'smallbang.sound';
/** In a second, of any kind; the last ones are kept for the great moments. */
const MOST = 8;
const MOST_SMALL = 6;
const GREAT: ReadonlySet<Heard> = new Set(['discharge', 'vaporization', 'rank', 'collapse', 'galaxy', 'merge', 'nucleation', 'stage', 'universe', 'end']);
/** In ms, before the same one is heard again. */
const AGAIN: Partial<Record<Heard, number>> = { made: 70, preon: 70, quark: 90, particle: 70, atom: 110, drop: 70, puddle: 110, grain: 70, rock: 110, ember: 70, star: 110, cloud: 110, swarm: 110, shade: 110, refused: 350, upgrade: 90 };
const AGAIN_OTHERWISE = 150;
const HUM_AGAIN = 1000;

export interface SoundDeps {
  box: Box;
  now(): number;
  hidden(): boolean;
  context(): AudioContext;
}

interface Tone { pitch: number; to?: number; length: number; volume: number; type?: OscillatorType }
interface Noise { from: number; to: number; length: number; volume: number }
type Recipe = (Tone | Noise)[];

/** A quiet laboratory: ticks of a particle counter, glass, a low hum. */
const RECIPES: Record<Heard, Recipe> = {
  made: [{ from: 5200, to: 2600, length: 0.035, volume: 0.5 }, { pitch: 1480, to: 1320, length: 0.06, volume: 0.1 }],
  preon: [{ from: 7600, to: 5200, length: 0.03, volume: 0.35 }, { pitch: 2960, to: 2794, length: 0.06, volume: 0.04 }],
  quark: [{ pitch: 1175, to: 1245, length: 0.09, volume: 0.07 }, { pitch: 1568, to: 1480, length: 0.09, volume: 0.05 }, { from: 5200, to: 3600, length: 0.02, volume: 0.25 }],
  particle: [{ from: 5600, to: 2800, length: 0.025, volume: 0.5 }, { pitch: 1568, to: 1397, length: 0.05, volume: 0.09 }],
  atom: [{ pitch: 1760, length: 0.35, volume: 0.1 }, { pitch: 2640, length: 0.28, volume: 0.05 }, { from: 5200, to: 2600, length: 0.03, volume: 0.25 }],
  molecule: [{ pitch: 294, length: 0.5, volume: 0.13 }, { pitch: 440, length: 0.45, volume: 0.09 }, { pitch: 587, length: 0.4, volume: 0.06 }],
  drop: [{ pitch: 620, to: 1500, length: 0.07, volume: 0.14 }, { from: 3200, to: 1800, length: 0.02, volume: 0.15 }],
  puddle: [{ pitch: 420, to: 980, length: 0.12, volume: 0.13 }, { from: 2200, to: 700, length: 0.12, volume: 0.25 }],
  basin: [{ pitch: 150, to: 260, length: 0.35, volume: 0.2 }, { from: 1100, to: 300, length: 0.4, volume: 0.35 }],
  grain: [{ from: 6400, to: 3600, length: 0.05, volume: 0.35 }, { from: 3000, to: 4800, length: 0.03, volume: 0.2 }],
  rock: [{ pitch: 210, to: 130, length: 0.11, volume: 0.22, type: 'triangle' }, { from: 1900, to: 500, length: 0.07, volume: 0.45 }],
  globe: [{ pitch: 98, to: 82, length: 0.5, volume: 0.28 }, { pitch: 196, length: 0.35, volume: 0.07 }, { from: 700, to: 200, length: 0.3, volume: 0.3 }],
  ember: [{ from: 1500, to: 3400, length: 0.07, volume: 0.3 }, { pitch: 370, to: 466, length: 0.1, volume: 0.1 }],
  star: [{ pitch: 523, to: 540, length: 0.45, volume: 0.1 }, { pitch: 1047, length: 0.35, volume: 0.06 }, { from: 900, to: 4200, length: 0.14, volume: 0.2 }],
  giant: [{ pitch: 73, to: 110, length: 0.6, volume: 0.26 }, { pitch: 294, to: 330, length: 0.5, volume: 0.07 }, { from: 300, to: 1800, length: 0.35, volume: 0.3 }],
  cloud: [{ from: 260, to: 1300, length: 0.45, volume: 0.35 }, { pitch: 196, to: 220, length: 0.5, volume: 0.08 }],
  swarm: [{ pitch: 1319, length: 0.3, volume: 0.05 }, { pitch: 1760, length: 0.25, volume: 0.04 }, { pitch: 330, to: 349, length: 0.45, volume: 0.1 }],
  shade: [{ pitch: 82, to: 65, length: 0.55, volume: 0.26 }, { pitch: 247, to: 233, length: 0.45, volume: 0.07 }, { from: 240, to: 900, length: 0.3, volume: 0.2 }],
  upgrade: [{ pitch: 880, length: 0.3, volume: 0.16 }, { pitch: 2217, length: 0.22, volume: 0.05 }],
  unlock: [{ pitch: 659, length: 0.38, volume: 0.14 }, { pitch: 988, length: 0.4, volume: 0.1 }, { pitch: 2637, length: 0.3, volume: 0.03 }],
  refused: [{ pitch: 130, to: 98, length: 0.12, volume: 0.2, type: 'triangle' }],
  discharge: [{ from: 7000, to: 300, length: 0.25, volume: 0.9 }, { pitch: 95, to: 45, length: 0.4, volume: 0.35 }],
  vaporization: [{ from: 900, to: 6000, length: 0.4, volume: 0.45 }, { pitch: 392, to: 784, length: 0.35, volume: 0.06 }],
  rank: [{ pitch: 110, to: 82, length: 0.4, volume: 0.35, type: 'triangle' }, { pitch: 587, length: 0.35, volume: 0.07 }],
  collapse: [{ pitch: 420, to: 40, length: 0.4, volume: 0.3 }, { from: 2400, to: 120, length: 0.35, volume: 0.6 }],
  galaxy: [{ pitch: 523, to: 531, length: 0.4, volume: 0.1 }, { pitch: 784, to: 776, length: 0.4, volume: 0.08 }],
  merge: [{ pitch: 196, to: 220, length: 0.4, volume: 0.16 }, { pitch: 247, to: 220, length: 0.4, volume: 0.16 }],
  nucleation: [{ pitch: 62, to: 124, length: 0.4, volume: 0.35 }, { pitch: 1976, length: 0.25, volume: 0.04 }],
  stage: [{ from: 200, to: 5000, length: 1.2, volume: 0.35 }, { pitch: 220, length: 1.8, volume: 0.12 }, { pitch: 330, length: 1.8, volume: 0.1 }, { pitch: 495, length: 1.6, volume: 0.06 }],
  universe: [{ pitch: 55, to: 110, length: 2, volume: 0.35 }, { from: 120, to: 7000, length: 1.6, volume: 0.45 }, { pitch: 660, length: 1.9, volume: 0.06 }],
  end: [{ pitch: 220, to: 36, length: 2, volume: 0.3 }, { from: 5000, to: 80, length: 1.8, volume: 0.5 }],
};

function read(text: string | null): { on: boolean; volume: number } {
  try {
    const { on, volume } = JSON.parse(text ?? '{}') as { on?: unknown; volume?: unknown };
    return { on: typeof on === 'boolean' ? on : true, volume: typeof volume === 'number' && volume >= 0 && volume <= 1 ? volume : 0.5 };
  } catch {
    return { on: true, volume: 0.5 };
  }
}

/** Sounds made on the spot. They follow the game, and the game never waits for them. */
export class Sound {
  #on = $state(true);
  #volume = $state(0.5);
  #deps: SoundDeps;
  #audio: AudioContext | null = null;
  #waiting = new Set<Heard>();
  /** When each of the latest sounds started. */
  #last: number[] = [];
  #lastOf = new Map<Heard, number>();
  #hummed = -Infinity;

  constructor(deps: SoundDeps) {
    this.#deps = deps;
    ({ on: this.#on, volume: this.#volume } = read(deps.box.get(KEY)));
  }

  get on(): boolean { return this.#on; }
  set on(on: boolean) { this.#on = on; this.#keep(); }
  get volume(): number { return this.#volume; }
  set volume(volume: number) { this.#volume = volume; this.#keep(); }

  /** At each press: browsers allow sound only from there, and may put it to sleep later. */
  wake(): void {
    try {
      this.#audio ??= this.#deps.context();
      if (this.#audio.state !== 'running') void this.#audio.resume().catch(() => {});
    } catch {
      // No sound on this device.
    }
  }

  /** All that one press did is heard together. */
  play(moment: Heard): void {
    if (this.#waiting.size === 0) queueMicrotask(() => this.#flush());
    this.#waiting.add(moment);
  }

  /** The chamber under tension, for a moment: higher as the charge, from 0 to 1, grows. */
  hum(charge: number): void {
    const now = this.#deps.now();
    if (!this.#audible() || now - this.#hummed < HUM_AGAIN) return;
    this.#hummed = now;
    const pitch = 55 * 2 ** charge;
    const audio = this.#audio!;
    const out = this.#out(audio);
    tone(audio, out, { pitch, to: pitch * 1.03, length: 1.6, volume: 0.04 + 0.04 * charge, type: 'triangle' });
  }

  #audible(): boolean {
    return this.#audio?.state === 'running' && !this.#deps.hidden() && this.#on && this.#volume > 0;
  }

  #out(audio: AudioContext): GainNode {
    const out = audio.createGain();
    out.gain.value = this.#volume;
    out.connect(audio.destination);
    return out;
  }

  #flush(): void {
    const moments = [...this.#waiting];
    this.#waiting.clear();
    for (const moment of moments) {
      // "Buy all" tries what it cannot afford too.
      if (moment !== 'refused' || moments.length === 1) this.#start(moment);
    }
  }

  #start(moment: Heard): void {
    const audio = this.#audio;
    if (!audio || !this.#audible()) return;
    const now = this.#deps.now();
    this.#last = this.#last.filter((at) => now - at < 1000);
    if (this.#last.length >= (GREAT.has(moment) ? MOST : MOST_SMALL)) return;
    if (now - (this.#lastOf.get(moment) ?? -Infinity) < (AGAIN[moment] ?? AGAIN_OTHERWISE)) return;
    this.#last.push(now);
    this.#lastOf.set(moment, now);
    const out = this.#out(audio);
    for (const part of RECIPES[moment]) 'pitch' in part ? tone(audio, out, part) : noise(audio, out, part);
  }

  #keep(): void {
    this.#deps.box.set(KEY, JSON.stringify({ on: this.#on, volume: this.#volume }));
  }
}

/** Starts without a click, and fades to nothing. */
function fading(audio: AudioContext, out: AudioNode, volume: number, length: number): GainNode {
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, audio.currentTime);
  gain.gain.linearRampToValueAtTime(volume, audio.currentTime + Math.min(0.01, length / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + length);
  gain.connect(out);
  return gain;
}

function tone(audio: AudioContext, out: AudioNode, { pitch, to = pitch, length, volume, type = 'sine' }: Tone): void {
  const source = audio.createOscillator();
  source.type = type;
  source.frequency.setValueAtTime(pitch, audio.currentTime);
  source.frequency.exponentialRampToValueAtTime(to, audio.currentTime + length);
  source.connect(fading(audio, out, volume, length));
  source.start();
  source.stop(audio.currentTime + length);
}

let grains: AudioBuffer | null = null;
/** Two seconds of it, made once. Not from `Math.random`: the game draws from it, and the comparison with the original counts each draw. */
function hiss(audio: AudioContext): AudioBuffer {
  if (grains?.sampleRate === audio.sampleRate) return grains;
  grains = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const data = grains.getChannelData(0);
  const bytes = new Uint8Array(65_536);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < data.length; i++) data[i] = bytes[i % bytes.length]! / 127.5 - 1;
  return grains;
}

function noise(audio: AudioContext, out: AudioNode, { from, to, length, volume }: Noise): void {
  const source = audio.createBufferSource();
  source.buffer = hiss(audio);
  const band = audio.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.setValueAtTime(from, audio.currentTime);
  band.frequency.exponentialRampToValueAtTime(to, audio.currentTime + length);
  source.connect(band);
  band.connect(fading(audio, out, volume, length));
  source.start();
  source.stop(audio.currentTime + length);
}
