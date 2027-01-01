<script lang="ts">
  import type { Cloud } from '../lib/cloud.svelte.ts';
  import Described from './Described.svelte';

  let { cloud }: { cloud: Cloud } = $props();
  const games = $derived(cloud.conflict ? [
    { which: 'here', where: 'On this device', save: cloud.conflict.here },
    { which: 'there', where: 'On your account', save: cloud.conflict.there },
  ] as const : []);
  const show = (dialog: HTMLDialogElement): void => dialog.showModal();
</script>

{#if cloud.conflict}
  <!-- The game's own keys must not play behind it, and only a choice closes it: some browsers let a second Escape through. -->
  <dialog
    aria-labelledby="chooseTitle" {@attach show} onkeydown={(event) => { event.stopPropagation(); if (event.key === 'Escape') event.preventDefault(); }}
    oncancel={(event) => event.preventDefault()} onclose={(event) => event.currentTarget.showModal()}
  >
    <h2 id="chooseTitle">Two games, one account</h2>
    <p>Which one do you want to play? The other one stays in this browser for 30 days.</p>
    <ul>
      {#each games as { which, where, save } (which)}
        <li>
          <h3>{where}</h3>
          <Described {save} />
          <button type="button" aria-label="Play the one {where.toLowerCase()}" onclick={() => cloud.choose(which)}>Play this one</button>
        </li>
      {/each}
    </ul>
    {#if cloud.problem}<p role="alert">{cloud.problem}</p>{/if}
  </dialog>
{/if}

<style>
  dialog { box-sizing: border-box; margin: auto; width: min(40rem, 94vw); max-height: 92vh; overflow: auto; padding: 1.4rem; border: 2px solid var(--window-border); background: var(--window-color); color: var(--white-text); }
  dialog::backdrop { background: #000000d0; }
  h2, h3 { margin: 0; color: var(--main-text); }
  ul { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); gap: 0.8rem; margin: 1rem 0 0; padding: 0; list-style: none; }
  li { display: grid; gap: 0.7rem; justify-items: start; align-content: start; padding: 1rem; border: 1px solid var(--window-border); }
  button { min-height: 2.75rem; padding: 0 1rem; }
</style>
