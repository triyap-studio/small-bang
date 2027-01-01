# Stage 1, animated screen: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Microworld's Structures panel becomes a living bubble chamber, with the original's own buttons around it.

**Architecture:** A canvas and a counter are added above the original panel, which CSS rearranges while `html.chamber` is set. Each
frame, a *reading* of the game feeds a small world (plain data, testable), which is then drawn. One hook in `visualUpdate` tells when the
panel comes or goes. Nothing in the chamber writes to the game.

**Tech Stack:** TypeScript, canvas 2D, Web Audio, Vitest. No new dependency.

**Spec:** `docs/superpowers/specs/2027-01-01-stage-1-screen-design.md`. Curves, colours and timings: port them from
`docs/superpowers/specs/2027-01-01-stage-1-mockup.html` (approved by the user), not its economy, which is made up.

## Global Constraints

- "If it changes what the player can do, when, or for how much, it is a bug." `e2e/exact.spec.ts` must pass **unchanged**.
- `Stage.ts`, `Reset.ts`, `Check.ts`, `Limit.ts`, `Player.ts` are not touched. Every change under `Source_TS/` gets a dated line in `CHANGES.md`.
- Never call `Math.random`; `crypto.getRandomValues` instead. Never write to `player` or `global`.
- At most 7 atoms and 3 molecules, 4 and 2 below 520 px wide. Never more than one flash a second.
- Reduced motion: fades only. Nothing is drawn when the panel is not on screen, the page is hidden, the game is paused or time away is computed.
- "True vacuum" and the other stages keep the simple panel.
- Colours: ink `#070b12`, plate `#101824`, bone `#e9e4d4`, amber `#ffb347`, pale blue `#7fd6e8`. Usable from 360 px wide, by keyboard.
- No new browser test. Only what the player does makes a sound.
- Everything in English. One branch (`stage-1-screen`), one pull request, merged only when the user says so.

## Review Focus

1. Coming back after minutes in another tab or app: the world goes on calmly, no burst of tracks or late lightning (Task 1).
2. Amounts beyond `1e308`, read as `Infinity`: still a normal picture, never a hang (Task 1).
3. A save loaded, or a stage reset, while the chamber is open: shown as a quiet change, not as the player's discharge (Task 1).
4. Fundamental's phone mode, top footer and large text settings move or resize the same elements: every button stays reachable (Task 2).
5. The phone is turned, or the browser refuses a canvas: the chamber resizes or disappears, the panel stays playable (Task 2).

## Files

| File | Role |
|---|---|
| `src/client/chamber/world.ts` | what is in the chamber and how it changes; no page, no clock, no game |
| `src/client/chamber/draw.ts` | draws a world on a canvas |
| `src/client/chamber/chamber.ts` | reads the game, adds the elements, runs the frames |
| `public/chamber.css` | arranges the original panel around the chamber |
| `Source_TS/Bridge.ts`, `Source_TS/Update.ts`, `index.html` | one hook, one stylesheet |
| `src/client/lib/sound.svelte.ts`, `src/client/main.ts` | three sounds and the hum |
| `test/client/world.test.ts`, `test/client/sound.test.ts`, `e2e/look.spec.ts` | tests |

---

### Task 1: the world

**Files:** create `src/client/chamber/world.ts`, `test/client/world.test.ts`.

**Produces:**

```ts
/** What the chamber knows of the game. `made` and `have`: particles, atoms, molecules. */
export interface Reading { made: number[]; have: number[]; energy: number; next: number; goals: number; discharge: boolean /* unlocked */ }
export function bodies(made: number[], narrow: boolean): { atoms: number; molecules: number; orbits: number; shape: 0 | 1 | 2 };
export function charge(now: Reading): number;              // 0 to 1
export type Change = 'none' | 'made' | 'sweep';
export function change(before: Reading | null, now: Reading): Change;
export interface Size { width: number; height: number }
export class World {
  constructor(random: () => number);
  calm: boolean;
  readonly tracks: Track[]; readonly quarks: Quark[]; readonly bolt: Bolt | null; readonly sweep: number | null; readonly charge: number;
  step(seconds: number, now: Reading, size: Size): void;
  /** The player set off a discharge: told by the game, called before the next step. */
  discharge(): void;
  /** Called by the frame loop when frames are slow (true) or fine again. */
  slow: boolean;
}
```

`Track`, `Quark`, `Bolt` and the positions of atoms and molecules are the mockup's (`fly`, `sp`, `bolt`, `AS`, `MS`), typed and exported for
`draw.ts`.

- [ ] **Step 1: write the failing tests.** `reading(over)` is a helper giving `{ made: [24, 9, 3], have: [194, 31, 3], energy: 129, next: 150,
  goals: 0, discharge: true, ...over }`; `random` is a seeded generator.

