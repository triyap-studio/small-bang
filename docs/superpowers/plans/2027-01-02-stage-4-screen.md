# Stage 4, the sky: implementation plan

**Goal:** Interstellar gets its animated sky and its upgrades in plain words, in one window.

**Architecture:** one more `Scene`: `sky.ts`, on `stars.ts` (what is in the sky, pure) and `drawStars.ts`. `starUpgrades.ts` has the lines.
The Elements are a new `Kind`, bought like the rest.

**Spec:** `docs/superpowers/specs/2027-01-02-stage-4-screen-design.md`

## Global Constraints

- "If it changes what the player can do, when, or for how much, it is a bug." `e2e/exact.spec.ts` must pass **unchanged**.
- Nothing under `Source_TS/` changes. Never write to `player` or `global`. Never call `Math.random`.
- Only outside true vacuum. Contrast at least 4.5, buttons at least 44 px high, readable from 360 px. No new browser test.

## Review Focus

1. A Collapse, by hand or automatic, while the pointer is on the list: no line moves.
2. Buying Iron from the list: the game goes to the next stage at once.
3. Collapse late in the game, when remnants and Solar mass come by themselves: no orange button that does nothing.
4. Prices beyond what a number holds: never "ready" by mistake, never `NaN`.
5. From stage 3 to 4 to 5 and back: nothing of one scene shows in another.

- [x] Task 1, the lines: `starUpgrades.ts`, `upgrades.ts`, their tests
- [x] Task 2, the sky: `stars.ts` and its test
- [x] Task 3, on the page: `sky.ts`, `drawStars.ts`, `chamber.ts`, `shop.svelte.ts`, `Upgrades.svelte`, `chamber.css`, `sound.svelte.ts`, `e2e/look.spec.ts`
