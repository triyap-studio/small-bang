# Stage 1, upgrades beside the chamber: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Microworld's upgrades become a readable list beside the bubble chamber, bought through the game's own functions.

**Architecture:** `upgrades.ts` turns plain facts into lines (pure, tested). `shop.svelte.ts` reads those facts from the game and buys
through `buyUpgrades`. `Upgrades.svelte` shows them, mounted in the original's Structures panel. Two classes on `html` arrange the rest.

**Tech Stack:** TypeScript, Svelte 5, Vitest, Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2027-01-01-stage-1-upgrades-design.md`. Look, drawings and spacing: port them from
`docs/superpowers/specs/2027-01-01-stage-1-upgrades-mockup.html` (approved by the user, layout A), not its growth, which is made up.

## Global Constraints

- "If it changes what the player can do, when, or for how much, it is a bug." `e2e/exact.spec.ts` must pass **unchanged**.
- `Stage.ts`, `Reset.ts`, `Check.ts`, `Limit.ts`, `Player.ts` are not touched. Every change under `Source_TS/` gets a dated line in `CHANGES.md`.
- Never call `Math.random`. Never write to `player` or `global`; only call `buyUpgrades`, `switchTab`, or press an original button.
- Only Microworld outside true vacuum: `player.stage.active === 1 && !player.inflation.vacuum`.
- Colours: ink `#070b12`, plate `#101824`, bone `#e9e4d4`, dim `#98a2b0`, amber `#ffb347`, pale blue `#7fd6e8`. Contrast at least 4.5. Buttons at least 44 px high.
- No new browser test. Interface in English. Before each commit: `pnpm check && pnpm lint && pnpm test`.
- One branch (`stage-1-upgrades`), one pull request, merged only when the user says so.

## Review Focus

1. A fast double press after the last level or a one-time upgrade: nothing else gets bought (Task 1: a line just bought stays in place).
2. A save loaded, a stage reset or a move to another stage while the list is open: lines match the new game, the Upgrade tab comes back (Task 3).
3. The stage becomes Microworld while the Upgrade tab is open: the player lands on the Structures panel, not on a tab without a button (Task 3).
4. Fundamental's phone mode, where the original icons cannot be pressed: our button still buys (Task 3).
5. Largest text size on a laptop: the panel goes under the chamber instead of squeezing it (Task 1, Task 3).

## Files

| File | Role |
|---|---|
| `src/client/chamber/upgrades.ts` (new) | facts in, lines out: wording, state, order, layout. No page, no game |
| `src/client/chamber/shop.svelte.ts` (new) | reads the game, buys, remembers what was just bought |
| `src/client/ui/Upgrades.svelte` (new) | the switch and the list |
| `src/client/chamber/world.ts` | `boost` |
| `src/client/chamber/chamber.ts` | mounts the list, keeps it up to date, sets the classes |
| `public/chamber.css` | where the list goes |
| `Source_TS/Bridge.ts`, `Source_TS/Hotkeys.ts`, `CHANGES.md` | tab keys skip a hidden tab |
| `test/client/upgrades.test.ts` (new), `test/client/world.test.ts`, `e2e/look.spec.ts` | tests |

---

### Task 1: the lines

**Files:** create `src/client/chamber/upgrades.ts`, `test/client/upgrades.test.ts`.

**Produces:**

```ts
export type Kind = 'upgrades' | 'researches' | 'ASR';
export type Affects = 'particle' | 'atom' | 'molecule' | 'discharge' | 'all';
/** One thing to buy, as the game knows it. `open`: the game lets it be bought. `scaling`: added to the price by each level. */
export interface Item { kind: Kind; index: number; name: string; level: number; max: number; cost: number; scaling: number; open: boolean }
export interface Facts {
  energy: number; free: boolean /* buying spends nothing */; max: boolean /* "Max create" counts now */; superposition: boolean;
  items: Item[];
  /** Already written by the game's `format`. */
  numbers: { particle: [string, string]; atoms: [string, string]; molecules: [string, string]; deuterium: string; tritium: string; auto: string | null };
}
export type State = 'owned' | 'ready' | 'short' | 'locked';
export interface Line extends Item { id: string /* `upgrades2` */; affects: Affects; effect: string; detail: string | null; state: State; missing: number; filled: number /* 0 to 1 */; many: boolean }
export function lines(facts: Facts): Line[];
export interface Group { title: 'Upgrades' | 'Researches' | 'Automation' | 'Owned'; lines: Line[] }
export function arrange(all: Line[], fresh: ReadonlySet<string>): Group[];   // no empty group
export function hint(facts: Facts): string;
export function fitsBeside(width: number, rem: number): boolean;             // width / rem >= 58
```

