# Stage 4, the sky

Status: asked for on 2027-01-02, to be built like the third. All choices here are mine. Follows
[the third screen](2027-01-02-stage-3-screen-design.md), whose rules all apply.

**It fails, even if everything runs, when** a price, an effect, an unlock or a moment differs from Fundamental; when something the Upgrade
tab offers in this stage can no longer be reached; or when a line moves under the pointer and the wrong upgrade is bought.

## What one sees

A nebula, empty at first. Stars light up in it as they are made.

| In the game | In the sky |
|---|---|
| Brown dwarfs, Main sequence, Red supergiants, Blue hypergiants | small embers, yellow stars, large red ones, bright blue ones |
| Stardust | grains that leave the stars for the counter |
| Red giants, Neutron stars, Black holes (after a Collapse) | what stays: a red giant, or a white dwarf in its shell once researched; a pulsar with its beams; a dark disc with a bright ring |
| Collapse | every star falls in on itself, the large ones leave a ring, then what remains appears |

- **Over the sky:** Stardust in large, what all stars make a second, and Solar mass. The footer no longer repeats them.
- **Collapse**, over it too: how much stronger stars would be after it. Orange from twice as strong, when it can be done: it takes researches back.
- **Remnants** keep their place over the structures, with their names in words.
- **Upgrades:** price in Stardust. Groups: Upgrades, Elements, Special researches, Researches, Automation, Owned.
  A line closed by Solar mass says how much it needs. An Element that waits for the next Collapse says so.
- **The periodic table stays:** the Upgrade tab keeps its button once there are Elements, as it already did. They can be bought from both.
- **Sounds:** an ember, a star, and a deep one for the giants.

## Scope

**In:** Interstellar outside true vacuum: its upgrades, Elements, researches, special researches, Auto Structures.

**Same moments as the original:** a line appears when its icon would, including the Elements, of which only the next three are shown.
What an Element does stays a secret until it was made once.
The next kind of star is not named before it is there.

**Not shown:** the automatization researches, as before.

## How it behaves

- Stage 3's rules: the scene reads and never writes, `buyUpgrades` alone buys, no line moves under the pointer, a failure gives the original page back.
- Collapse is shown at most once a second. No flash: stars shrink, rings fade.
- Reduced motion: nothing moves or twinkles; stars and remnants fade.

## Checks

As for stage 3: unit tests for the lines and the sky, no new browser test (the phone test also looks at this stage), pictures by eye.