```ts
test('bodies follow what was made, and stop at the limits', () => {
  expect(bodies([0, 0, 0], false)).toMatchObject({ atoms: 0, molecules: 0 });
  expect(bodies([24, 9, 3], false)).toEqual({ atoms: 4, molecules: 1, orbits: 2, shape: 0 });
  expect(bodies([412, 236, 120], false)).toEqual({ atoms: 7, molecules: 3, orbits: 3, shape: 2 });
  expect(bodies([412, 236, 120], true)).toMatchObject({ atoms: 4, molecules: 2 });
  expect(bodies([Infinity, Infinity, Infinity], false)).toEqual({ atoms: 7, molecules: 3, orbits: 4, shape: 2 });
});
test('the charge shows how close the next goal is', () => {
  expect(charge(reading({ energy: 75 }))).toBe(0.5);
  expect(charge(reading({ energy: 900 }))).toBe(1);
  expect(charge(reading({ discharge: false }))).toBe(0);
  expect(charge(reading({ next: 0 }))).toBe(1);
});
test('a change is told from two readings', () => {
  expect(change(null, reading({}))).toBe('none');
  expect(change(reading({}), reading({ made: [25, 9, 3] }))).toBe('made');
  expect(change(reading({}), reading({ made: [0, 0, 0] }))).toBe('sweep');
  expect(change(reading({}), reading({ goals: 1, made: [0, 0, 0] }))).toBe('sweep');
});
```

  And on `World`, size 760 × 430, stepping 1/60 s unless said otherwise:
  - `no particle, no track`: 10 s with `made: [0,0,0]` and `have: [0,0,0]` leaves `tracks` empty.
  - `a finished track leaves three quarks`: run until `quarks.length > 0`; it is 3.
  - `huge amounts keep the chamber readable`: 20 s with `have: [Infinity, Infinity, Infinity]` never has more than 30 tracks nor 60 quarks,
    and every position is finite.
  - `the player's discharge is lightning, once`: `discharge()` then a step with `made: [0,0,0]` gives a `bolt`, no `sweep`; after 2 s `bolt` is null.
  - `any other reset is a faint sweep, once a second at most`: alternating `made` between `[9,0,0]` and `[0,0,0]` every 0.1 s for 3 s
    starts at most 3 sweeps and never a `bolt`.
  - `lightning never comes twice in a second`: two `discharge()` 0.3 s apart give one `bolt`.
  - `nothing missed is replayed`: a step of 600 s whose reading went to `made: [0,0,0]` gives no bolt, no sweep, and at most one new track.
  - `reduced motion`: with `calm`, `quarks` stays empty.
  - `slow frames mean fewer tracks`: with `slow`, never more than 8 tracks for `have: [1e16, 1e11, 1e7]`.
- [ ] **Step 2:** `pnpm exec vitest run test/client/world`. Expected: FAIL, module not found.
- [ ] **Step 3: implement.** Formulas, `l(n) = log10(min(n, 1e300) + 1)`: atoms `ceil(4·l)`, molecules `ceil(1.5·l)`, orbits `1 + floor(1.25·l(atoms made))`,
  shape `floor(1.05·l(molecules made))`, each cut to its limit. A step longer than 1 s only replaces the previous reading. A made
  structure swells for 0.7 s and sends 3 tracks (2 for a particle).
- [ ] **Step 4:** same command. Expected: PASS. Then `pnpm check && pnpm test`. Expected: PASS.
- [ ] **Step 5:** commit `feat: what happens in the chamber`.

### Task 2: on the page

**Files:** create `src/client/chamber/draw.ts`, `src/client/chamber/chamber.ts`, `public/chamber.css`; modify `Source_TS/Bridge.ts`, `Source_TS/Update.ts`
(`visualUpdate`, first lines), `index.html` (stylesheet after `theme.css`), `src/client/main.ts`, `CHANGES.md`, `e2e/look.spec.ts`.

**Consumes:** `World`, `Reading`, `bodies`. **Produces:**

```ts
// Bridge.ts, in `bridge`
/** Called each time the game refreshes what is on screen, never while time away is computed */
refreshed: (): void => undefined,
// draw.ts
export function draw(screen: CanvasRenderingContext2D, trails: CanvasRenderingContext2D, world: World, now: Reading, size: Size, seconds: number): void;
// chamber.ts
/** Adds the chamber to the page. Null when this browser cannot draw: the original panel then stays as it is. */
export function openChamber(): { refreshed(): void; told(moment: Moment): void } | null;
```

- [ ] **Step 1: change the phone test first.** In `e2e/look.spec.ts`, the same test goes through `['stage1', 'vacuum']`, each in its own page, and
  names its pictures `${save}-${tab}.png`. For `stage1`, on the Stage tab, it also wants `#chamber` visible and `#building1Btn`, `#building2Btn`,
  `#building3Btn`, `#reset0Button`, `#reset1Button`, `#makeAllStructures`, `#toggleAll` each visible and not covered (`document.elementFromPoint` at its
  centre, after `scrollIntoView`, is the button or inside it). For `vacuum`, `#chamber` is hidden.
  Run `pnpm build && pnpm exec playwright test look`. Expected: FAIL, `#chamber` missing.