Shown: upgrades 2 to 5 always; upgrades 6 to 9, researches 0 to 5 and `ASR` 0 once `superposition`. Order: kind, then index.

Wording, with `index` as in the game:

| Line | affects | effect | detail |
|---|---|---|---|
| upgrades 2 | particle | Particles cost 8× less | `Next one: ${particle[0]} → ${particle[1]} quarks` |
| upgrades 3 | atom | Atoms make 4× more | `${atoms[0]} → ${atoms[1]} particles a second`; locked: Needs an atom first |
| upgrades 4 | molecule | Molecules make 4× more | `${molecules[0]} → ${molecules[1]} atoms a second`; locked: Needs a molecule first |
| upgrades 5 | discharge | Unlocks Discharge | Start over with a boost |
| upgrades 6 | all | Prices rise more slowly | |
| upgrades 7 | all | Structures you make boost their own kind | `×${deuterium} for each one` |
| upgrades 8 | molecule | Molecules make molecules | |
| upgrades 9 | molecule | Energy you keep speeds up Tritium | |
| researches 0 | all | Prices rise even more slowly | |
| researches 1 | all | Deuterium boosts more | |
| researches 2 | molecule | `Molecules make molecules ${tritium}× faster` | |
| researches 3 | discharge | Discharge goals rise more slowly | |
| researches 4 | discharge | Each Discharge goal boosts more | |
| researches 5 | discharge | Discharge goals speed up Tritium | |
| ASR 0 | all | Makes structures for you | `auto` ? `Next: ${auto}` : none |

An owned line has no detail. `hint`: free: "Upgrades no longer spend Energy, you only need to have it."; else with `superposition`: "Structures
you make give Energy. Discharge lets you earn it again; upgrades stay."; else "Structures you make give Energy. Spend it here."

- [ ] **Step 1: failing tests** in `test/client/upgrades.test.ts`, with a `facts(changes)` helper starting from the real first prices
  (12, 36, 120, 240, 480, 1600, 3200, 20800; researches 600, 2000, 4000, 4000, 6000, 6000 with scalings 200, 400, 2000, 12000, 4000, 6000 and
  max 5, 4, 8, 2, 4, 3; `ASR` 2000, max 3):

```ts
test('before Superposition, only the first four', () => expect(lines(facts({})).map(({ id }) => id)).toEqual(['upgrades2', 'upgrades3', 'upgrades4', 'upgrades5']));
test('after it, all fifteen', () => expect(lines(facts({ superposition: true }))).toHaveLength(15));
test('locked says what it needs, even with enough Energy', () => {
  const line = lines(facts({ energy: 1e6, closed: ['upgrades3'] }))[1]!;
  expect([line.state, line.detail]).toEqual(['locked', 'Needs an atom first']);
});
test('too expensive: what is missing', () => {
  const line = lines(facts({ energy: 117 }))[2]!;
  expect([line.state, line.missing, line.filled]).toEqual(['short', 3, 117 / 120]);
});
test('exactly the price is enough', () => expect(lines(facts({ energy: 12 }))[0]!.state).toBe('ready'));
test('the last level is owned, without detail', …);            // ASR level 3 of 3: 'owned', null
test('"Buy max" only when two levels are affordable', …);      // researches0, max on: energy 1399 false, 1400 true (600 + 800); max off: false; free: 800 true
test('endless Energy', …);                                      // energy Infinity: every open line ready, filled 1, missing 0
test('owned ones go last, except the one just bought', …);     // upgrades2 and upgrades3 owned, fresh {upgrades3}: 'Upgrades' starts with upgrades3, 'Owned' is [upgrades2]
test('no empty group', …);
test.each([[1280, 16, true], [928, 16, true], [927, 16, false], [1280, 32, false], [360, 16, false]])('%i px with text of %i: beside is %s', …);
test('the sentence about Energy', …);                           // the three cases
```

