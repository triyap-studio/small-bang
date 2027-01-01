<script lang="ts">
  import type { Cloud } from '../lib/cloud.svelte.ts';
  import Described from './Described.svelte';

  let { cloud, slot }: { cloud: Cloud; slot: () => number } = $props();
  let busy = $state(false);
  let unsent = $state(false);
  let playing = $state(0);
  // The game does not tell when its slot changes.
  $effect(() => {
    const look = setInterval(() => { playing = slot(); }, 1000);
    playing = slot();
    return () => clearInterval(look);
  });
  const others = $derived((void cloud.me, cloud.others()));

  async function signIn(): Promise<void> {
    busy = true;
    await cloud.signIn();
    busy = false;
  }
  async function signOut(): Promise<void> {
    busy = true;
    unsent = (await cloud.signOut()) === 'unsent';
    busy = false;
  }
  const file = (text: string): string => `data:text/plain,${encodeURIComponent(text)}`;
</script>

<article aria-label="Account">
  {#if cloud.me}
    <p>Playing as <b>{cloud.me.name}</b>. Your game follows you on every device.</p>
    <button type="button" disabled={busy} onclick={signOut}>Sign out</button>
    {#if unsent}<p role="alert">Your last minutes are not saved online yet. Check your connection and try again.</p>{/if}
    {#if playing !== 0}<p>You are playing save slot {playing}. Only slot 0 follows your account.</p>{/if}
    {#if cloud.tooLarge}<p role="alert">This game is too large to be kept online. It stays in this browser: export it now and then.</p>{/if}
  {:else if cloud.triyap}
    <p>Kept in this browser only. Sign in to keep it safe.</p>
    <button type="button" disabled={busy} onclick={signIn}>Sign in with Triyap</button>
  {:else}
    <p>Kept in this browser only. A browser may erase it, so export it now and then.</p>
  {/if}
  {#if cloud.problem}<p role="alert">{cloud.problem}</p>{/if}
  {#if others.length}
    <h3>Games set aside</h3>
    <p>In this browser, for 30 days.</p>
    <ul>
      {#each others as other (other.at)}
        <li>
          {#if other.save}
            <Described save={other.save} />
            <button type="button" onclick={() => cloud.resume(other.at)}>Play this one</button>
          {:else}
            <p>A game that cannot be read.</p>
            <a href={file(other.text)} download="Small Bang damaged save.txt">Keep it as a file</a>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</article>

<style>
  article { display: grid; flex: 1 1 100%; gap: 0.5em; justify-items: center; margin-bottom: 1em; text-align: center; color: var(--white-text); }
  p, h3 { margin: 0; }
  b { overflow-wrap: anywhere; color: var(--main-text); }
  h3, a { color: var(--main-text); }
  ul { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.8em; margin: 0; padding: 0; list-style: none; }
  li { display: grid; gap: 0.5em; justify-items: center; align-content: space-between; padding: 0.8em; border: 1px solid var(--window-border); }
  button { padding: 0 0.8em; }
</style>
