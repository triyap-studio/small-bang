<script lang="ts">
  import type { Sound } from '../lib/sound.svelte.ts';

  let { sound }: { sound: Sound } = $props();
</script>

<label>Sound volume <input type="range" min="0" max="1" step="0.05" bind:value={sound.volume} disabled={!sound.on} onchange={() => sound.play('upgrade')} /></label>

<style>
  label { display: flex; flex: 1 1 100%; justify-content: center; align-items: center; gap: 0.8em; min-height: 44px; margin-bottom: 0.6em; color: var(--white-text); }
  input { appearance: auto; width: min(14em, 45vw); accent-color: var(--main-text); }
  input:disabled { opacity: 0.45; }
</style>
