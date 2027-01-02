# Changes made to Fundamental

Small Bang starts from commit `7f76e9740a8b9982a0c0c917d0b0d7cda21e5445` of <https://github.com/awWhy/Fundamental> (v0.3.0). The complete
history is kept in this repository: `git diff 7f76e97 -- Source_TS index.html Style.css` shows every line.

No change may alter the game: `e2e/exact.spec.ts` compares it with the original.

## 2027-01-01

- `index.html`: name, icon and description; the script is a module; links to our issues instead of the original's Discord and issues.
- `Source_TS/Main.ts`: title of the page.
- `Source_TS/Speed.ts` (new) and `Source_TS/Stage.ts` (`timeUpdate`): speed panel, in development builds only.
- `Source_TS/Bridge.ts` (new) and `Source_TS/Main.ts` (`saveGame`, `bridge`, the "Delete", "Clear" and "Slot" options, "Delete save" on the error screen): lets our code save the game,
  stop it before another one is loaded, and know that the player deleted it.
- `Source_TS/Stage.ts` (next to each announcement for screen readers, and in `buyBuilding` when a purchase is refused) and
  `Source_TS/Special.ts` (`progressUp`): one `tell(…)` each, for sounds.
- `Source_TS/Special.ts` (`setTheme`) and `index.html` (one more stylesheet, `public/theme.css`): our colours and type. "Quantum" keeps its own colours.
- `Source_TS/Bridge.ts` and `Source_TS/Update.ts` (`visualUpdate`), `index.html` (one more stylesheet, `public/chamber.css`): tells our code when
  the screen was refreshed, for the animated chamber of Microworld.
- `Source_TS/Bridge.ts` and `Source_TS/Hotkeys.ts` (`changeTab`): the tab keys skip the Upgrade tab in Microworld, where its content is beside the chamber.
- Removed: `package-lock.json` and the original's GitHub workflows, replaced by ours.

## 2027-01-02

- `index.html`: one more stylesheet, `public/phone.css`, for the bar at the bottom of narrow screens.
- `Source_TS/Main.ts` and `Source_TS/Update.ts`: show Strangeness upgrade names beside their original controls, put mobile stage navigation above the list, and give the empty upgrade details a prompt.
- `Source_TS/Main.ts` and `Source_TS/Update.ts`: show Inflation names beside their original controls, give the empty details a prompt, and report when Loadouts is expanded.
- `Source_TS/Main.ts`, `Source_TS/Special.ts` and `Source_TS/Update.ts`: use named buttons for Challenges, expose the selected challenge and reward category, and let the existing reward categories respond to clicks.
