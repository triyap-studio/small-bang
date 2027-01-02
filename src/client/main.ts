import { mount } from 'svelte';
import { bridge, listen } from '../../Source_TS/Bridge.ts';
import { asideIn } from './lib/aside.ts';
import { Cloud } from './lib/cloud.svelte.ts';
import { Sound } from './lib/sound.svelte.ts';
import { browserBox, claimTab, SAVE } from './lib/storage.ts';
import Account from './ui/Account.svelte';
import Choose from './ui/Choose.svelte';
import Credits from './ui/Credits.svelte';
import Elsewhere from './ui/Elsewhere.svelte';
import Mute from './ui/Mute.svelte';
import Volume from './ui/Volume.svelte';

const LOOK_MS = 5000;
const SEND_MS = 60_000;
let playing = false;
const first = (): boolean => playing && bridge.slot() === 0;

const cloud = new Cloud({
  fetch: (input, init) => fetch(input, init),
  box: browserBox,
  aside: asideIn(browserBox, Date.now),
  now: Date.now,
  here() {
    // The game tells the player itself when it cannot save.
    try { if (first()) bridge.save(); } catch { /* What was stored before is still good. */ }
    return browserBox.get(SAVE);
  },
  load(text) {
    const before = browserBox.get(SAVE);
    if (text === null) browserBox.drop(SAVE);
    else browserBox.set(SAVE, text);
    if (browserBox.get(SAVE) !== text) return false;
    if (first() && before !== text) {
      bridge.stop();
      location.reload();
    }
    return true;
  },
  go: (url) => location.assign(url),
});

async function start(): Promise<void> {
  const loading = document.getElementById('loading')!;
  if (!(await claimTab())) {
    loading.style.display = 'none';
    mount(Elsewhere, { target: document.body });
    return;
  }
  await cloud.open();
  if (cloud.leaving) return;
  if (new URLSearchParams(location.search).has('sign_in')) {
    cloud.problem = 'Sign-in did not work. Try again.';
    history.replaceState(null, '', '/');
  }
  if (DEV_SPEED) await import('./dev/speed.ts');
  bridge.deleted = () => cloud.deleted();
  // When it cannot start, the original says why and offers the save as a file: nothing of ours may run then.
  await import('../../Source_TS/Main.ts');
  playing = true;
  (await import('./lib/phone.ts')).keepBarTidy();

  const settings = document.getElementById('settingsSubtabSettings')!;
  mount(Account, { target: settings, anchor: settings.firstElementChild!, props: { cloud, slot: bridge.slot } });
  const sound = new Sound({ box: browserBox, now: () => performance.now(), hidden: () => document.hidden, context: () => new AudioContext() });
  for (const press of ['pointerdown', 'keydown']) document.addEventListener(press, () => { sound.wake(); cloud.touched(); }, { capture: true, passive: true });
  const chamber = (await import('./chamber/chamber.ts')).openChamber();
  listen((moment) => {
    chamber?.told(moment);
    const heard = chamber?.named(moment) ?? moment;
    sound.play(heard);
    const charge = heard === moment ? null : chamber?.charge() ?? null;
    if (charge !== null) sound.hum(charge);
  });
  if (chamber) {
    bridge.refreshed = () => chamber.refreshed();
    chamber.refreshed();
  }
  mount(Volume, { target: settings, anchor: settings.children[1]!, props: { sound } });
  mount(Mute, { target: document.body, props: { sound } });
  mount(Credits, { target: settings });
  mount(Choose, { target: document.body, props: { cloud } });
  document.addEventListener('visibilitychange', () => void (document.hidden ? cloud.leave() : cloud.back()));
  setInterval(() => { if (!document.hidden) cloud.changed(); }, LOOK_MS);
  setInterval(() => { if (!document.hidden) void cloud.tick(); }, SEND_MS);
}
void start();
