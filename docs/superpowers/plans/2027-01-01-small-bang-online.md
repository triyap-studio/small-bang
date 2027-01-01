# Small Bang, part 1: base, accounts, sound, online

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, inline, task by task (the user's default). Steps use
> checkbox (`- [ ]`) syntax for tracking.

**Goal:** the whole of Fundamental at `https://smallbang.triyap.com`, unlisted, with our name, colours and sounds, and a game
that follows a Triyap account.

**Architecture:** Fundamental's source stays in `Source_TS/` and is started by our own entry, `src/client/main.ts`, once the
account's game is in the browser's storage. Our code talks to the game only through `Source_TS/Bridge.ts`. A small Node server,
adapted from Goo to Zoo, serves the pages and keeps the games.

**Tech stack:** Node 24, pnpm 12.21.0, TypeScript ~5.9.3, Vite 8, Svelte 5, zod 4, `node:sqlite`, Vitest, Playwright.

**Spec:** [`../specs/2027-01-01-small-bang-design.md`](../specs/2027-01-01-small-bang-design.md)

**Not here:** the new look of stage 1 and its own sounds (part 2, after a mockup), and the listing on triyap.com.

**Sources on this Mac:** `GOO` = `~/lab/goo-to-zoo`, read at `origin/main` with `git show`; `COPY` = `~/lab/fundamental-local`
(speed panel, uncommitted changes). Copy from them, never edit them.

## Global constraints

- Upstream commit `7f76e9740a8b9982a0c0c917d0b0d7cda21e5445`, version `v0.3.0`.
- Rule files `Stage.ts`, `Reset.ts`, `Check.ts`, `Limit.ts`, `Player.ts`: only the lines named in this plan may change. Every
  change under `Source_TS/` gets a dated line in `CHANGES.md`.
- Our code never calls `Math.random`: it would shift the numbers the game draws. Use `crypto.getRandomValues`.
- Colours: ink `#070b12`, plate `#101824`, bone `#e9e4d4`, amber `#ffb347`, pale blue `#7fd6e8`. Type: Familjen Grotesk, self-hosted.
- Game id `small-bang`, service `bang`, port `8793`, site `https://smallbang.triyap.com`.
- A save is at most 65,536 bytes as text. Copies of the database: 30 days at most.
- No mail, save, pass or cookie in logs. No secret in Git: the repository is public.
- Everything in English. Browser tests always muted.
- One branch per piece of work, one pull request; never push to `main` or `live` directly after the first import.

## Review focus

1. A player deletes their game with "Advanced save options" while signed in: a new game must start, not the account's old one
   coming back (Task 5).
2. The server or Triyap does not answer at start: the game opens within 3 seconds with the browser's own game (Task 5).
3. The player is on slot 3 when a sync happens: slot 3 is neither sent nor overwritten (Task 5).
4. The stored save is damaged: the original's error screen and "Export save" still work, and the damaged text is never sent
   (Task 5).
5. Someone holds "buy" or plays with autos for an hour: no burst of overlapping sounds (Task 6).

## Files

| File | Role |
|---|---|
| `Source_TS/Bridge.ts` | the only door between the game and our code |
| `src/client/main.ts` | start: one tab, account, then the game |
| `src/client/lib/{storage,aside,cloud.svelte}.ts` | browser storage, games set aside, sync |
| `src/client/lib/sound.ts` | sounds |
| `src/client/ui/*.svelte` | account panel, choice between two games, mute button, credits |
| `src/client/theme.css` | our colours and type |
| `src/shared/{save,cloud}.ts` | reading a save, deciding between two |
| `src/server/*.ts` | pages, sign-in, games |
| `scripts/{build,dev,original,fake-triyap,e2e-server}.ts` | tools |
| `test/`, `e2e/` | unit and browser tests |

---

### Task 1: Import, build, credit

**Files:** create `package.json`, `tsconfig.app.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`,
`scripts/build.ts`, `src/client/main.ts`, `src/client/ui/Credits.svelte`, `public/icon.svg`, `CHANGES.md`, `AGENTS.md`, `CLAUDE.md`
(`@AGENTS.md`), `test/build.test.ts`. Modify `index.html`, `README.md`, `.gitignore`, `Source_TS/Main.ts` (page title). Delete
`package-lock.json`, `.github/workflows/gh-pages-deploy.yml`, `.github/workflows/ci.yml`.

**Produces:** `pnpm build` → `dist/` with `index.html`, `Code.js` (stable name), `assets/` (hashed), `Used_art/`, `Fonts/`,
`Style*.css`, `LICENSE`, `icon.svg`, `last_build.txt`, `source.txt` (commit). `build(opts: { out: string; speed: boolean; sha: string }): Promise<void>`
in `scripts/build.ts`.

- [ ] **Step 1: history.** In `~/lab/small-bang`: `git init -b main`, `git remote add upstream https://github.com/awWhy/Fundamental`,
  `git fetch upstream`, `git reset --hard 7f76e97`. `docs/` is untracked and must survive: check it is still there. Then
  `git switch -c base` and commit `docs/`. Expected: `git log --oneline | wc -l` shows upstream's full history, more than 1.
- [ ] **Step 2: failing test** `test/build.test.ts`, which builds to a temporary folder with `sha: 'abc123'`:
  - every file listed above exists, and `LICENSE` equals the repository's byte for byte;
  - `index.html` contains `<title>Small Bang</title>`, `icon.svg`, `<script src="Code.js" type="module">`, and no `discord`;
  - `source.txt` is `abc123`; `last_build.txt` is a number in milliseconds;
  - with `speed: false`, no file of `dist` contains `speedBoost`; with `speed: true`, one does.
- [ ] **Step 3:** run `pnpm vitest run test/build.test.ts`. Expected: FAIL, `scripts/build.ts` not found.
- [ ] **Step 4: implement.** Vite builds only `src/client/main.ts`, with Svelte's styles injected, and defines `DEV_SPEED` and
  `BUILD_SHA`; the script copies the static folders and `index.html`. The original stylesheets keep their `<link>` ids, which the game
  changes while running. `main.ts` only imports `../../Source_TS/Main.ts` for now. `.gitignore` adds `dist`, `data`, `.original`,
  `test-results`, `.env`.
- [ ] **Step 5: speed panel.** Copy `COPY/Source_TS/SpeedBoost.ts` and the changes of `COPY/Source_TS/Stage.ts` (`git diff` there),
  each behind `if (DEV_SPEED)`, so that with `false` the code is exactly the original. The file is loaded by `src/client/main.ts` only.
- [ ] **Step 6: credit.** `Credits.svelte`, placed by `main.ts` at the end of the settings tab, with this copy: "Small Bang is a
  modified version of Fundamental by awWhy. It is not made or endorsed by its author." and the links "Original game"
  (`https://github.com/awWhy/Fundamental`), "Source of this version" (`https://github.com/triyap-studio/small-bang/tree/<sha>`),
  "Licence AGPL-3.0" (`/LICENSE`), "Report a problem" (our issues). Replace the original's Discord and issue links with ours. The
  same notice opens `README.md`, followed by how to run, test and deploy.
- [ ] **Step 7: icon.** `public/icon.svg`: the icon validated in the mockup. 96 × 96, corner radius 22, ink background, an amber disc
  of radius 10 in the centre, two arms 6 wide with round ends, bone and pale blue, following `r = 15 + 23t`, `angle = a + 4.1t` for
  `t` from 0 to 1, `a = 0.3` and `0.3 + π`.
- [ ] **Step 8:** `AGENTS.md`: the global constraints above, the commands, and "never merge your own pull request unless asked".
- [ ] **Step 9:** run `pnpm check && pnpm lint && pnpm test`. Expected: PASS. `check` covers `src`, `scripts`, `test`, `e2e`; `lint` is
  upstream's ESLint on `Source_TS`.
- [ ] **Step 10: commit** `feat: build Small Bang from Fundamental`.

### Task 2: Proof that it is exact

**Files:** create `scripts/original.ts`, `e2e/exact.spec.ts`, `e2e/helpers.ts`, `e2e/saves/stage{2,3,4,5,6}.txt`.

**Consumes:** `build()`. **Produces:** `original(): Promise<string>` (folder of the built upstream commit, cached in
`.original/<commit>`); in `helpers.ts`: `serve(folder): Promise<{ url, close }>`, `open(page, url, save?)`,
`saved(page): Promise<object>` (clicks Save, decodes `fundamentalSave`).

- [ ] **Step 1:** `original()` extracts the pinned commit with `git archive` and builds it with upstream's own esbuild command.
- [ ] **Step 2: the test.** Two pages, the original and ours, each with Playwright's clock installed at `2027-01-01T12:00:00Z` and
  `Math.random` replaced before loading by the same seeded generator. Both receive the same actions; then
  `expect(ours).toEqual(original)` on the whole saved object. One test for each:
  - `start of stage 1`: 10 minutes, buying every structure and upgrade available every 5 seconds;
  - `discharge`: until two goals are reached;
  - `time away`: save, close, move the clock 3 hours, open, accept;
  - `vaporization`, `rank`, `collapse`, `merge`, `nucleation`, `stage reset`: each from a prepared save, then 2 minutes;
  - `challenge`: enter the Void, 1 minute, leave.
- [ ] **Step 3: prepared saves** are made with the original only, in developer mode, and committed with a line in `e2e/saves/README.md`
  saying how each was made.
- [ ] **Step 4: does it notice?** Change one price in our `Player.ts` (`firstCost` of Particles), rebuild, run. Expected: FAIL naming
  the field. Undo, run again. Expected: PASS.
- [ ] **Step 5: commit** `test: play the original and ours side by side`.

### Task 3: Reading a save, and deciding between two

**Files:** create `src/shared/save.ts`, `src/shared/cloud.ts`, `test/shared/save.test.ts`, `test/shared/cloud.test.ts`.

**Produces:**
```ts
// save.ts: `text` is exactly what the game stores (base64 of JSON)
export const LARGEST_SAVE = 65_536;
export interface Save { text: string; updated: number; started: number; online: number; stage: number; progress: number; untouched: boolean }
export function readSave(text: string): Save | null;
export function movedTo(text: string, at: number): string;      // same game, last played at `at`
export function summary(save: Save): { stage: string; progress: number; played: number };   // played in seconds
// cloud.ts: Kept, Push, Link and decide() as in GOO, with `state: State` replaced by `text: string`
export function decide(local: Save | null, link: Link | null, who: string, kept: Kept | null, deleted: boolean):
  'send' | 'keep' | 'take' | 'fresh' | 'choose';
```

- [ ] **Step 1: failing tests for `readSave`.** A new game from the original is read, with `untouched: true`; one bought Particle
  gives `false`. Null for: empty text, not base64, not JSON, an array, no `inflation`, `time.updated` not finite, a version not
  matching `/^v0\.\d+\.\d+$/`, text longer than `LARGEST_SAVE`. `movedTo` changes `time.updated` only. Stage names come from the
  original: Microworld, Submerged, Accretion, Interstellar, Intergalactic, Abyss.
- [ ] **Step 2: failing tests for `decide`.** Port GOO's `test/shared/cloud.test.ts`, then add: with `deleted: true` and a link to the
  same account, the answer is `send`, whatever `kept` holds; with another account, `deleted` changes nothing.
- [ ] **Step 3:** run both. Expected: FAIL. Implement. Expected: PASS.
- [ ] **Step 4: commit** `feat: read a save and decide between two`.

### Task 4: The server

**Files:** create `src/server/{index,server,accounts,db,pass,identity,limits,address,static}.ts`,
`scripts/{dev,fake-triyap,e2e-server}.ts`, `test/server/{helpers,accounts.test,games.test}.ts`.

**Consumes:** `readSave`, `Kept`, `Push`. **Produces:** the routes of GOO (`/api/version`, `/api/me`, `GET` and `PUT /api/game`,
`/auth/login`, `/auth/return`, `/auth/logout`, `/auth/forget`); `createServer(opts)`; `pnpm dev`, `pnpm start`.

- [ ] **Step 1: port the tests** of GOO's `test/server/`, with these values: game `small-bang`, path `/play/small-bang`, cookies
  `bang.session` and `bang.go.*`, database `bang.db`, default port 8793. Run. Expected: FAIL.
- [ ] **Step 2: port the files**, with these differences only:
  - `games.state_json` becomes `games.save TEXT`, kept as received, never rewritten;
  - a push is refused with 400 when `readSave` returns null, and 413 when the request exceeds 70,000 bytes;
  - `static.ts` also knows `.ttf` (`font/ttf`) and `.txt` (`text/plain; charset=utf-8`), and serves `LICENSE` as text.
- [ ] **Step 3: added tests.** A save comes back identical, character for character. A save of 65,536 bytes passes, 65,537 does not. A
  pass made for `goo-to-zoo` is refused. `Used_art/Brown%20dwarf.png` is served, `/../package.json` is not. An error prints
  neither the save nor the cookie.
- [ ] **Step 4:** run `pnpm test`. Expected: PASS. `pnpm dev` runs the watched build with the speed panel, the server and the fake
  Triyap; open it and sign in once.
- [ ] **Step 5: commit** `feat: a server that keeps the games`.

### Task 5: A game that follows the player

**Files:** create `Source_TS/Bridge.ts`, `src/client/lib/{storage,aside,cloud.svelte}.ts`,
`src/client/ui/{Account,Choose,Described,Elsewhere}.svelte`, `test/client/cloud.test.ts`, `e2e/account.spec.ts`. Modify
`src/client/main.ts`, `Source_TS/Main.ts` (`saveGame`, and the "delete" and "clear" options).

**Consumes:** Tasks 3 and 4. **Produces:**
```ts
// Bridge.ts
export const bridge: { save(): void; stop(): void; deleted(): void };   // set by Main.ts, except `deleted`, set by main.ts
// cloud.svelte.ts: class Cloud as in GOO, same public methods, working on `text`
```

**How it starts** (`main.ts`): one tab only (lock `smallbang.tab`) → `cloud.open()`, 3 seconds at most → if the account's game
wins, write it to `fundamentalSave` → `await import('../../Source_TS/Main.ts')` → place our panels. Once the game runs, changing
game means `bridge.stop()`, write, reload the page: `stop` pauses it, which also stops it from saving over the new one.

**Storage keys:** `fundamentalSave` (slot 0, the only one synced), `smallbang.cloud`, `smallbang.checked`, `smallbang.aside`,
`smallbang.deleted`.

- [ ] **Step 1: port GOO's `test/client/cloud.test.ts`** to texts. Add:
  - changes are found by comparing `fundamentalSave` with the last text sent, so slots 1 to 9 never trigger a push;
  - `take` stores `movedTo(text, now - ago)`; a game set aside and resumed is stored with `movedTo(text, now)`;
  - a text that `readSave` refuses is never pushed and never replaced without being kept in `smallbang.aside`;
  - on leaving, a push of 60,000 bytes or more goes without `keepalive`, which browsers refuse beyond 64 KB;
  - with `smallbang.deleted` set, the new game is pushed, the account's is set aside, and the mark is removed once the push arrived.
  Run. Expected: FAIL. Implement. Expected: PASS.
- [ ] **Step 2: hooks in `Main.ts`.** `bridge.save` is `saveGame(false, true)`, `bridge.stop` is `pauseGame()`. In the "delete" and
  "clear" options, call `bridge.deleted()` just before the reload: only when slot 0 was erased, and after `localStorage.clear()`.
- [ ] **Step 3: panels.** `Account.svelte` at the top of the settings tab, with GOO's copy. `Choose.svelte` covers the page until the
  player chose, and shows stage, progress, time played and last save for each game. Too large a save shows: "This game is too large to
  be kept online. It stays in this browser: export it now and then." All values are written as text, never as HTML.
- [ ] **Step 4: browser tests** in `e2e/account.spec.ts`, with the fake Triyap:
  - play as a guest, sign in, open a second browser context, sign in: the same game is there;
  - both contexts play, then both sync: the choice appears, and the refused game can be resumed;
  - delete the game while signed in: a new game starts, and a reload keeps it (review focus 1);
  - the server never answers `/api/me`: the game opens in under 4 seconds (2);
  - playing on slot 3: `GET /api/game` still returns slot 0's game, and slot 3 is unchanged after a sync (3);
  - a damaged `fundamentalSave`: the original's "Export save" button shows and nothing is pushed (4);
  - a file name of `<img src=x onerror=alert(1)>` in a synced save is shown as text and no dialog opens;
  - time away: closed 1 hour on one device, opened on the other, the offer is 1 hour, and it is not offered again on the first.
- [ ] **Step 5:** run `pnpm check && pnpm test && pnpm e2e`. Expected: PASS, `exact.spec.ts` included.
- [ ] **Step 6: commit** `feat: a game that follows the player`.

### Task 6: Sound

**Files:** create `src/client/lib/sound.ts`, `src/client/ui/Mute.svelte`, `test/client/sound.test.ts`. Modify `Source_TS/Bridge.ts`,
`Source_TS/Stage.ts`, `Source_TS/Special.ts` (`checkProgress`).

**Produces:**
```ts
export type Moment = 'made' | 'upgrade' | 'unlock' | 'refused' | 'discharge' | 'vaporization' | 'rank' | 'collapse'
  | 'galaxy' | 'merge' | 'nucleation' | 'stage' | 'universe' | 'end';
// Bridge.ts
export function tell(moment: Moment): void;                    // does nothing when nobody listens
export function listen(heard: (moment: Moment) => void): void;
// sound.ts
export class Sound { constructor(deps: { box: Box; now(): number; hidden(): boolean; context(): AudioContext });
  on: boolean; volume: number; play(moment: Moment): void }
```

- [ ] **Step 1: failing tests** with a fake `AudioContext` that counts the sounds started: nothing before the first tap or key; 100
  `made` in 100 ms give at most 2 sounds, and never more than 8 sounds of any kind in one second (review focus 5); nothing when `on`
  is false or the page is hidden; `on` and `volume` come back from `smallbang.sound`, starting at true and 0.5.
- [ ] **Step 2: implement** with oscillators and filtered noise, no files. Every sound lasts under 0.4 s, except `stage`, `universe`
  and `end`, up to 2 s. Noise comes from `crypto`, not `Math.random`.
- [ ] **Step 3: `tell` in `Stage.ts`**, one line at each place where the original announces a player's own action to screen readers
  (`SRMain`), outside the `SRSettings` condition and inside the "not auto" one. `refused` in `buyBuilding`, when a player's purchase
  finds too little to pay. `unlock` in `checkProgress`, when progress rises. Nothing while time away is computed.
- [ ] **Step 4:** `Mute.svelte`: a button always visible, at least 44 px, `aria-pressed`, label "Sound". A volume slider in the settings.
- [ ] **Step 5:** run everything. Expected: PASS, and `exact.spec.ts` proves that `tell` changed nothing.
- [ ] **Step 6: commit** `feat: sounds`.

### Task 7: Our colours and type

**Files:** create `src/client/theme.css`. Modify `Source_TS/Special.ts` (`setTheme`), `Style.css` (the same variables, `@font-face`),
`index.html` (order of the stylesheets).

- [ ] **Step 1: `setTheme`.** Base values: background ink, window plate, button `#182335`, button border `#3a4a60`, text bone,
  `--building-afford` and `--tab-active` amber with ink text. Each stage keeps one accent, used for borders and its own name: 1
  `#7fd6e8`, 2 `#5fa8ff`, 3 `#b9a58c`, 4 `#ffb347`, 5 `#c79bff`, 6 `#8a93ad`. The themes "Light" and "Quantum" are left as they are.
- [ ] **Step 2: type.** Familjen Grotesk from `@fontsource/familjen-grotesk`, for text and numbers, with tabular figures.
- [ ] **Step 3: contrast.** A browser test reads the computed colours of text and buttons on each stage's theme: at least 4.5 to 1.
- [ ] **Step 4: look at it.** Screenshots of every tab at 1280 × 800 and 360 × 780, for stages 1 to 6 from the prepared saves. No text
  is cut, nothing overlaps, the page never scrolls sideways. Show stage 1 and stage 4 to the user.
- [ ] **Step 5: commit** `feat: our colours and type`.

### Task 8: Review, then online

**Files:** create `Dockerfile`, `.dockerignore`, `deploy/{compose.yaml,pull.sh,small-bang-pull.service,small-bang-pull.timer}`,
`.github/workflows/deploy.yml`. In `~/lab/triyap`, on its own branch: `src/shared/games.ts`, and the privacy page if it names the games.

**Consumes:** the tunnel already running in `~/stacks/small-bang` on `bamboo-docker`; skill `homelab`.

- [ ] **Step 1: port GOO's deployment files** with our names. `pull.sh` reads `https://github.com/triyap-studio/small-bang.git`, no key
  needed. `compose.yaml` adds the service `bang` to the existing tunnel, locked down like `goo`, 256 MB, no port. The image needs the
  commit for `source.txt`: pass it as a build argument.
- [ ] **Step 2: workflow.** As GOO's, with `fetch-depth: 0` for the exact test. Pull requests get `contents: read` and no secret; only a
  push to `main` moves `live`.
- [ ] **Step 3:** build the image here and play on it for a minute. Expected: `/api/version` answers.
- [ ] **Step 4: search the whole history for secrets** before publishing: our commits must hold no key, token, mail or server address.
- [ ] **Step 5: final review** of the branch by one opus subagent, since it touches sign-in and a database. Fix what it finds.
- [ ] **Step 6: publish.** Create `triyap-studio/small-bang`, **public**. Push `main` at the upstream commit, push `base`, open the
  pull request and link it. **Stop: the user merges, or says to.**
- [ ] **Step 7: server**, after the merge. Copy the files by hand into `~/stacks/small-bang`. In `.env`, keep `TUNNEL_TOKEN`, add
  `IMAGE_TAG=none` and the `PASS_PUBLIC_KEY` line of Goo to Zoo, copied on the server without being shown. `mkdir data`, owned by
  user 1000. Run `sh pull.sh`, start the timer, update `INVENTORY.md`.
- [ ] **Step 8: check the real address.** The page loads, `/api/version` is the merged commit, the Source link opens it, a purchase
  survives a reload.
- [ ] **Step 9: Triyap.** Add `'small-bang': { name: 'Small Bang', origin: 'https://smallbang.triyap.com' }` to `GAMES`, not to the
  visible list. Open the pull request and **stop for the user**: merging it updates triyap.com. Only after Step 8, because deleting an
  account calls every game of this list.
- [ ] **Step 10:** once merged, sign in on the real site from two browsers and find the same game. Tell the user what was checked and
  what was not.
