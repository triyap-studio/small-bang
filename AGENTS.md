# Small Bang: rules for agents

Fundamental by awWhy, shown differently. Design in `docs/superpowers/specs/`, plans in `docs/superpowers/plans/`.

- **If it changes what the player can do, when, or for how much, it is a bug.** `e2e/exact.spec.ts` compares us with the original.
- `Stage.ts`, `Reset.ts`, `Check.ts`, `Limit.ts` and `Player.ts` hold the rules: change them only for a hook that fits nowhere
  else. Every change under `Source_TS/` gets a dated line in `CHANGES.md`.
- Our code never calls `Math.random`: it would shift the numbers the game draws. Use `crypto.getRandomValues`.
- The screen reads the game and calls the same functions as the original buttons. The state changes first, the animation follows.
- `pnpm check && pnpm lint && pnpm test` before each commit, `pnpm e2e` before a pull request. Browser tests always muted.
- Browser tests are slow: only for what is critical (same rules as the original, a game never lost, no code run from a save). The rest goes in
  `test/`.
- One branch, one pull request. Never push to `main` or `live`, never `--force`, never merge your own pull request unless the user asks.
- This repository is public: no secret, mail or server address in it. No mail, save, pass or cookie in the logs.
- The server keeps of a player only their Triyap identifier, nickname and game.
- Never more than one flash a second. Reduced motion replaces movement and flashes by fades.
- Everything in English. Credit to awWhy and the link to the source stay reachable in the game: the licence asks for it.
