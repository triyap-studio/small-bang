<script lang="ts">
  import { global, player } from '../../../Source_TS/Player.ts';
  import type { Shop } from '../chamber/shop.svelte.ts';
  import { type Affects, type Line } from '../chamber/upgrades.ts';

  let { shop, failed, changed }: { shop: Shop; failed: (error: unknown) => void; changed: () => void } = $props();

  const IMPROVES: Record<Affects, string[]> = {
    preon: ['building1'], particle: ['building1'], atom: ['building2'], molecule: ['building3'], discharge: ['reset0Main'],
    drop: ['building1'], puddle: ['building2'], pond: ['building3'], lake: ['building4'], sea: ['building5'], ocean: ['building6'], clouds: ['reset0Main'],
    dust: ['building1'], planetesimal: ['building2'], protoplanet: ['building3'], satellite: ['building4'], subsatellite: ['building5'], rank: ['reset0Main'],
    brown: ['building1'], sequence: ['building2'], supergiant: ['building3'], hypergiant: ['building4'], stars: ['building1', 'building2', 'building3', 'building4', 'building5'],
    mass: ['reset0Main'], giant: ['special1'], neutron: ['special2'], hole: ['special3'], quasi: ['building5'],
    nebula: ['building1'], cluster: ['building2'], galaxy: ['building3'], merge: ['reset0Main'],
    universe: ['verse0'], planet: ['building1'], nucleation: ['reset0Main'], beyond: [],
    all: ['building1', 'building2', 'building3', 'building4', 'building5', 'building6'],
  };
  /** In true vacuum Microworld has two structures before these. */
  const LATER: Partial<Record<Affects, string[]>> = { particle: ['building3'], atom: ['building4'], molecule: ['building5'] };
  const SWITCH = { structures: 'Structures', upgrades: 'Upgrades' } as const;
  /** In ms, as the original does it. */
  const HELD = 200;
  const AGAIN = 50;
  /** In ms: the game refreshes its page at least this often. */
  const REFRESHED = 1500;

  let opened = $state<Record<string, boolean>>({});
  /** Two stages have a line of the same name. */
  const key = (line: Line): string => `${shop.seen.stage} ${line.id}`;
  let list = $state<HTMLElement>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  let marked: Element | null = null;
  const mark = (line: Line | null, from: Element | null = null): void => {
    marked = from;
    for (const one of document.querySelectorAll('.hit')) one.classList.remove('hit');
    if (line) for (const id of (shop.seen.later && LATER[line.affects]) || IMPROVES[line.affects]) document.getElementById(id)!.classList.add('hit');
  };
  const release = (): void => { clearTimeout(timer); timer = undefined; };
  /** Until released, even when it cannot be bought yet. */
  const hold = (event: PointerEvent, action: () => void): void => {
    if (event.button !== 0) return;
    const again = (wait: number): void => { timer = setTimeout(() => { action(); again(AGAIN); }, wait); };
    release();
    again(HELD);
  };
  /** Under the chamber, what an upgrade unlocks can appear above the list: the page then follows the button that was pressed. */
  let following = 0;
  const follow = (button: Element): void => {
    cancelAnimationFrame(following);
    if (!document.documentElement.classList.contains('upgrades')) return;
    const { top } = button.getBoundingClientRect();
    const end = performance.now() + REFRESHED;
    const look = (): void => {
      if (!button.isConnected || performance.now() > end) return;
      scrollBy(0, button.getBoundingClientRect().top - top);
      following = requestAnimationFrame(look);
    };
    look();
  };
  const buyAll = (): void => { original('createAllUpgrades')?.press(); };
  $effect(() => () => { cancelAnimationFrame(following); release(); mark(null); });
  $effect(() => { if (!shop.shown) { release(); shop.settle(); } });
  // A line that leaves the page never says that the pointer left it.
  $effect(() => { void shop.groups; if (!shop.shown || (marked && !marked.isConnected)) mark(null); });

  /** The original's own button, if it is there to be pressed. */
  const original = (id: string): { text: string; press: () => void } | null => {
    void shop.seen;
    const button = document.getElementById(id)!;
    return button.style.display === 'none' ? null : { text: button.textContent!, press: () => { button.click(); shop.update(); } };
  };
  /** Whole above 1. In Accretion it starts far under that. */
  const toGo = ({ missing }: Line): string => shop.price(missing > 1 ? Math.ceil(missing) : missing);
  const label = (line: Line): string => {
    const price = `${shop.price(line.cost)} ${line.currency ?? shop.seen.currency}`;
    if (line.state === 'owned') return `${line.name}, ${line.waits ? 'works after the next Collapse' : 'owned'}`;
    if (line.state === 'locked') return `${line.name}, ${price}. ${line.detail ?? 'Not yet'}`;
    return `Buy ${line.name} for ${price}${line.state === 'short' ? `, ${toGo(line)} missing` : ''}`;
  };
