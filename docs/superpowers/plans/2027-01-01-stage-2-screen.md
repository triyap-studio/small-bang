# Stage 2, the valley: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Submerged gets its animated valley and its upgrades in plain words, in one window.

**Architecture:** `chamber.ts` keeps the canvas, the loop and the list, and hands each picture to the scene of the stage being looked at.
`bubbles.ts` is stage 1's scene, moved. `valley.ts` is stage 2's, on `water.ts` (what is in the valley, pure) and `drawWater.ts`.

**Tech Stack:** TypeScript, Svelte 5, Vitest, Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2027-01-01-stage-2-screen-design.md`

## Global Constraints

- "If it changes what the player can do, when, or for how much, it is a bug." `e2e/exact.spec.ts` must pass **unchanged**.
- Nothing under `Source_TS/` changes. Never write to `player` or `global`. Never call `Math.random`.
- Only outside true vacuum: `player.stage.active` is 1 or 2 and `!player.inflation.vacuum`.
- Colours and sizes of stage 1: contrast at least 4.5, buttons at least 44 px high, readable from 360 px.
- No new browser test. Before each commit: `pnpm check && pnpm lint && pnpm test`.

## Review Focus

1. Auto Vaporization while the pointer is on the list: no line moves, nothing else gets bought (Task 1).
2. From stage 1 to 2 and back, with the list open or a discharge running: nothing of one scene shows in the other (Task 3).
3. Amounts beyond what a number holds: still drawn, never `NaN` (Tasks 1 and 2).
4. Auto structures making hundreds a second, or Vaporization every second: the scene stays within its limits (Task 2).
5. Late in the game, when the Upgrade tab also holds the Elements: its button stays (Task 3).

### Task 1: the lines of stage 2

**Files:** `src/client/chamber/upgrades.ts`, new `src/client/chamber/waterUpgrades.ts`, new `test/client/waterUpgrades.test.ts`, `test/client/upgrades.test.ts`.

**Produces:** `Kind` gains `'researchesExtra'`; `Line` gains `group: string`; `arrange(all: Line[], away: ReadonlySet<string>)`, where `away` are the
lines in "Owned"; `owned(all): Set<string>`; `turned` goes. `waterLines(facts: WaterFacts): Line[]`, `waterHint(facts): string`.

- [ ] Tests: lines shown for each structure ever made, as the original does; real numbers; the first Drop needed; "Works once you own …"; same height in every state; "Buy max" with prices that multiply; groups and their titles; a line lost while in "Owned" stays there
- [ ] Implement, run `pnpm test`, commit

### Task 2: what is in the valley

**Files:** new `src/client/chamber/water.ts`, new `test/client/water.test.ts`.

**Produces:** `WaterReading { made: number[]; drops: number; clouds: number; rain: number; stream: boolean; river: boolean }` (made: Drops to Seas),
`HOLLOWS`, `level(hollow, made): number` from 0 to 1, `cloudsShown(clouds, narrow): number`, `class Water { calm, slow, levels, drops, ripples, moles, vapour, clouds, step(seconds, now, size), boost(affects) }`.

- [ ] Tests: hollows fill in order and never over 1; no drop, no rain; rain from the clouds; Vaporization raises the water and empties the hollows, at most once a second; a stage that starts again raises nothing; limits with autos; reduced motion moves nothing; away: nothing left
- [ ] Implement, run `pnpm test`, commit

### Task 3: on the page

**Files:** new `scene.ts`, `bubbles.ts`, `valley.ts`, `drawWater.ts` in `src/client/chamber/`; `chamber.ts`, `shop.svelte.ts`, `src/client/ui/Upgrades.svelte`,
`public/chamber.css`, `src/client/lib/sound.svelte.ts`, `src/client/main.ts`, `e2e/look.spec.ts`.

- [ ] Move stage 1's scene out of `chamber.ts` without changing it
- [ ] The valley's scene, its counters and its Vaporization
- [ ] The list follows the stage; classes on `html`: `chamber` (any scene), `valley`, `together` (the Upgrade tab has no button)
- [ ] Sounds; the phone test also looks at `stage2`
- [ ] `pnpm check && pnpm lint && pnpm test`, `pnpm e2e`, pictures by eye, commit

### Task 4: review, pull request, merge

- [ ] One review of the whole branch, fixes, `pnpm e2e`, pull request, GitHub's checks, merge, look at the live page
