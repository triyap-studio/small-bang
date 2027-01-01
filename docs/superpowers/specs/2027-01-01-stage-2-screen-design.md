# Stage 2, the valley

Status: approved on 2027-01-01 on a playable mockup (throwaway; sample amounts, real prices and effects). "My call" marks what the user
has not confirmed. Follows [the first screen](2027-01-01-stage-1-screen-design.md) and
[its upgrades](2027-01-01-stage-1-upgrades-design.md), whose rules all apply.

## Why

Submerged is still the original's page: rows of text and icons without words. It gets what Microworld has: a scene that shows the game,
and upgrades in plain words in the same window.

**It fails, even if everything runs, when** a price, an effect, an unlock or a moment differs from Fundamental; when something the Upgrade
tab offers in this stage can no longer be reached; or when a line moves under the pointer and the wrong upgrade is bought.

## What one sees

One valley at night, seen from the side, empty at first. It fills up as the game does.

| In the game | In the valley |
|---|---|
| Drops | rain: the more were made, the thicker |
| Moles | small water molecules that leave the splashes for the counter |
| Puddles, Ponds, Lakes, Seas | hollows from left to right, each larger; they fill with how many were made |
| Stream, River | water running along the ground between the hollows |
| Clouds | clouds: one, then up to eight. The rain then falls from them |
| Vaporization | the water rises and the hollows empty, then the new clouds appear |

- **Over the valley:** Drops in large, what they gain a second, Moles, and Clouds once Vaporization is owned. The footer no longer repeats them.
- **Vaporization**, over it too: the Clouds one would get and how much stronger Puddles would be. Orange from twice as strong: under that,
  the original asks for a confirmation.
- **Structures:** Drops and Puddles first, which make things; Ponds, Lakes and Seas under them, which multiply Puddles, each saying by how much.
- **Upgrades**, beside or under a switch exactly as in stage 1. Their price is in Drops. Groups: Upgrades, Clouds, Researches, Automation, Owned.
  Once Vaporization is owned, the first group says "lost at each Vaporization".
- **Sounds (my call):** a drop, a puddle, and a deeper one for ponds, lakes and seas.

## Scope

**In:** Submerged outside true vacuum: its 8 upgrades (Tsunami when the game allows it), 6 researches, 3 researches of Clouds, Auto Structures.

**Same moments as the original:** a line appears when its icon would, a structure when its row would.

**Not shown:** the automatization researches, as in stage 1: none can be bought here outside true vacuum.

## Approaches

| | For | Against |
|---|---|---|
| **A. One frame, a scene for each stage** (picked, my call) | the canvas, the loop, the list and its rules are written once; the next stages fit in | the first stage's code moves a little |
| B. A second chamber beside the first | nothing moves | two loops and two lists to keep the same |

## How it behaves

- All of stage 1's rules: the scene reads and never writes; `buyUpgrades` alone buys; a failure gives the original page back.
- **New here, upgrades can be lost**, even by auto Vaporization: while the pointer may be on the list, no line changes group, height or
  title, whether it was just bought or just lost.
- Reduced motion: no rain, no rising water; levels and clouds change by fading.
- A slow device gets less rain.

## Checks

- **Unit tests:** wording, state and order of the lines; levels of the hollows; rain, Vaporization, limits, reduced motion.
- **Browser:** no new test. The comparison with the original passes unchanged; the existing phone test also looks at this stage.
- **By eye:** start, first puddles, first Clouds, late; 1280, 900 and 360 px; largest text; reduced motion; speed on a slowed processor.

## Left to the builder

File layout, exact wording within the mockup, spacing.
