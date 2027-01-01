# Stage 1, upgrades beside the chamber

Status: approved on 2027-01-01 on a playable mockup (throwaway, deleted since; sample growth, real prices): layout A. "My call" marks what the
user has not confirmed. Completes [the animated screen](2027-01-01-stage-1-screen-design.md), whose rules all apply.

## Why

The user wants upgrades in the same window as the first screen, easier to understand and nicer to use. Today each one is an icon
that says nothing until pointed at, on another tab than the structures that pay for it.

**It fails, even if everything runs, when** a price, an effect or an unlock differs from Fundamental; when something the Upgrade tab
offers in this stage can no longer be reached; or when a line moves under the pointer and the wrong upgrade is bought.

## What one sees

- **Beside the chamber** on a wide screen: a panel as tall as the chamber and its structures, with its own scrolling.
- **Under it on a narrow screen:** a switch, *Structures* and *Upgrades*, with the number of upgrades one can buy now. The chamber and
  Discharge stay above.
- **At the top:** the Energy one has, "Buy all ready", and one sentence on where Energy comes from.
- **One line for each upgrade:** a small drawing of what it improves, its effect in plain words, its name, and a button with the price.

| State | What the line shows |
|---|---|
| Can be bought | orange button, "Buy" |
| Too expensive | how much Energy is missing, and a bar that fills |
| Locked by the game | what it needs: "Needs an atom first" |
| Has levels | one small mark for each level |
| Owned | goes to a folded "Owned" section at the end |

- Real numbers where the game gives them: "1.55 → 6.20 a second". An upgrade that does nothing alone says so: "Works once you own Tritium".
- Pressing a line opens it: the game's own full description, with its live numbers.
- Pointing at a line outlines the structure it improves. Buying makes the matching bodies in the chamber swell.
- A line just bought stays in place, marked as owned, until the pointer leaves the list, the player presses elsewhere or changes view.

## Scope

**In:** Microworld outside "true vacuum": its 8 upgrades, 6 researches and Auto Structures.

**Same moments as the original:** the panel appears when the Upgrade tab would: 12 particles made, which gives just enough Energy for Electrons. Electrons, Protons, Neutrons and Superposition show from
then on, Protons and Neutrons locked until there is an atom or a molecule. The rest shows once Superposition is owned.

**The Upgrade tab** has no button in this stage, and the tab keys skip it. It comes back in all other stages and in true vacuum, and
stays here late in the game when it also holds the Elements.

**Still there:** "Create all", "Hover to create" and "Max create" (shown when the original shows them), buying again while the button is
held, hotkeys, the footer shortcut, auto options, screen reader announcements.

**Not shown (my call):** the three automatization researches. None can be bought in this stage outside true vacuum; they stay in the
Upgrade tab of the stages where they can.

## Approaches

**Where** (the user picked A)

| | For | Against |
|---|---|---|
| **A. Beside, always visible** (picked) | Energy, price and effect in one look | the chamber has less room on a small laptop |
| B. Under, with a switch | the chamber stays wide | hides one or the other; kept for narrow screens, where nothing else fits |

**How** (my call)

| | For | Against |
|---|---|---|
| **1. Our own list, buying through the game's own `buyUpgrades`** (picked) | free wording and layout; price, unlock and effect stay the game's; works with its phone mode | hold, hover and max options are wired again |
| 2. The original's icons moved and restyled | nothing wired again | one icon and a number cannot become a readable line; its phone mode cannot buy by a press |

## How it behaves

- Our code reads the game and calls only what the original's buttons call. It never changes Energy, levels or unlocks itself, and works
  out no price: a button always shows the price of the next level.
- With "Max create" on and two levels or more affordable, the button says "Buy max".
- When the game no longer spends Energy on upgrades (a later bonus), the sentence at the top says so.
- Nothing moves while the pointer may be on the list, whoever buys: lines keep their height, and on a narrow screen the page follows the
  button just pressed.
- If the panel fails, it disappears and the Upgrade tab's button comes back. The chamber is not affected.
- Usable by keyboard and with a screen reader; every button at least 44 px high; readable from 360 px wide and with the largest text
  size; no movement of its own with reduced motion.

## Checks

- **Unit tests:** state and wording of every line, order and folding, which layout fits, swelling in the chamber.
- **Browser:** no new test. The comparison with the original passes unchanged; the existing phone test also opens the upgrades and buys one.
- **By eye:** first upgrades, after Superposition, late, at 1280, 900 and 360 px, largest text, phone mode, reduced motion.

## Left to the builder

File layout, exact wording of the effects within the approved mockup, spacing.
