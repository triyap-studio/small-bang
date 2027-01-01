import { mount } from 'svelte';
import Credits from './ui/Credits.svelte';

async function start(): Promise<void> {
  if (DEV_SPEED) await import('./dev/speed.ts');
  await import('../../Source_TS/Main.ts');
  mount(Credits, { target: document.getElementById('settingsSubtabSettings')! });
}
void start();
