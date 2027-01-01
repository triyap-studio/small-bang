# Small Bang

Status: approved by the user on 2027-01-01, with sound added and the reuse of Goo to Zoo's account code accepted.

"My call" marks a decision made by the agent that the user has not confirmed. Everything else was decided by the user or is
a fact read in the code.

## Why

The user loves the gameplay of [Fundamental](https://github.com/awWhy/Fundamental) by awWhy, and misses pictures and
animation in it. Small Bang is that same game, shown differently. Goo to Zoo stays a separate game with its own rules.

**The rule that settles everything:** if it changes what the player can do, when, or for how much, it is a bug. If it changes
how that looks, it is the job.

*Start with three quarks. End with everything.*

**It works when** a Fundamental player finds every rule where they expect it, and someone who never played understands what
makes what by looking at the screen.

**It fails, even if everything runs, when:**
- a number, a price, an unlock or a timer differs from Fundamental;
- it is a table of numbers with a background behind it;
- it can be mistaken for Goo to Zoo;
- a player loses a game without being asked.

## First version

- The whole of Fundamental, playable from start to end.
- Triyap accounts: a game that follows the player from one device to another. Playing without an account still works.
- Sound.
- The new look for stage 1, Microworld. The other stages use simple panels in the same colours until their turn comes.
- Online at `https://smallbang.triyap.com`, source public.

**Later, one at a time:** the look of Submerged, Accretion, Interstellar, Intergalactic, Abyss, then the screens that come with
them (strangeness, inflation, challenges).

**Out:** rule changes, balance changes, new content, leaderboards, multiplayer, ads, shop, other languages, music (my call: the
user asked for sound; a soundtrack is to discuss later).

## Approaches

**How to get the exact gameplay**

| | For | Against |
|---|---|---|
| **A. Start from Fundamental's code** (chosen by the user) | exact by construction, can follow its updates | AGPL: our source must be public, with credit |
| B. Rewrite the rules | private code possible | months of small differences; texts and number tables could not be copied |

**How to replace the display** (my call)

| | For | Against |
|---|---|---|
| **1. Stage by stage, over the original page** (picked) | the whole game is playable from day one; upstream updates stay easy to merge | two kinds of screen live together for a while |
| 2. Remove the original page, write a new one in one go | one clean interface | nothing playable for a long time; every screen must be redone before the first release |

## How it is built

### The rules stay as they are

- The project keeps Fundamental's full Git history and an `upstream` remote. It starts from commit `7f76e97` (2026-12-01,
  version v0.3.0).
- Rule files: `Stage.ts`, `Reset.ts`, `Check.ts`, `Limit.ts`, `Player.ts`. They change only when a hook cannot be added
  elsewhere, and each change is listed in `CHANGES.md` with its date.
- Names, descriptions and numbers stay Fundamental's. The licence allows it and "exact" requires it.
- Secrets and seasonal events stay too.
- An upstream update is merged by hand, in its own pull request, after the comparison test below passes against the new
  version.

### The new screens sit on top

- The original page keeps running. When a stage has its new look, its screen covers the original panels of that stage.
- A new screen **reads** the game's state and calls **the same functions** as the original buttons (`buyBuilding`,
  `dischargeResetUser`, …). It never computes a price, a gain or a condition itself.
- The state changes first, the animation follows. An animation never delays or changes a result.
- Svelte for the interface, PixiJS for the animated world, as in the user's other games (my call).
- While time away is being computed, the world stops drawing and shows only the progress.
- Everything the original offers stays reachable: hotkeys, buying amounts, autos, confirmations, save slots, export and
  import, stats, history, screen reader support.

### Proof that it is exact

A test plays the original and Small Bang side by side, with the same clock and the same random numbers, through the same list
of actions, then compares the two saved games field by field. Any difference fails.

- Runs: the start of stage 1, a discharge, time away, each reset, a challenge entered and left, and one run from a prepared
  save for each later stage.
