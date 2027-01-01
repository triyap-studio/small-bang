<script lang="ts">
  import type { Sound } from '../lib/sound.svelte.ts';

  let { sound }: { sound: Sound } = $props();
</script>

<button type="button" aria-label="Sound" aria-pressed={sound.on} title={sound.on ? 'Turn the sound off' : 'Turn the sound on'} onclick={() => { sound.on = !sound.on; }}>
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
    {#if sound.on}<path d="M15 9a4.5 4.5 0 0 1 0 6M17.6 6.4a8 8 0 0 1 0 11.2" />{:else}<path d="m15.5 9.5 5 5m0-5-5 5" />{/if}
  </svg>
</button>

<style>
  button { position: fixed; z-index: 5; top: max(6px, env(safe-area-inset-top)); right: max(6px, env(safe-area-inset-right)); display: grid; place-items: center; width: 44px; height: 44px; margin: 0; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--main-text); }
  button[aria-pressed='false'] { color: var(--gray-text); }
  svg { width: 24px; height: 24px; fill: none; stroke: currentcolor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
</style>
