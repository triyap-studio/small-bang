# Stage 6, the abyss: implementation plan

**Goal:** Abyss gets its animated scene and its upgrades in plain words, in one window, in true vacuum and outside it.

**Architecture:** one more `Scene`: `dark.ts`, on `abyss.ts` (what is there, pure) and `drawAbyss.ts`. `darkUpgrades.ts` has the lines.

**Spec:** `docs/superpowers/specs/2027-01-02-stage-6-screen-design.md`

## Global Constraints

- "If it changes what the player can do, when, or for how much, it is a bug." `e2e/exact.spec.ts` must pass **unchanged**.
- Nothing under `Source_TS/` changes. Never write to `player` or `global`. Never call `Math.random`.
- Contrast at least 4.5, buttons at least 44 px high, readable from 360 px. No new browser test.

## Review Focus

1. True vacuum, from Abyss to another stage and back: the original page is whole there, the scene whole here.
2. Before Darkness: only Reset automatization is for sale, nothing that looks like a fault.
3. Two kinds of money in one list: each line counts with its own.
4. Autos that nucleate many times a second: no flash, no line moves.
5. End, Stage and Nucleation resets all reachable, on a phone too.

- [x] Task 1, the lines: `darkUpgrades.ts`, `upgrades.ts`, their tests
- [x] Task 2, the world: `abyss.ts` and its test
- [x] Task 3, on the page: `dark.ts`, `drawAbyss.ts`, `chamber.ts`, `shop.svelte.ts`, `Upgrades.svelte`, `chamber.css`, `sound.svelte.ts`, `e2e/look.spec.ts`