- [ ] **Step 2:** `pnpm exec vitest run test/client/upgrades`. Expected: FAIL, module not found.
- [ ] **Step 3:** write `upgrades.ts`.
- [ ] **Step 4:** same command. Expected: PASS.
- [ ] **Step 5:** commit `feat: what each upgrade of stage 1 says`.

### Task 2: bodies swell when boosted

**Files:** modify `src/client/chamber/world.ts`, `test/client/world.test.ts`.

**Produces:** `World.boost(affects: Affects): void`, to call like `discharge()`, before the next step.

At the next step: `atom` swells every atom shown, `molecule` every molecule, `all` both, `particle` sends two strong tracks, `discharge` nothing.
Ignored when nobody was looking (`missed`) or during a discharge. Nothing else changes: same limits on tracks, and `draw.ts` already calms swelling.

- [ ] **Step 1: failing tests:** `'a boost makes the matching bodies swell'` (`boost('atom')` then a step: keys of `swelled` are `atom0`… up to `bodies().atoms`, no molecule);
  `'a boost while away is forgotten'` (`boost('all')`, `step(600, …)`, then a step of 1/60: `swelled` is empty).
- [ ] **Step 2:** `pnpm exec vitest run test/client/world`. Expected: FAIL, `boost` is not a function.
- [ ] **Step 3:** implement. **Step 4:** same command. Expected: PASS.
- [ ] **Step 5:** commit `feat: the chamber answers an upgrade`.

### Task 3: the panel

**Files:** create `src/client/chamber/shop.svelte.ts`, `src/client/ui/Upgrades.svelte`; modify `chamber.ts`, `public/chamber.css`, `Source_TS/Bridge.ts`,
`Source_TS/Hotkeys.ts`, `CHANGES.md`, `e2e/look.spec.ts`.

**Consumes:** all of Task 1, `World.boost`.

**Produces:**

```ts
export class Shop {                       // shop.svelte.ts
  constructor(bought: (affects: Affects) => void);
  facts: Facts;                           // $state.raw
  readonly groups: Group[];               // $derived from facts and what was just bought
  readonly ready: number;                 // lines one can buy now
  view: 'structures' | 'upgrades';        // $state, narrow screens only
  update(): void;                         // reads the game
  buy(line: Line): boolean;               // buyUpgrades(line.index, 1, line.kind); then update(), bought()
  settle(): void;                         // what was just bought joins "Owned"
  words(line: Line): string;              // the game's own effectText, now
}
```

`Bridge.ts`: `hides: (tab: string): boolean => false` ("Tabs without a button: the tab keys skip them"). `Hotkeys.ts`, `changeTab`: both loops go on while
`!checkTab(tabs[index]) || bridge.hides(tabs[index])`.

Where the facts come from: `energy` `player.discharge.energy`; `free` `player.strangeness[1][4] >= 2`; `max` `player.toggles.max[0] !== global.hotkeys.shift`;
names, `cost`, `scaling`, `max` from `global.upgradesInfo[1]`, `researchesInfo[1]`, `ASRInfo` (`costRange[1][level]`, scaling 0, so never "Buy max": the game buys
it one level at a time); `open` `checkUpgrade(index, 1, kind)`; `particle` from `calculateBuildingsCost(1, 1)` and a copy divided by 8; `atoms`, `molecules` from
`global.buildingsInfo.producing[1][2]` and `[3]`, times the speed the original's own display uses, and copies times 4; `deuterium`
`calculateEffects.S1Upgrade7()`; `tritium` `calculateEffects.S1Research2()`; `auto` `global.buildingsInfo.name[1][level + 1]`. Always copy an `Overlimit` before
calculating, and write numbers with the game's `format`.

- [ ] **Step 1: extend the phone test first.** In `look.spec.ts`, for `stage1`: the Upgrade tab button is hidden; press the "Upgrades" switch; take the
  picture `stage1-upgrades.png` and run the existing readability checks on it (move them to a function used for tabs and for this view); press the first
  enabled button of the list and expect one enabled line to change. If `stage1.txt` can buy nothing, set `discharge.energy` to `1e6` in the copy the test loads.
