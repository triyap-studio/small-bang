# Stage 5, the deep field: implementation plan

**Goal:** Intergalactic gets its animated field and its upgrades in plain words, in one window.

**Architecture:** one more `Scene`: `field.ts`, on `deep.ts` (what is in the field, pure) and `drawDeep.ts`. `galaxyUpgrades.ts` has the lines.

**Spec:** `docs/superpowers/specs/2027-01-02-stage-5-screen-design.md`

## Global Constraints

- "If it changes what the player can do, when, or for how much, it is a bug." `e2e/exact.spec.ts` must pass **unchanged**.
- Nothing under `Source_TS/` changes. Never write to `player` or `global`. Never call `Math.random`.
- Only outside true vacuum. Contrast at least 4.5, buttons at least 44 px high, readable from 360 px. No new browser test.

## Review Focus

1. A Galaxy bought by an auto while the pointer is on the list: no line moves.
2. The Merge that changes the Vacuum: the scene closes, the original page is whole.
3. A first visit, without any structure: nothing broken, nothing empty that looks like a fault.
4. Prices of 1e9000: never listed, never `NaN`.
5. Between Interstellar and Intergalactic, back and forth: nothing of one shows in the other.

- [x] Task 1, the lines: `galaxyUpgrades.ts`, `upgrades.ts`, their tests
- [x] Task 2, the field: `deep.ts` and its test
- [x] Task 3, on the page: `field.ts`, `drawDeep.ts`, `chamber.ts`, `shop.svelte.ts`, `Upgrades.svelte`, `chamber.css`, `sound.svelte.ts`, `e2e/look.spec.ts`
