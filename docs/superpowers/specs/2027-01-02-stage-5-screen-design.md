# Stage 5, the deep field

Status: asked for on 2027-01-02, to be built like the fourth. All choices here are mine. Follows
[the fourth screen](2027-01-02-stage-4-screen-design.md), whose rules all apply.

**It fails, even if everything runs, when** a price, an effect, an unlock or a moment differs from Fundamental; when something the Upgrade
tab offers in this stage can no longer be reached; or when a line moves under the pointer and the wrong upgrade is bought.

## What one sees

Deep space, with the stars of Interstellar as points: the more stars, the more points.

| In the game | In the field |
|---|---|
| Stars | points |
| Nebulas | coloured clouds that stars leave |
| Star clusters | round swarms |
| Galaxies | turning spirals |
| A new Galaxy | clouds, swarms and stars spiral into one place, and it lights up there |
| Merge that keeps the vacuum | Galaxies lean towards each other, then settle |

- **Over it:** Stardust in large, what stars make a second, Stars and Solar mass. The footer no longer repeats them.
- **Merge**, over it too once unlocked: how many Galaxies it still needs to change the Vacuum, orange the first time it can;
  or the boost after it when it only brings Galaxies together.
- **Upgrades:** price in Stardust. A Galaxy takes most of them back, so the titles and the line above the list say so.
- **Sounds:** a cloud and a swarm. A Galaxy and a Merge had theirs.

## Scope

**In:** Intergalactic outside true vacuum: its upgrades, researches, Auto Structures.

**Same moments as the original:** a line appears when its icon would. On a first visit there is almost nothing: as in the original.

**Not shown:** what costs more than a number holds (1e9000, never reached outside true vacuum), and the Elements. Both stay in the
Upgrade tab, which keeps its button once there are Elements.

## How it behaves

- Stage 4's rules: the scene reads and never writes, `buyUpgrades` alone buys, no line moves under the pointer, a failure gives the original page back.
- A Galaxy is shown at most once a second. No flash. Changing the Vacuum leaves the scene: the original page takes over.
- Reduced motion: nothing moves or turns; all fades.

## Checks

As for stage 4: unit tests for the lines and the field, no new browser test (the phone test also looks at this stage), pictures by eye.