- The original is built from the pinned upstream commit, never from our copy.
- It runs on every pull request. Nothing goes online when it fails.

### Speed panel

The ×1 to ×1000 panel from the local copy is added for development only. It is absent from the public build, and a test
checks that.

## Look

Validated by the user on the mockup of 2027-01-01.

- **Source:** bubble-chamber photographs, where real particles leave curling tracks. The spiral starts as a particle's track
  and ends as a galaxy.
- **Colours:** ink `#070b12`, plate `#101824`, bone `#e9e4d4`, amber `#ffb347` for what can be done now, pale blue `#7fd6e8`.
- **Type:** Familjen Grotesk, served by us.
- **Icon:** an amber point with two spiral arms, one bone, one pale blue. Readable at 16 px.
- **Never:** faces, jelly, thick cartoon outlines.

### Stage 1, Microworld

```
┌────────────────────────────────────────────┐
│ 1,482                       (◔ Discharge ) │
│ quarks, +310 a second        129 of 1,000  │
│      @      .o.      @                     │
│   .o.    @      o=o=o       .o.            │  the world
│ Particles      Atoms          Molecules    │
│ 194 (24 made)  31 (9 made)    3 (3 made)   │
│ [Make: 940 q.] [Make: 120 p.] [66 atoms]   │
└────────────────────────────────────────────┘
```

| In the game | What one sees |
|---|---|
| Particles | white points drawing spiral tracks; each finished track leaves quarks |
| Atoms | an amber core with orbiting electrons, throwing out particles |
| Molecules | atoms joined by amber bonds, letting atoms go |
| Energy | a charge that builds up across the chamber |
| Discharge | the charge runs through the chamber, every track clears, a faint one stays for each goal reached |
| Upgrades and researches | a panel in the same style, with what each one changes |

- Thousands of structures are shown by a limited number of bodies that grow richer with quantity; the exact number is always
  written.
- "True vacuum", reached much later, changes stage 1 (new structures, shared resets). In the first version it keeps the simple
  panels (my call).
- **Comfort:** usable by keyboard; nothing said by colour alone; the system's reduced-motion setting replaces movement and
  flashes by fades; never more than one flash a second.
- **Phone and computer**, from 360 px wide. Target: 60 images a second on a mid-range phone.

## Sound

Asked for by the user; Fundamental has none. The details are my call.

- **Character:** a quiet laboratory. Soft ticks like a particle counter, glassy tones, a low hum. Made by code, no sound files.
- **Every stage, from the first release:** making a structure, buying an upgrade, something new unlocked, each kind of reset,
  an action refused.
- **Stage 1, with its new look:** tracks tick, atoms ring, the hum rises with the energy, the discharge cracks then falls silent.
- **Only what the player does, and rare moments, make a sound.** Autos stay silent, and repeated purchases merge into one
  sound, so a fast game never becomes noise.
- On after the first tap or key, as browsers require. A mute button always visible, and a volume in the settings, both
  remembered on the device. Silent while the page is hidden and while time away is computed.
- Sound carries no information that the screen does not show. It never delays or changes the game.

## Accounts and saves

Same principle as Goo to Zoo: play first, sign in when you like.

- **Without an account:** nothing reaches the server. Fundamental's ten save slots and its export file work as before.
- **Signing in:** the player goes to triyap.com and comes back with a signed pass valid for one minute. The server checks it
  alone, without reaching the Internet. Game id: `small-bang`.
- **Which game follows the account:** slot 0. Slots 1 to 9 stay in the browser (my call).
- **One tab at a time** (my call): two tabs would overwrite each other's game.
- **Deleting one's game** with Fundamental's own option starts a new one on the account too; the old one is kept 30 days in
  this browser.
- **When it is sent:** every minute when something changed, and when leaving the page. Playing never waits for the server.
- **Signing in with a game already here:** if the account has none, this one goes up. If both exist, the player chooses, with
  the current stage, the progress
  number, the time played and the last save shown for each. The other is kept 30 days in this browser.