- [ ] **Step 2: the hook.** `bridge.refreshed()` right after the time-away check of `visualUpdate`, in a `try` like `tell`. Dated line in `CHANGES.md`.
- [ ] **Step 3: `chamber.ts`.**
  - Inserts `<section id="chamber">` first in `#stageSubtabStructures`: canvas (`aria-hidden`), counter, energy ring. The counter copies the
    text of `#footerStat1Span` and `#building1Prod`, the ring that of `#footerStat2Span`: the chamber computes no number that is written.
  - On screen when: stage 1 active, `!player.inflation.vacuum`, tab `stage`, subtab `Structures`. `refreshed()` sets or removes `html.chamber`.
  - Reads through `.toNumber()`; `discharge` is `player.upgrades[1][5] === 1`; `next` is `global.dischargeInfo.next`.
  - Frames run only then, and not when `document.hidden`, `global.paused` or `global.offline.active`. Size through `ResizeObserver`, pixel ratio cut to 2.
    `slow` when the average of 60 frames is over 24 ms; fine again under 18 ms.
  - `told('discharge')` calls `world.discharge()`. `calm` follows `prefers-reduced-motion`, live.
  - No 2D context, or an error while drawing: remove the section and the class, stop for good.
- [ ] **Step 4: `draw.ts`,** ported from the mockup's `frame`, without its economy. Golden spirals: one for each goal, 12 at most. A sweep is
  the trails clearing from left to right without lightning. In `calm`, tracks fade in whole and lightning is a fade of half a second.
- [ ] **Step 5: `chamber.css`,** everything under `html.chamber`.
  - Canvas 430 px high, 360 below 520 px; up to 860 px wide. Counter top left, `#reset0Main` top right over it: ring, energy, and the
    original button, amber when the ring is full. Its explanation appears on hover, or with Fundamental's own arrow in phone mode; it stays readable by screen readers.
  - `#buildings`: tiles side by side, one under the other below 520 px; pictures hidden; number in large, name above, what it produces below,
    button at least 44 px high, auto button and amount kept. `#buildingToggles` under the tiles, then `#reset1Main`, `#stageInfo`, `#timeInfo`.
  - `#footerStat1` and `#footerStat2` are hidden from sight only, not from screen readers.
  - Hidden tiles stay hidden: never set `display` on `#building2`, `#building3` or `#reset0Main` with `!important`.
- [ ] **Step 6: `main.ts`:** open the chamber once the game has started, give `bridge.refreshed`, call it once, and pass it each moment from `listen`.
- [ ] **Step 7:** run at the same time `pnpm check`, `pnpm lint`, `pnpm test`, and `pnpm e2e`. Expected: PASS, `exact.spec.ts` untouched.
- [ ] **Step 8: look.** Pictures at 1280 and 360 px of a new game, `stage1`, a discharge in progress, and `stage1` with reduced motion; then
  `stage1` with phone mode, top footer and the largest text size. Compare with the mockup; fix what overlaps or cannot be reached.
  Speed: 5 s at 360 px with the processor slowed four times (`Emulation.setCPUThrottlingRate`). Expected: 50 images a second or more; if
  less, draw less, and write the figure in the pull request.
- [ ] **Step 9:** commit `feat: a bubble chamber for Microworld`.

### Task 3: its sounds

**Files:** modify `src/client/chamber/chamber.ts`, `src/client/lib/sound.svelte.ts`, `src/client/main.ts`, `test/client/sound.test.ts`.

**Produces:** `export type Heard = Moment | 'particle' | 'atom' | 'molecule'` and `Sound.play(what: Heard)`, `Sound.hum(charge: number)`, in
`sound.svelte.ts`; `named(moment: Moment): Heard` and `charge(): number` on the chamber.

- [ ] **Step 1: failing tests** in `sound.test.ts`: `ALL` also lists the three new names, so the existing limits cover them; `a hum lasts less than two
  seconds`; `ten hums in a second are heard as one`; `no hum when muted, hidden or at volume zero`.
- [ ] **Step 2:** `pnpm exec vitest run test/client/sound`. Expected: FAIL.
- [ ] **Step 3: implement.** Particle: the present tick, shorter. Atom: 1760 Hz with 2640 Hz, 0.35 s. Molecule: 294, 440 and 587 Hz, 0.5 s. Hum:
  1.6 s, from 55 Hz empty to 110 Hz full, volume at most 0.08, its own limit of one a second, outside the count of other sounds.
  `named('made')` compares what was made with the previous reading and answers the highest structure that grew, or `made` when the chamber
  is not on screen. In `main.ts`: play the named sound, and hum after each of the three.
- [ ] **Step 4:** same command, then `pnpm check && pnpm test`. Expected: PASS.
- [ ] **Step 5:** commit `feat: what the chamber sounds like`.

### Task 4: review, then online

- [ ] **Step 1:** one final review of the branch by a sonnet subagent: no sign-in, database or money here. Fix what it finds, tests first.
- [ ] **Step 2:** delete the mockup file and its mention in the design. Run `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm e2e`. Expected: PASS. Search the diff for secrets.
- [ ] **Step 3:** push `stage-1-screen`, open the pull request, link it, show the user the pictures. **Stop: the user merges, or says to.**
- [ ] **Step 4,** after the merge: this is the first deployment under the new branch rules. Check that GitHub's `deploy` job moved `live`, that
  `/api/version` is the merged commit, and that the chamber opens on the real address without an error.
