# Stage 3, the disc

Status: asked for on 2027-01-02, to be built without a mockup, like the first two. All choices here are mine. Follows
[the second screen](2027-01-01-stage-2-screen-design.md), whose rules all apply.

## Why

Accretion is still the original's page. It gets what Microworld and Submerged have: a scene that shows the game, and upgrades in plain
words in the same window.

**It fails, even if everything runs, when** a price, an effect, an unlock or a moment differs from Fundamental; when something the Upgrade
tab offers in this stage can no longer be reached; or when a line moves under the pointer and the wrong upgrade is bought.

## What one sees

A disc of dust in space, seen at an angle, turning around one body. The dust falls on the body, which grows.

| In the game | In the disc |
|---|---|
| Rank | what the body is: ocean world, a cluster of dust, meteoroid, asteroid, planet, Jovian planet |
| Mass | how large it is, between two Ranks |
| Cosmic dust | grains: the more were made, the more there are |
| Planetesimals | rocks on their own orbits |
| Protoplanets | small worlds, further apart |
| Satellites | moons around the small worlds, which they boost |
| Magma ocean, Atmosphere, Ring system | glowing cracks, a halo, rings on the body |
| A new Rank | everything falls in, then the larger body appears. The first one is different: the ocean world breaks into dust |

- **Over the disc:** Mass in large and what it gains a second. The footer no longer repeats it.
- **Rank**, over it too: its name and number, and a ring that fills up to the next one, by orders of magnitude. At the last Rank it
  fills up to the Mass the next stage asks for. Orange when the Rank can be taken.
- **Upgrades:** price in Mass. Groups: Upgrades, Rank, Researches, Automation, Owned. The first and third say "lost at each Rank", as long as
  there is a next one and it takes them back.
- "Stronger", not "×3 Mass": from the fifth Rank the game raises what dust makes to a power, so a price-tag number would be wrong.
- **Sounds:** grains, a rock, and a deep one for worlds and moons.

## Scope

**In:** Accretion outside true vacuum: its 13 upgrades (Hydrostatic equilibrium when the game allows it), 9 researches, 4 researches of
Rank, Auto Structures.

**Same moments as the original:** a line appears when its icon would, a structure when its row would. What the original still calls
"(Unknown)" is not named, and neither is the next Rank.

**Not shown:** the automatization researches, as in stages 1 and 2.

## How it behaves

- Stage 2's rules: the scene reads and never writes, `buyUpgrades` alone buys, no line moves under the pointer even when an automatic Rank
  takes upgrades back, a failure gives the original page back.
- Everything falls in at most once a second.
- Reduced motion: nothing turns or falls; what comes and goes fades.
- A slow device gets fewer grains.

## Checks

- **Unit tests:** wording, state and order of the lines; the body, the grains, a new Rank, limits, reduced motion.
- **Browser:** no new test. The comparison with the original passes unchanged; the existing phone test also looks at this stage.
- **By eye:** each Rank; 1280, 900 and 360 px; largest text; reduced motion; speed on a slowed processor.
