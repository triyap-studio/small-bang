import type { Moment } from '../../../Source_TS/Bridge.ts';
import type { Box } from './storage.ts';

const KEY = 'smallbang.sound';
/** In a second, of any kind; the last ones are kept for the great moments. */
const MOST = 8;
const MOST_SMALL = 6;
const GREAT: ReadonlySet<Moment> = new Set(['discharge', 'vaporization', 'rank', 'collapse', 'galaxy', 'merge', 'nucleation', 'stage', 'universe', 'end']);
/** In ms, before the same one is heard again. */
const AGAIN: Partial<Record<Moment, number>> = { made: 70, refused: 350, upgrade: 90 };
const AGAIN_OTHERWISE = 150;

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
const RECIPES: Record<Moment, Recipe> = {
  made: [{ from: 5200, to: 2600, length: 0.035, volume: 0.5 }, { pitch: 1480, to: 1320, length: 0.06, volume: 0.1 }],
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
  #waiting = new Set<Moment>();
  /** When each of the latest sounds started. */
  #last: number[] = [];
  #lastOf = new Map<Moment, number>();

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
  play(moment: Moment): void {
    if (this.#waiting.size === 0) queueMicrotask(() => this.#flush());
    this.#waiting.add(moment);
  }

  #flush(): void {
    const moments = [...this.#waiting];
    this.#waiting.clear();
    for (const moment of moments) {
      // "Buy all" tries what it cannot afford too.
      if (moment !== 'refused' || moments.length === 1) this.#start(moment);
    }
  }

  #start(moment: Moment): void {
    const audio = this.#audio;
    if (!audio || audio.state !== 'running' || this.#deps.hidden() || !this.#on || this.#volume <= 0) return;
    const now = this.#deps.now();
    this.#last = this.#last.filter((at) => now - at < 1000);
    if (this.#last.length >= (GREAT.has(moment) ? MOST : MOST_SMALL)) return;
    if (now - (this.#lastOf.get(moment) ?? -Infinity) < (AGAIN[moment] ?? AGAIN_OTHERWISE)) return;
    this.#last.push(now);
    this.#lastOf.set(moment, now);
    const out = audio.createGain();
    out.gain.value = this.#volume;
    out.connect(audio.destination);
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