</script>

<svelte:window onwheel={() => cancelAnimationFrame(following)} ontouchmove={() => cancelAnimationFrame(following)} onpointerup={release} onpointercancel={release} onblur={release} onpointerdown={(event) => { if (!list?.contains(event.target as Node)) shop.settle(); }} />

{#snippet drawing(affects: Affects)}
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {#if affects === 'particle'}
      <path class="bone" d="M21 13a9 9 0 1 0-9 8 6.5 6.5 0 0 0 5-8 5 5 0 0 0-9 1 3 3 0 0 0 4 2" />
    {:else if affects === 'atom'}
      <ellipse class="cold" cx="12" cy="12" rx="10" ry="4" transform="rotate(35 12 12)" />
      <ellipse class="cold" cx="12" cy="12" rx="10" ry="4" transform="rotate(-35 12 12)" />
      <circle class="full" cx="12" cy="12" r="3" />
    {:else if affects === 'molecule'}
      <path class="hot" d="M5 17 12 8l7 8" />
      <circle class="full" cx="5" cy="17" r="3" /><circle class="full" cx="12" cy="7" r="3.5" /><circle class="full" cx="19" cy="16" r="3" />
    {:else if affects === 'discharge'}
      <path class="hot" d="M13 2 5 14h6l-1 8 9-13h-6z" />
    {:else if affects === 'drop'}
      <path class="cold water" d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" />
    {:else if affects === 'puddle'}
      <ellipse class="cold water" cx="12" cy="14" rx="9" ry="4" /><path class="cold" d="M12 4v4M7 6v2M17 6v2" />
    {:else if affects === 'pond'}
      <path class="bone" d="M2 9h3c1 7 13 7 14 0h3" /><path class="cold water" d="M5.5 11h13c-2 4-11 4-13 0z" />
    {:else if affects === 'lake'}
      <path class="bone" d="M1 7h3c1 13 15 13 16 0h3" /><path class="cold water" d="M4.5 10h15c-2 9-13 9-15 0z" />
    {:else if affects === 'sea' || affects === 'ocean'}
      <path class="cold" d="M2 8c3-3 5 3 8 0s5 3 12 0M2 13c3-3 5 3 8 0s5 3 12 0M2 18c3-3 5 3 8 0s5 3 12 0" />
    {:else if affects === 'clouds'}
      <path class="bone" d="M7 18a4 4 0 0 1 0-8 5 5 0 0 1 10-1 4.5 4.5 0 0 1 0 9z" />
    {:else if affects === 'dust'}
      <ellipse class="bone" cx="12" cy="12" rx="10" ry="4" stroke-dasharray="0.1 3.4" stroke-width="2.2" transform="rotate(-20 12 12)" /><circle class="full" cx="12" cy="12" r="2.5" />
    {:else if affects === 'planetesimal'}
      <path class="bone" d="m5 9 5-5 7 2 3 6-3 6-7 2-6-4zM10 9h.1M15 13h.1M9 14h.1" />
    {:else if affects === 'protoplanet'}
      <circle class="bone" cx="12" cy="12" r="7" /><path class="bone" d="M6 9c4 2 7-1 12 1M6 15c4-2 7 1 11 0" />
    {:else if affects === 'satellite' || affects === 'subsatellite'}
      <circle class="bone" cx="12" cy="12" r="4.5" /><ellipse class="cold" cx="12" cy="12" rx="10.5" ry="4" transform="rotate(-25 12 12)" /><circle class="full" cx="21" cy="8" r="2" />
    {:else if affects === 'rank'}
      <path class="hot" d="m5 11 7-6 7 6M5 18l7-6 7 6" />
    {:else if affects === 'brown'}
      <circle class="hot" cx="12" cy="12" r="4" /><path class="bone" d="M12 3v2M12 19v2M3 12h2M19 12h2" />
    {:else if affects === 'sequence'}
      <circle class="full" cx="12" cy="12" r="4.5" /><path class="hot" d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" />
    {:else if affects === 'supergiant'}
      <circle class="hot" cx="12" cy="12" r="9" /><circle class="full" cx="12" cy="12" r="5" />
    {:else if affects === 'hypergiant'}
      <circle class="cold water" cx="12" cy="12" r="6" /><path class="cold" d="M12 1v3M12 20v3M1 12h3M20 12h3" />
    {:else if affects === 'stars'}
      <path class="bone" d="M8 3c.6 4 2 5.4 6 6-4 .6-5.4 2-6 6-.6-4-2-5.4-6-6 4-.6 5.4-2 6-6z" /><path class="hot" d="M17.5 13c.4 2.7 1.3 3.6 4 4-2.7.4-3.6 1.3-4 4-.4-2.7-1.3-3.6-4-4 2.7-.4 3.6-1.3 4-4z" />
    {:else if affects === 'mass'}
      <circle class="full" cx="12" cy="12" r="3" /><path class="hot" d="M12 1v5M10 4l2 2 2-2M12 23v-5M10 20l2-2 2 2M1 12h5M4 10l2 2-2 2M23 12h-5M20 10l-2 2 2 2" />
    {:else if affects === 'giant'}
      <circle class="hot" cx="12" cy="12" r="9" /><path class="bone" d="M8 9h.1M14 8h.1M11 13h.1M16 13h.1M9 17h.1" />
    {:else if affects === 'neutron'}
      <circle class="cold water" cx="12" cy="12" r="3" /><path class="cold" d="m14 10 6-7M14.5 11l7-5M10 14l-6 7M9.5 13l-7 5" />
    {:else if affects === 'hole'}
      <circle class="bone" cx="12" cy="12" r="4.5" /><path class="hot" d="M7.5 11C3 12 1 14 2 15.5c2 2 18-1 20-5C23 8.5 20 8.5 16.5 10" />
    {:else if affects === 'quasi'}
      <circle class="hot" cx="12" cy="12" r="9.5" /><circle class="bone" cx="12" cy="12" r="4.5" /><circle class="full" cx="12" cy="12" r="1.8" />
    {:else if affects === 'nebula'}
      <path class="hot" d="M7 17a4 4 0 0 1-1-7.8A5.5 5.5 0 0 1 16.5 8 4.5 4.5 0 0 1 17 17z" /><path class="bone" d="M9 12h.1M13 10h.1M15 14h.1M11 15h.1M4 4h.1M20 20h.1" />
    {:else if affects === 'cluster'}
      <circle class="bone" cx="12" cy="12" r="8.5" stroke-dasharray="0.1 3.8" stroke-width="2" /><circle class="bone" cx="12" cy="12" r="5" stroke-dasharray="0.1 3" stroke-width="2.2" /><circle class="full" cx="12" cy="12" r="2.2" />
    {:else if affects === 'galaxy'}
      <path class="cold" d="M12 12c3-4 8-2 8 2 0 5-7 8-12 6M12 12c-3 4-8 2-8-2 0-5 7-8 12-6" /><circle class="full" cx="12" cy="12" r="2.4" />
    {:else if affects === 'merge'}
      <path class="cold" d="M9 11a3 3 0 1 0-3 3c4 0 6-3 5-7M15 13a3 3 0 1 0 3-3c-4 0-6 3-5 7" />
    {:else if affects === 'universe'}
      <circle class="cold water" cx="12" cy="12" r="9" /><path class="bone" d="M12 12c2-2.6 5-1 4.6 1.4M12 12c-2 2.6-5 1-4.6-1.4M7 7h.1M16 17h.1M15 6.5h.1" />
    {:else if affects === 'planet'}
      <circle class="bone" cx="12" cy="12" r="7" stroke-opacity="0.45" /><path class="cold" d="M5.5 14.5A7 7 0 0 1 14 5.3" stroke-width="2.4" />
    {:else if affects === 'nucleation'}
      <circle class="full" cx="12" cy="12" r="2.4" /><circle class="cold" cx="12" cy="12" r="6" /><circle class="cold" cx="12" cy="12" r="10" stroke-dasharray="3 3.3" />
    {:else if affects === 'beyond'}
      <path class="cold" d="M4 20 20 4M10 4h10v10" />
    {:else}
      <path class="cold" d="M4 7h16M4 12h11M4 17h6" />
    {/if}
  </svg>
{/snippet}

{#snippet row(line: Line)}
  <!-- svelte-ignore a11y_no_static_element_interactions (only outlines what the line improves) -->
  <div class={['line', line.state, { element: line.kind === 'elements' }]} onpointerenter={(event) => mark(line, event.currentTarget)} onpointerleave={() => mark(null)} onfocusin={(event) => mark(line, event.currentTarget)} onfocusout={() => mark(null)}>
    {@render drawing(line.affects)}
    <button type="button" class="what" aria-expanded={!!opened[key(line)]} onclick={() => { opened[key(line)] = !opened[key(line)]; }}>
      <b>{line.effect}</b>
      <span>{line.name}</span>
      {#if line.detail}<span class="detail">{line.detail}</span>{/if}
      <!-- In Interstellar an Element adds a level to one that has only one: the line must not grow then. -->
      {#if line.max > 1 || (line.kind === 'researches' && shop.seen.stage === 4)}
        <span class="levels" role="img" aria-label="Level {line.level} of {line.max}">{#each { length: line.max } as _, i}<i class={{ on: i < line.level }}></i>{/each}</span>
      {/if}
    </button>
    <button
      type="button" class="buy" aria-label={label(line)} aria-disabled={line.state !== 'ready'}
      onclick={(event) => { follow(event.currentTarget); shop.buy(line); }} onpointerdown={(event) => hold(event, () => shop.buy(line))} oncontextmenu={(event) => event.preventDefault()}
      onpointerenter={(event) => { if (event.pointerType === 'mouse' && player.toggles.hover[0]) shop.buy(line); }} onpointerleave={release}
      onfocus={() => { if (global.hotkeys.tab && player.toggles.hover[0]) shop.buy(line); }}
    >
      {#if line.state === 'owned'}
        ✓ {line.max > 1 ? 'Max' : 'Owned'}
        {#if line.waits}<small>after Collapse</small>{/if}
      {:else}
        {shop.price(line.cost)}
        <small>{line.state === 'ready' ? (line.many ? 'Buy max' : 'Buy') : line.state === 'locked' ? 'Locked' : `${toGo(line)} to go`}</small>
        {#if line.state === 'short'}<i style:width="{line.filled * 100}%"></i>{/if}
      {/if}
    </button>
    {#if opened[key(line)]}<p>{shop.words(line)}</p>{/if}
  </div>
{/snippet}

<svelte:boundary onerror={failed}>
  {#if shop.shown}
    <div id="chamberSwitch" role="group" aria-label="Show">
      {#each Object.entries(SWITCH) as [view, name] (view)}
        <button type="button" aria-pressed={shop.view === view} onclick={() => { shop.settle(); shop.view = view as keyof typeof SWITCH; changed(); }}>
          {name}{#if view === 'upgrades' && shop.ready}<em>{shop.ready}</em>{/if}
        </button>
      {/each}
    </div>
    <section id="chamberUpgrades" aria-label="Upgrades">
      <div class="inside">
        <header>
          <p class="energy"><b>{shop.seen.has}</b> {shop.seen.currency}</p>
          <button type="button" aria-disabled={!shop.ready} onclick={buyAll} onpointerdown={(event) => hold(event, buyAll)} onpointerleave={release}>Buy all ready</button>
          {#if shop.seen.also}<p class="energy also"><b>{shop.seen.also.has}</b> {shop.seen.also.currency}</p>{/if}
          <p>{shop.hint}</p>
          {#each ['toggleHover0', 'toggleMax0'] as id (id)}
            {#if original(id)}<button type="button" class="option" onclick={() => original(id)?.press()}>{original(id)?.text}</button>{/if}
          {/each}
        </header>
        <div class="list" bind:this={list} role="presentation" onpointerenter={() => { shop.busy = true; }} onpointerleave={(event) => { if (event.pointerType === 'mouse') shop.settle(); }}
          onfocusin={() => { shop.busy = true; }} onfocusout={(event) => { if (!list?.contains(event.relatedTarget as Node | null) && !list?.matches(':hover')) shop.settle(); }}>
          {#each shop.groups as { key: group, title, lines } (group)}
            {#if group === 'owned'}
              <details>
                <summary>{title} <em>{lines.length}</em></summary>
                {#each lines as line (line.id)}{@render row(line)}{/each}
              </details>
            {:else}
              <h3>{title}</h3>
              {#each lines as line (line.id)}{@render row(line)}{/each}
            {/if}
          {/each}
        </div>
      </div>
    </section>
  {/if}
</svelte:boundary>

<style>
  button { height: auto; min-height: 44px; }
  #chamberSwitch { width: 100%; background: #0c131e; }
  #chamberSwitch button { flex: 1; min-height: 46px; border: 0; border-bottom: 3px solid transparent; border-radius: 0; background: none; color: #98a2b0; font-weight: 600; }
  #chamberSwitch button[aria-pressed="true"] { color: #e9e4d4; border-color: #ffb347; }
  #chamberSwitch em { margin-left: 0.4em; padding: 1px 7px; border-radius: 9px; background: #ffb347; color: #070b12; font-style: normal; font-size: 0.85rem; }

  section { position: relative; width: 100%; background: #0c131e; text-align: left; }
  .inside { display: flex; flex-direction: column; }
  header { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 4px 8px; padding: 12px 14px 10px; border-bottom: 1px solid #263244; }
  header p { grid-column: 1 / -1; color: #98a2b0; font-size: 0.86rem; line-height: 1.35; }
  header .energy { grid-column: 1; color: #ffb347; font-weight: 600; font-size: 0.9rem; }
  .energy b { font-size: 1.6rem; line-height: 1.1; }
  header .also { grid-column: 1 / -1; color: #7fd6e8; } .also b { font-size: 1.15rem; }
  header button { padding: 0 10px; border-width: 1px; font-size: 0.86rem; font-weight: 600; }
  header button[aria-disabled="true"] { color: #8792a3; }
  header .option { background: none; font-weight: 400; }

  .list { flex: 1; min-height: 0; }
  h3, summary { padding: 12px 14px 4px; color: #98a2b0; font-size: 0.86rem; font-weight: 600; }
  details { margin-top: 6px; border-top: 1px solid #263244; }
  summary { display: flex; align-items: center; gap: 0.4em; min-height: 44px; padding-block: 0; cursor: pointer; }
  summary::after { content: "▾"; margin-left: auto; }
  details[open] summary::after { content: "▴"; }
  summary em { color: #8fd694; font-style: normal; }

  .line { display: grid; grid-template-columns: 24px minmax(0, 1fr) 5.2rem; align-items: center; gap: 0 10px; padding: 8px 14px 8px 11px; border-left: 3px solid transparent; }
  .line + .line { border-top: 1px solid #1a2433; }
  .ready { border-left-color: #ffb347; background: #121b29; }
  svg { width: 24px; fill: none; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
  .bone { stroke: #e9e4d4; } .cold { stroke: #7fd6e8; } .hot { stroke: #ffb347; } .water { fill: #7fd6e844; } .full { fill: #ffb347; }
  .owned svg, .locked svg { opacity: 0.5; }

  .what { display: flex; flex-direction: column; justify-content: center; align-items: flex-start; padding: 0; border: 0; background: none; text-align: left; white-space: normal; line-height: 1.3; color: #e9e4d4; }
  .what b { font-size: 0.92rem; font-weight: 600; line-height: 1.2; }
  /* What it does is known once it is bought, and may be longer. */
  .list > .element .what b { display: flex; align-items: center; min-height: 2.4em; }
  .what span { color: #98a2b0; font-size: 0.8rem; }
  .what .detail { color: #7fd6e8; }
  /* Always one line: what it says changes, and the lines under it must not move. */
  .what span:not(.levels) { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .locked .detail { color: #98a2b0; }
  .owned .what .detail { color: #98a2b0; }
  .owned .what b { color: #98a2b0; font-weight: 400; }
  .levels { display: flex; gap: 3px; width: 100%; margin-top: 4px; }
  .levels i { flex: 0 1 12px; height: 4px; border-radius: 2px; background: #334155; }
  .levels i.on { background: #ffb347; }

  .buy { position: relative; overflow: hidden; width: 100%; padding: 2px 4px; border: 1px solid #3a4a60; background: #182335; color: #98a2b0; font-size: 0.88rem; font-weight: 700; line-height: 1.15; white-space: normal; }
  .buy small { display: block; font-size: 0.74rem; font-weight: 600; }
  .buy i { position: absolute; left: 0; bottom: 0; height: 3px; background: #ffb347; }
  .buy[aria-disabled="true"] { cursor: default !important; }
  .ready .buy { border-color: #ffb347; background: #ffb347; color: #070b12; }
  .ready .buy:hover { background: #ffbf63; }
  .owned .buy { border-color: transparent; background: none; color: #8fd694; }
  .line > p { grid-column: 2 / 4; margin: 4px 0 2px; color: #b4bcc8; font-size: 0.82rem; line-height: 1.4; white-space: pre-line; }

  /* Beside the chamber: as tall as it, never taller. */
  :global(html.beside) .inside { position: absolute; inset: 0; }
  :global(html.beside) .list { overflow: auto; scrollbar-width: thin; scrollbar-color: #3a4a60 transparent; }
  :global(html.beside) section { border: 1px solid #1d2a3f; border-radius: 10px; overflow: hidden; }
</style>
