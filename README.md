# Small Bang

*Start with three quarks. End with everything.*

Small Bang is a modified version of [Fundamental](https://github.com/awWhy/Fundamental) by awWhy. It is not made or endorsed by
its author. The rules, texts and numbers are Fundamental's; what changes is how they are shown, plus sound and an optional
[Triyap](https://triyap.com) account. [`CHANGES.md`](CHANGES.md) lists every change made to the original files.

Licence: [AGPL-3.0](LICENSE), like the original. Play the original [here](https://awwhy.github.io/Fundamental/).

## Run

Node 24 and pnpm.

```sh
pnpm install
pnpm dev        # http://localhost:8793, with a speed panel and a stand-in for triyap.com where any nickname signs in
```

```sh
pnpm check && pnpm lint && pnpm test
pnpm e2e        # in a browser; the first time: pnpm exec playwright install chromium
```

`pnpm e2e` also plays the original and this game side by side and compares them: it needs the full Git history.

## Where things are

- `Source_TS/`, `index.html`, `Style*.css`, `Used_art/`: Fundamental.
- `src/`: ours. It talks to the game only through `Source_TS/Bridge.ts`.
- [`docs/superpowers/specs/`](docs/superpowers/specs/): the design. Rules for agents: [`AGENTS.md`](AGENTS.md).
