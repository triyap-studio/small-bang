# Prepared saves

Made by the original game, never by ours, with `node scripts/make-saves.ts` (add names to make only some).
Each one is a new game with a few values changed, loaded in the original, then played there for a while buying everything.
`RECIPES` in that script holds the exact values and times.

| Save | What it is for |
| --- | --- |
| `new` | A game that just started, untouched, for the unit tests |
| `stage1` | Microworld, ready for a Stage reset |
| `stage2` | Submerged, ready for Vaporization |
| `stage3` | Accretion, ready for the next Rank |
| `stage4` | Interstellar, ready for Collapse |
| `stage5` | Intergalactic with 22 Galaxies, ready for the first Merge |
| `stage6` | Abyss, ready for Nucleation |
| `vacuum` | True vacuum: every stage at once, and the Void open |
