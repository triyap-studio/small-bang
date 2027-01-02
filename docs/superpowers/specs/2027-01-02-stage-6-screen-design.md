# Stage 6, the abyss

Status: asked for on 2027-01-02, to be built like the fifth. All choices here are mine. Follows
[the fifth screen](2027-01-02-stage-5-screen-design.md), whose rules all apply.

**It fails, even if everything runs, when** a price, an effect, an unlock or a moment differs from Fundamental; when something the Upgrade
tab offers in this stage can no longer be reached; or when a line moves under the pointer and the wrong upgrade is bought.

## In true vacuum too

Abyss is reached in true vacuum first, and only later outside it. So this scene shows in both. In true vacuum the five other stages keep
the original page: they work on one another there, and their lines would not be true. The Upgrade tab keeps its button in true vacuum.

## What one sees

| In the game | In the abyss |
|---|---|
| Dark matter | threads of a web, more with each power of ten |
| Universes | glass bubbles with a sky inside |
| Dark planets | black discs with a thin lit edge |
| Dark energy | specks that everything pushes outward |
| Dark fluid | a tide that rises from below |
| Multiverses | vast, faint bubbles far behind |
| Nucleation | planets sink into one place, then the wall of a new bubble crosses the picture |

- **Over it:** Dark matter in large, what Universes make a second and whether the softcap slows it, then Dark energy and Dark fluid
  once they exist. The footer no longer repeats them.
- **Nucleation**, over it too once unlocked: the boost after it. Orange from ×1.1, where the original stops warning that it is too small.
- **Structures:** Dark planets say that they delay the softcap. Universes and Multiverses get tiles like the others.
- **Upgrades:** Dark matter pays, except for the special researches, which Dark energy pays: both are on top of the list, and the titles say it.
- **Reset automatization** is for sale only in this stage: it is on the list.
- **Sound:** a Dark planet. Nucleation and a Universe had theirs.

## How it behaves

- Stage 5's rules: the scene reads and never writes, `buyUpgrades` alone buys, no line moves under the pointer, a failure gives the original page back.
- Nucleation shows at most once every three seconds: an auto can do many. No flash.
- Reduced motion: nothing moves; all fades.

## Checks

As for stage 5: unit tests for the lines and the world, no new browser test (the phone test also looks at this stage), pictures by eye.