- [ ] **Step 2:** `pnpm e2e look`. Expected: FAIL, no "Upgrades" switch.
- [ ] **Step 3: `Shop` and `Upgrades.svelte`.** Port the look, the five drawings and the spacing from the approved mockup (layout A; phone: the switch). Details the
  mockup does not settle:
  - A line: drawing, a button (`aria-expanded`) with effect, name, detail and level marks, then the buy button, labelled `Buy Protons for 36 Energy`. Opened: `words(line)`, line breaks kept.
  - The buy button: `aria-disabled` rather than `disabled`, so that focus is not lost after buying. Held: again after 200 ms, then every 50 ms, like the original, until released, left, or `buy` returns false.
  - "Hover to create" on (`player.toggles.hover[0]`): a mouse entering the buy button buys.
  - "Buy all ready" presses `#createAllUpgrades`, then `settle()`. "Hover to create" and "Max create": small buttons that copy the text of `#toggleHover0` and `#toggleMax0`, press them, and show only when their original's `style.display` is not `none`.
  - Pointing at or focusing a line sets `hit` on `#building1`, `2`, `3` or `#reset0Main` (`all`: the three structures).
  - `settle()` when the pointer leaves the list, on a press outside it, on a change of view, and after a touch purchase once the finger presses elsewhere.
- [ ] **Step 4: `chamber.ts`.**
  - Mount the list as the last child of `#stageSubtabStructures` when the chamber opens. Shown when `isShown()` and `checkTab('upgrade')`.
  - Classes on `html`: `microworld` while the stage is Microworld outside true vacuum and the list works, whatever the tab; `beside` from `fitsBeside(innerWidth, root font size)`, again on resize and on refresh; `upgrades` when not beside and `view` is `upgrades`.
  - `bridge.hides = (tab) => tab === 'upgrade' && root.classList.contains('microworld')`. In `refreshed()`: with `microworld` and the Upgrade tab current, `switchTab('stage')`.
  - `shop.update()` in the frame loop every 100 ms, and once in `refreshed()`. `bought` calls `world.boost`.
  - Anything the list throws: log it, unmount it, drop its classes, `hides` answers false. The chamber goes on. Closing the chamber also unmounts the list.
- [ ] **Step 5: `chamber.css`.**
  - `html.microworld #upgradeTabBtn { display: none !important; }`
  - `html.chamber.beside #stageSubtabStructures`: columns `minmax(0, 1fr) 21rem`, width `min(1220px, 100vw - 24px)`; the list in column 2, rows 1 to 3, its content absolute so that it scrolls and never makes the chamber taller. The rows under it span both columns. Without a list (before the Upgrade tab's moment) nothing changes.
  - Not beside: the switch on its own row between Discharge and the structures, the list in the structures' row; `html.upgrades` hides `#buildings`, otherwise the list is hidden. Renumber the later rows.
  - `.hit`: pale blue outline inside the tile.
- [ ] **Step 6:** `CHANGES.md`: `Source_TS/Bridge.ts` and `Source_TS/Hotkeys.ts` (`changeTab`): the tab keys skip the Upgrade tab where its content is beside the chamber.
- [ ] **Step 7:** in parallel `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm e2e`. Expected: PASS, `exact.spec.ts` unchanged.
- [ ] **Step 8: look at it** with a script outside the repository: first upgrades, after Superposition, late; 1280, 900 and 360 px; text size 32; phone mode (press our
  button: it buys); reduced motion. Also, with the tab keys: Structures to Settings without stopping on Upgrade; loading a stage 2 save brings the
  Upgrade button back; a stage 1 save loaded with the Upgrade tab open lands on Structures; a list that throws gives the Upgrade tab back.
- [ ] **Step 9:** commit `feat: upgrades beside the chamber`.

### Task 4: review and pull request

- [ ] **Step 1:** one review of the whole branch by a sonnet subagent, with the Review Focus above. Fix what matters, a failing test first where there is logic.
- [ ] **Step 2:** delete the mockup file and its mention in the design. In parallel `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm e2e`. Expected: PASS. Search the diff for secrets, mails and server addresses.
- [ ] **Step 3:** push `stage-1-upgrades`, open the pull request, link it, show the user the pictures. **Stop: the user merges, or says to.**
- [ ] **Step 4, after the merge:** `/api/version` is the merged commit; the real address opens the list without error.
