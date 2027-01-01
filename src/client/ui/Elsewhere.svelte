<script lang="ts"></script>

<main>
  <h1>Already open in another tab</h1>
  <p>Your game lives in one tab at a time. Close the other one to play here.</p>
  <button type="button" onclick={() => location.reload()}>Play here</button>
</main>

<style>
  main { display: grid; gap: 1rem; place-content: center; justify-items: center; min-height: 100vh; padding: 1rem; box-sizing: border-box; text-align: center; color: var(--white-text); }
  h1, p { margin: 0; }
  button { min-height: 2.75rem; padding: 0 1rem; }
</style>
