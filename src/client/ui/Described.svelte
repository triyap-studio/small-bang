<script lang="ts">
  import { summary, type Save } from '../../shared/save.ts';

  let { save }: { save: Save } = $props();
  const s = $derived(summary(save));
  const time = $derived.by(() => {
    const minutes = Math.floor(s.played / 60);
    return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  });
  const last = $derived(new Date(save.updated).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' }));
</script>

<p><b>{s.stage}</b><br />Progress {s.progress}, {time} played<br />Last played {last}</p>

<style>
  p { margin: 0; line-height: 1.45; }
  b { font-size: 1.2em; }
</style>
