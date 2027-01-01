# Stage 1, animated screen

Status: waiting for the user's approval. The look and the movement were approved on the playable mockup of 2027-01-01
(`2027-01-01-stage-1-mockup.html`, throwaway code, sample numbers). "My call" marks what the user has not confirmed.

Completes [the main design](2027-01-01-small-bang-design.md), whose rules all apply.

## Why

The user loves Fundamental's gameplay and misses pictures and animation in it. Someone who never played should understand
what makes what by looking at the chamber.

**It fails, even if everything runs, when** a number, price or unlock differs from Fundamental; when something the original
offers can no longer be reached; or when the movement gets in the way of playing.

## What one sees

| In the game | In the chamber |
|---|---|
| Particles | points drawing curling tracks; at the end of each, three quarks fly to the counter |
| Atoms | up to 7 amber cores that throw out particles, with more electrons as more are made |
| Molecules | up to 3, from three joined atoms to rings |
| Making one | its body swells, a ring opens, a few tracks leave it |
| Energy | a glow from both sides, as full as energy is close to the next goal |
| Discharge | lightning crosses the chamber, the tracks clear; a faint golden spiral stays for each goal reached |

- Above the chamber's top edge: quarks and their rate on the left, Discharge on the right. Below: one tile for each structure.
- At the very start there is only the counter and Particles. Atoms, Molecules, energy and Discharge appear exactly when the
  original shows them.
- The exact numbers are always written. At most 7 atoms and 3 molecules are drawn, 4 and 2 on a phone.
- Automatic discharges show a faint sweep instead of lightning, and never more than one a second (my call): late in the game
  they can follow each other quickly.

## Scope

**In:** the Structures panel of Microworld, its sounds.

**Unchanged:** the Upgrade, Settings and other tabs; the other stages; "true vacuum", which keeps the simple panel (my call).

**Still there, around the chamber:** auto buttons, "Make all" and its amount, the stage reset, the extra information lines,
confirmations, hotkeys, footer shortcuts, screen reader support.

## Approaches

**The controls**

| | For | Against |
|---|---|---|
| **1. Keep the original's own buttons and numbers, arranged around the chamber by style** (picked, my call) | exact by construction; hotkeys, autos, confirmations and screen readers keep working | the wording stays the original's: "Need: 130 Quarks", not the mockup's "Make for 130 quarks" |
| 2. New buttons over a hidden original | free wording and layout | every option must be written again, and can drift from the rules |

**The drawing**

| | For | Against |
|---|---|---|
| **1. The browser's own 2D canvas** (picked, my call) | no library to download; the mockup already holds 60 images a second on a Mac with it | later stages may need more |
| 2. PixiJS, as the main design said | faster with thousands of objects | a large library for about a hundred objects |

## How it behaves

- The chamber only **reads** the game: amounts, energy, next goal, goals reached. It never writes, and never calls
  `Math.random`.
- The state changes first. A discharge is noticed by comparing two readings, so that manual and automatic ones are both seen.
- It stops completely when it is not on screen: other tab, other stage, hidden page, paused game, time away being computed.
  Coming back never replays what was missed.
- **Reduced motion** (the system's setting): tracks fade in and out whole, nothing flies or swells, lightning becomes a soft
  fade.
- Never more than one flash a second.
- If the device cannot follow, fewer tracks are drawn. Nothing else changes.
- If drawing fails, the chamber disappears and the panel stays playable.

## Sound

- Making a particle ticks; an atom rings; a molecule is a lower chord. Discharge cracks, then falls silent.
- Making something also lets a low hum be heard for a moment, higher as the charge grows. It does not last: a constant hum
  would tire, and only what the player does makes a sound (my call).
- Autos stay silent. The mute button and the volume cover all of it.

## Checks

- **Unit tests:** what is drawn for given amounts, discharge noticed once, nothing drawn when hidden, limits on bodies and
  flashes, no write to the game.
- **Browser:** no new test. The existing comparison with the original must pass unchanged, and the existing phone test also
  opens stage 1.
- **By eye:** start, first discharge, late game, at 1280 and 360 px, with reduced motion. Speed measured with the processor
  slowed four times, as a stand-in for a phone; a real phone is for the user to confirm.

## Left to the builder

File layout, exact curves and timings within the approved mockup, sound recipes.
