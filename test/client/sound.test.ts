import { beforeEach, expect, test, vi } from 'vitest';
import { listen, tell } from '../../Source_TS/Bridge.ts';
import { Sound, type Heard } from '../../src/client/lib/sound.svelte.ts';

/** Counts what reaches the loudspeaker, and how long it lasts. */
class FakeAudio {
  state = 'running';
  currentTime = 0;
  sampleRate = 1000;
  destination = {};
  heard = 0;
  longest = 0;
  resume = async (): Promise<void> => { this.state = 'running'; };
  #param = { value: 0, setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {}, linearRampToValueAtTime: () => {} };
  #node = () => {
    const node = {
      gain: this.#param, frequency: this.#param, Q: this.#param, type: '', buffer: null,
      connect: (to: unknown) => { if (to === this.destination) this.heard++; return to; },
      start: () => {}, stop: (at: number) => { this.longest = Math.max(this.longest, at - this.currentTime); },
    };
    return node;
  };
  createGain = this.#node;
  createOscillator = this.#node;
  createBufferSource = this.#node;
  createBiquadFilter = this.#node;
  createBuffer = (_: number, length: number) => ({ getChannelData: () => new Float32Array(length) });
}

const ALL: Heard[] = ['made', 'upgrade', 'unlock', 'refused', 'discharge', 'vaporization', 'rank', 'collapse', 'galaxy', 'merge', 'nucleation', 'stage', 'universe', 'end', 'particle', 'atom', 'molecule'];
let audio: FakeAudio;
let time: number;
let hidden: boolean;
let opened: number;
const stored = new Map<string, string>();
const box = { get: (key: string) => stored.get(key) ?? null, set: (key: string, value: string) => void stored.set(key, value), drop: (key: string) => void stored.delete(key) };
const make = () => new Sound({ box, now: () => time, hidden: () => hidden, context: () => { opened++; return audio as unknown as AudioContext; } });
const settle = () => Promise.resolve();
beforeEach(() => { audio = new FakeAudio(); time = 0; hidden = false; opened = 0; stored.clear(); });

test('is silent until the player touches something', async () => {
  const sound = make();
  sound.play('made');
  await settle();
  expect([opened, audio.heard]).toEqual([0, 0]);
  sound.wake();
  sound.wake();
  sound.play('made');
  await settle();
  expect([opened, audio.heard]).toEqual([1, 1]);
});

test('merges what is repeated', async () => {
  const sound = make();
  sound.wake();
  for (time = 0; time < 100; time++) { sound.play('made'); await settle(); }
  expect(audio.heard).toBeGreaterThan(0);
  expect(audio.heard).toBeLessThanOrEqual(2);
});

test('never makes more than 8 sounds in a second, and keeps room for the great ones', async () => {
  const sound = make();
  sound.wake();
  const at: number[] = [];
  for (time = 0; time < 5000; time += 10) {
    const before = audio.heard;
    sound.play(ALL[(time / 10) % 5]!);
    await settle();
    if (audio.heard > before) at.push(time);
    expect(at.filter((t) => t > time - 1000).length).toBeLessThanOrEqual(8);
  }
  const before = audio.heard;
  sound.play('stage');
  await settle();
  expect(audio.heard).toBe(before + 1);
  for (let i = 0; i < 50; i++) { time += 5; sound.play(ALL[i % ALL.length]!); await settle(); }
  expect(audio.heard - before).toBeLessThanOrEqual(8);
});

test('buying everything at once is not a refusal when something was made', async () => {
  const sound = make();
  sound.wake();
  for (const moment of ['refused', 'made', 'refused'] as const) sound.play(moment);
  await settle();
  expect(audio.heard).toBe(1);
  time = 1000;
  sound.play('refused');
  await settle();
  expect(audio.heard).toBe(2);
});

test('is silent when turned off, at volume zero, or behind another page', async () => {
  const sound = make();
  sound.wake();
  sound.on = false;
  sound.play('stage');
  await settle();
  sound.on = true;
  sound.volume = 0;
  sound.play('stage');
  await settle();
  sound.volume = 1;
  hidden = true;
  sound.play('stage');
  await settle();
  expect(audio.heard).toBe(0);
});

test('remembers on and volume, whatever was stored', () => {
  expect([make().on, make().volume]).toEqual([true, 0.5]);
  const sound = make();
  sound.on = false;
  sound.volume = 0.2;
  expect([make().on, make().volume]).toEqual([false, 0.2]);
  for (const broken of ['{"on', 'null', '[]', '{"on":3,"volume":"x"}', '{"volume":7}']) {
    stored.set('smallbang.sound', broken);
    expect([make().on, make().volume], broken).toEqual([true, 0.5]);
  }
});

test.each(ALL)('%s is short', async (moment) => {
  const sound = make();
  sound.wake();
  sound.play(moment);
  await settle();
  expect(audio.heard).toBe(1);
  expect(audio.longest).toBeGreaterThan(0);
  expect(audio.longest).toBeLessThanOrEqual(['stage', 'universe', 'end'].includes(moment) ? 2 : 0.5);
});

test('the game tells what happens, and never suffers from who listens', () => {
  expect(() => tell('made')).not.toThrow();
  const heard = vi.fn();
  listen(heard);
  tell('rank');
  expect(heard).toHaveBeenCalledExactlyOnceWith('rank');
  listen(() => { throw new Error('no loudspeaker'); });
  expect(() => tell('made')).not.toThrow();
  listen(() => {});
});

test('a hum lasts less than two seconds, and is heard once a second at most', () => {
  const sound = make();
  sound.hum(1);
  expect(audio.heard).toBe(0);
  sound.wake();
  for (time = 0; time < 1000; time += 100) sound.hum(time / 1000);
  expect(audio.heard).toBe(1);
  expect(audio.longest).toBeGreaterThan(1);
  expect(audio.longest).toBeLessThan(2);
  time = 1100;
  sound.hum(0);
  expect(audio.heard).toBe(2);
});

test('no hum when turned off, at volume zero, or behind another page', () => {
  const sound = make();
  sound.wake();
  sound.on = false;
  sound.hum(1);
  sound.on = true;
  sound.volume = 0;
  sound.hum(1);
  sound.volume = 1;
  hidden = true;
  sound.hum(1);
  expect(audio.heard).toBe(0);
});