- **Two devices:** each save on the server has a number. One that continues an old number is refused, and the same choice is
  offered. Nothing is ever overwritten silently.
- **Time away on another device:** counted from when the game was last played, by the server's measure, and given to
  Fundamental's own offline rules. Nothing is counted twice.
- **What is sent:** Fundamental's save, unchanged, so an exported file also works in the original game while versions match.
  Measured: about 4 KB for a new game; estimated at 22 KB for a very advanced one. The server refuses more than 64 KB, and
  the player is then told that the game stays in this browser.
- **Before loading,** the server checks the size and general shape only. Text coming from a save is always shown as text,
  never as page code.
- **Settings** (hotkeys, number format, theme) stay on each device (my call).
- **Triyap down:** one keeps playing; the save leaves later.
- **Kept on the server:** Triyap identifier, nickname, game, dates, sessions. Never the mail. Deleting the Triyap account erases
  everything; copies of the database disappear within 30 days. No save, pass or cookie in the logs.
- **Cheating:** there is no leaderboard, so the server trusts the save.

**Goo to Zoo's account code is reused.** That repository is private; the copied files become public under the AGPL. They hold
no secret: keys and tokens live only on the server. Approving this design approves that.

## Licence and credit

- Licence AGPL-3.0, Fundamental's `LICENSE` and history kept.
- In the game, always reachable: "Based on Fundamental by awWhy", a link to the original, and a **Source** link to the exact
  version being played.
- `README.md` says it is a modified version, not made or endorsed by awWhy. `CHANGES.md` says what changed and when.
- Fundamental's Discord links are replaced by our own issue tracker, so its author does not receive our bugs.
- Its images are used until ours replace them; the icon and name are ours from the start.

## Going online

- Public repository `triyap-studio/small-bang`. English everywhere, like the original (my call).
- Same path as Goo to Zoo: GitHub tests `main`, moves the `live` branch, and the home server builds it. If the new version
  does not answer, it goes back to the previous one.
- The tunnel already exists and `smallbang.triyap.com` points to `http://bang:8793`. The game's service joins the stack
  `~/stacks/small-bang`, cut off from the Internet and the local network, no open port.
- Outside contributions: their tests run on GitHub's machines with read-only rights, never on the home server. Only the
  studio can move `main` or `live`.
- On triyap.com: an entry in `src/shared/games.ts` and `src/client/games.ts`, and a 16:9 picture. The game is listed only after
  the user has played the online version and agreed.

## Order of work

1. **Base:** repository, licence, credit, name, icon, comparison test.
2. **Accounts:** server, sign-in, saves that follow the player.
3. **Online, unlisted:** the full game with simple panels in the new colours and the common sounds.
4. **Stage 1:** the new screen, its animations and its own sounds.
5. **Listed on triyap.com**, after the user's agreement.
6. Stages 2 to 6, each with its own mockup first.

Accounts come before the new look because the user asked to start with them.

## Tests

- **Exact:** the side-by-side comparison above.
- **Accounts:** sign-in, refused or reused pass, two devices in conflict, save too large or malformed, account deleted,
  Triyap down.
- **Saves:** an export from Fundamental v0.3.0 loads; the ten slots do not mix; time away is not counted twice.
- **Browser:** first structure, first discharge, leave and come back, on a computer and a phone, by keyboard, with reduced
  motion.
- **Sound:** autos and time away make none, mute is remembered; browser tests always run muted.
- **Public build:** no speed panel; the Source link leads to the running version.

## Good to know

- A quick web search found no game named "Small Bang". It is not a trademark check.
- Players can open Fundamental's developer mode, as in the original. Without a leaderboard it harms nobody.

## Left to the builder

File layout, database schema, exact animations and sounds within the look above, wording of account messages, build tool.
