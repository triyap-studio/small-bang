# Stage 3, the disc: implementation plan

**Goal:** Accretion gets its animated disc and its upgrades in plain words, in one window.

**Architecture:** one more `Scene` in `chamber.ts`: `disc.ts`, on `dust.ts` (what is in the disc, pure) and `drawDust.ts`.
`dustUpgrades.ts` has the lines, as `waterUpgrades.ts` does.

**Spec:** `docs/superpowers/specs/2027-01-02-stage-3-screen-design.md`

## Global Constraints

- "If it changes what the player can do, when, or for how much, it is a bug." `e2e/exact.spec.ts` must pass **unchanged**.
- Nothing under `Source_TS/` changes. Never write to `player` or `global`. Never call `Math.random`.
- Only outside true vacuum. Contrast at least 4.5, buttons at least 44 px high, readable from 360 px.
- No new browser test. Before each commit: `pnpm check && pnpm lint && pnpm test`.

## Review Focus

1. An automatic Rank while the pointer is on the list: no line moves, nothing else gets bought.
2. Rank 0: no structure, no upgrade, and the page says what to do.
3. Ranks that come without a reset, late in the game: no "lost at each Rank", no orange button that does nothing.
4. Amounts beyond what a number holds: still drawn, never `NaN`.
5. From stage 2 to 3 and back: nothing of one scene shows in the other.

### Task 1: the lines

**Files:** new `dustUpgrades.ts` and its test, `upgrades.ts` (`Affects`).

- [x] Tests: lines shown for each Rank, real numbers, same height in every state, groups and titles, then the code

### Task 2: what is in the disc

**Files:** new `dust.ts` and its test.

- [x] Tests: the body grows with Rank and Mass, grains fall in, a new Rank takes everything, at most once a second, limits, reduced motion, then the code

### Task 3: on the page

**Files:** new `disc.ts` and `drawDust.ts`; `chamber.ts`, `shop.svelte.ts`, `Upgrades.svelte`, `chamber.css`, `sound.svelte.ts`, `e2e/look.spec.ts`.

- [x] The scene, its numbers and its Rank; the list follows the stage; class `disc` on `html`; sounds; the phone test looks at `stage3`
- [x] Pictures by eye, `pnpm e2e`
