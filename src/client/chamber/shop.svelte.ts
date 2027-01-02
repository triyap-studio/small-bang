import { checkUpgrade } from '../../../Source_TS/Check.ts';
import Overlimit from '../../../Source_TS/Limit.ts';
import { effectsCache, global, player } from '../../../Source_TS/Player.ts';
import { buyUpgrades, calculateBuildingsCost, calculateEffects, logAny } from '../../../Source_TS/Stage.ts';
import { format } from '../../../Source_TS/Update.ts';
import { darkHint, darkLines, darkTitles } from './darkUpgrades.ts';
import { byThemselves } from './disc.ts';
import { dustHint, dustLines, dustTitles, type DustInVacuum } from './dustUpgrades.ts';
import { galaxyHint, galaxyLines, galaxyTitles } from './galaxyUpgrades.ts';
import { isSecret, starHint, starLines, starTitles, type StarsInVacuum } from './starUpgrades.ts';
import { arrange, hint, lines, owned, revealed, TITLES, type Affects, type Group, type Item, type Line, type Pair, type Titles } from './upgrades.ts';
import { vacuumHint, vacuumLines, vacuumTitles } from './vacuumUpgrades.ts';
import { waterHint, waterLines, waterTitles, type InVacuum } from './waterUpgrades.ts';

/** What the list shows of a stage, all read at once. */
interface Seen {
  stage: 1 | 2 | 3 | 4 | 5 | 6;
  /** What pays for it. */
  money: number;
  /** How the game writes it. */
  has: string;
  currency: 'Energy' | 'Drops' | 'Mass' | 'Stardust' | 'Dark matter';
  /** A second money, for some of the lines. */
  also?: { has: string; currency: string };
  hint: string;
  titles: Titles;
  lines: Line[];
  /** Particles, atoms and molecules come after Preons and Quarks. */
  later?: boolean;
}
type Stage = Seen['stage'];

/** Now, and after an upgrade that multiplies it. */
function twice(amount: Overlimit, by: number, padding: boolean): [string, string] {
  return [format(amount, { padding }), format(new Overlimit(amount).multiply(by), { padding })];
}
const producing = (structure: number): Overlimit => new Overlimit(global.buildingsInfo.producing[1]![structure]!).multiply(global.inflationInfo.globalSpeed);
const making = (structure: number): [string, string] => twice(producing(structure), 4, true);

function items(stage: Stage): Item[] {
  const upgrades = global.upgradesInfo[stage]!;
  const level = player.ASR[stage]!;
  const open = (kind: Item['kind'], index: number): boolean => checkUpgrade(index, stage, kind);
  const levels = (kind: 'researches' | 'researchesExtra'): Item[] => {
    const info = global[`${kind}Info`][stage]!;
    return info.name.slice(0, info.maxActive).map((name, index): Item => ({
      kind, index, name, level: player[kind][stage]![index]!, max: info.max[index]!, cost: Number(info.cost[index]), scaling: Number(info.scaling[index]), open: open(kind, index),
    }));
  };
  return [
    ...upgrades.name.slice(0, upgrades.maxActive).map((name, index): Item =>
      ({ kind: 'upgrades', index, name, level: player.upgrades[stage]![index]!, max: 1, cost: Number(upgrades.cost[index]), scaling: 0, open: open('upgrades', index) })),
    ...levels('researches'),
    ...levels('researchesExtra'),
    { kind: 'ASR', index: 0, name: global.ASRInfo.name, level, max: global.ASRInfo.max[stage]!, cost: global.ASRInfo.costRange[stage]![level] ?? 0, scaling: 0, open: open('ASR', 0) },
  ];
}
/** What Auto Structures would make next. */
const auto = (stage: Stage): string | null => player.ASR[stage]! < global.ASRInfo.max[stage]! ? global.buildingsInfo.name[stage]![player.ASR[stage]! + 1] ?? null : null;
const isMax = (): boolean => player.toggles.max[0] !== global.hotkeys.shift;

function readMicroworld(): Seen {
  if (player.inflation.vacuum) return readVacuum();
  const { energy } = player.discharge;
  const facts = {
    energy,
    free: player.strangeness[1]![4]! >= 2,
    max: isMax(),
    superposition: player.upgrades[1]![5] === 1,
    items: items(1),
    numbers: {
      particle: twice(calculateBuildingsCost(1, 1), 1 / 8, false),
      atoms: making(2),
      molecules: making(3),
      deuterium: format(calculateEffects.S1Upgrade7()),
      tritium: format(calculateEffects.S1Research2()),
      auto: auto(1),
    },
  };
  return { stage: 1, money: energy, has: format(energy), currency: 'Energy', hint: hint(facts), titles: TITLES, lines: lines(facts) };
}

/** For sale in Microworld only. Its price skips what Strangeness already gives, as `buyUpgrades` counts it. */
function elementAutomatization(): Item {
  const { name, costRange, max } = global.researchesAutoInfo;
  const level = player.researchesAuto[1]!;
  const at = Math.max(level - (player.strangeness[4]![6]! >= 1 ? 1 : 0), 0);
  return { kind: 'researchesAuto', index: 1, name: name[1]!, level, max: max[1]!, cost: costRange[1]![at] ?? 0, scaling: 0, open: checkUpgrade(1, 1, 'researchesAuto') };
}
/** Microworld in true vacuum: it starts from Preons, and opens the other stages. */
function readVacuum(): Seen {
  const { energy } = player.discharge;
  const { rank } = player.accretion;
  const { total } = global.dischargeInfo;
  const price = (structure: number, by: number): [string, string] => twice(calculateBuildingsCost(structure, 1), 1 / by, false);
  const facts = {
    energy, rank,
    // As `buyUpgrades` decides it.
    free: (player.challenges.supervoid[3]! >= 5 || rank >= 6) && player.strangeness[1]![9]! >= 1,
    max: isMax(),
    superposition: player.upgrades[1]![5] === 1,
    accretion: player.researchesExtra[1]![2]!,
    fission: player.strangeness[5]![10]! >= 1,
    items: [...items(1), elementAutomatization()],
    numbers: {
      particles: twice(producing(3), 8, true),
      atoms: twice(producing(4), 6, true),
      molecules: making(5),
      particle: price(3, 16), electrons: price(4, 8), strong: price(4, 16),
      deuterium: format(calculateEffects.S1Upgrade7()),
      tritium: format(calculateEffects.S1Research2()),
      formula: grown(1, 'researchesExtra', 1, (level) => logAny(2, calculateEffects.S1Extra1(level))),
      preons: grown(1, 'researchesExtra', 3, (level) => calculateEffects.effectiveEnergy() ** calculateEffects.S1Extra3(level)),
      impulse: format(calculateEffects.S1Extra4() ** total, { padding: true }),
      decay: grown(1, 'researchesExtra', 5, (level) => calculateEffects.S1Extra4(level) ** total),
      auto: auto(1),
    },
  };
  return { stage: 1, money: energy, has: format(energy), currency: 'Energy', hint: vacuumHint(facts), titles: vacuumTitles, lines: vacuumLines(facts), later: true };
}

/** A boost now, and with one more level if there is one. `counts`: the level that works now, which a Vaporization can lower for a while. */
function grown(stage: 1 | 2 | 3 | 4 | 5 | 6, kind: 'researches' | 'researchesExtra', index: number, boost: (level: number) => number, { counts = player[kind][stage]![index]!, padding = true } = {}): [string, string | null] {
  const level = player[kind][stage]![index]!;
  const write = (at: number): string => format(boost(at), { padding });
  return [write(counts), level < global[`${kind}Info`][stage]!.max[index]! ? write(level + 1) : null];
}
/** One level of it is for sale in each of three stages of true vacuum: here it is a line of one level. */
function upgradeAutomatization(stage: 2 | 3 | 4 | 5): Item {
  const { name, costRange, autoStage } = global.researchesAutoInfo;
  const at = autoStage[0]!.indexOf(stage === 5 ? 4 : stage);
  return { kind: 'researchesAuto', index: 0, name: name[0]!, level: player.researchesAuto[0]! > at ? 1 : 0, max: 1, cost: Number(costRange[0]![at]), scaling: 0, open: checkUpgrade(0, stage, 'researchesAuto') };
}
const isAutomatic = (): boolean => player.researchesExtra[1]![2]! >= 2;

/** What Submerged has only in true vacuum. */
function readOceans(): InVacuum {
  const [natural, , , accretion, jeans] = player.researchesExtra[2]!;
  const late = player.strangeness[5]![10]!;
  // As `stage4Cache` uses them: only once their upgrade is owned.
  const tension = player.upgrades[2]![3] === 1 ? calculateEffects.S2Upgrade3() : 1;
  const stress = player.upgrades[2]![4] === 1 ? calculateEffects.S2Upgrade4() : 1;
  const lent = (level: number): number => (level < 1 ? 1 : tension * stress ** ((Math.min(level, 3) - 1) / 2));
  const share = player.strangeness[2]![4]! >= 2 ? 0.4 : 4;
  return {
    tide: player.buildings[2][6].trueTotal.moreThan(0) && player.strangeness[2]![8]! >= 3,
    megatsunami: player.buildings[2][5].trueTotal.moreThan(0) && late >= 2 && player.tree[1]![5]! >= 3,
    accretion: player.accretion.rank >= 6,
    jeans: player.accretion.rank >= 7 && late >= 2,
    automatic: isAutomatic(),
    spared: player.tree[1]![5]! >= 4,
    levels: [accretion!, jeans!],
    oceans: format(player.buildings[2][6].true),
    moreSeas: format(player.buildings[2][5].current),
    clouds: player.tree[1]![5]! < 2 ? null : grown(2, 'researchesExtra', 0, (level) => (level + 3) * level / share, { counts: natural!, padding: false }),
    stars: grown(2, 'researchesExtra', 3, lent),
    nebulas: grown(2, 'researchesExtra', 4, lent),
  };
}
function readSubmerged(): Seen {
  const structures = player.buildings[2];
  const [, , , , more, moreLakes, moreSeas] = player.researches[2]!;
  const added = (structure: 3 | 4 | 5, each: number): string => format(new Overlimit(structures[structure].current).multiply(each));
  // Inside the Void, as in the original's own descriptions.
  const weaker = player.challenges.active === 0 && player.toggles.supervoid;
  const drops = structures[1].current.toNumber();
  const { vacuum } = player.inflation;
  // Before the first Puddle, the whole level of Rain Clouds works.
  const raining = structures[2].true < 1 ? player.researchesExtra[2]![1]! : global.vaporizationInfo.S2Extra1;
  const facts = {
    drops,
    max: isMax(),
    vaporization: player.upgrades[2]![2] === 1,
    seen: ([1, 2, 3, 4, 5] as const).map((i) => structures[i].trueTotal.moreThan(0)),
    tsunami: player.strangeness[2]![2]! >= 3,
    vacuum: vacuum ? readOceans() : null,
    items: vacuum ? [...items(2), upgradeAutomatization(2)] : items(2),
    numbers: {
      moles: format(weaker ? 2 : 3),
      puddles: format(weaker ? 1.6 : 2),
      drop: format(vacuum ? 1.02 : 1.04),
      spread: format(calculateEffects.S2Upgrade1(), { padding: true }),
      tension: grown(2, 'researches', 2, (level) => calculateEffects.S2Upgrade3(calculateEffects.S2Upgrade3_power(level))),
      stress: grown(2, 'researches', 3, (level) => calculateEffects.S2Upgrade4(calculateEffects.S2Upgrade4_power(level))),
      rain: grown(2, 'researchesExtra', 1, (level) => calculateEffects.S2Extra1(level), { counts: raining }),
      storm: format(calculateEffects.S2Extra2(calculateEffects.S2Extra1(raining), 1), { padding: true }),
      ponds: added(3, 1 + more!), lakes: added(4, 1 + moreLakes!), seas: added(5, 1 + moreSeas!),
      morePonds: added(3, 1), moreLakes: added(4, 1),
      auto: auto(2),
    },
  };
  return { stage: 2, money: drops, has: format(drops), currency: 'Drops', hint: waterHint(facts), titles: waterTitles(facts), lines: waterLines(facts) };
}

/** The game does not name a structure before its upgrade. Its own description knows when. */
const autoKnown = (next: string | null): string | null | undefined => next !== null && !global.ASRInfo.effectText().includes(`make ${next} `) ? undefined : next;
/** What Accretion has only in true vacuum. */
function readVacuumDust(): DustInVacuum {
  const { rank } = player.accretion;
  const late = player.strangeness[5]![10]! >= 3;
  return {
    gravity: rank >= 7 && late,
    submersion: rank >= 3 && isAutomatic(),
    armor: rank >= 6 && late,
    automatic: isAutomatic(),
    collapse: rank >= 6,
    vaporized: player.challenges.active === 0 && player.tree[1]![5]! < 4,
    unlimited: player.researchesExtra[3]![5]! >= 1,
    clusters: format(calculateEffects.S3Upgrade13(), { padding: true }),
    puddles: grown(3, 'researchesExtra', 4, (level) => calculateEffects.S3Extra4(level)),
    limit: format(calculateEffects.dustHardcap()),
    delay: format(calculateEffects.dustDelay(), { padding: true }),
  };
}
function readAccretion(): Seen {
  const structures = player.buildings[3];
  const upgrades = player.upgrades[3]!;
  const mass = structures[0].current.toNumber();
  const { rank } = player.accretion;
  const { vacuum } = player.inflation;
  const satellites = Number(global.buildingsInfo.producing[3]![4]);
  const each = global.buildingsInfo.increaseStart[3]![4]!;
  const facts = {
    mass, rank,
    max: isMax(),
    loses: rank < global.accretionInfo.maxRank && !byThemselves(),
    planetesimal: structures[2].trueTotal.moreThan(0),
    field: upgrades[4] === 1,
    equilibrium: player.strangeness[3]![2]! >= 3,
    vacuum: vacuum ? readVacuumDust() : null,
    items: vacuum ? [...items(3), upgradeAutomatization(3)] : items(3),
    numbers: {
      dust: grown(3, 'researches', 1, (level) => calculateEffects.S3Upgrade0() + (level - player.researches[3]![1]!) / 100, { padding: false }),
      planetesimal: grown(3, 'researches', 4, (level) => calculateEffects.S3Upgrade3() + (level - player.researches[3]![4]!) / 200, { padding: false }),
      protoplanet: format(1.02),
      gas: grown(3, 'researchesExtra', 3, (level) => calculateEffects.S3Upgrade1(calculateEffects.S3Upgrade1_power(level))),
      magma: grown(3, 'researches', 7, (level) => 2 * 1.5 ** level, { padding: false }),
      pebbles: grown(3, 'researches', 8, (level) => 8 * 2 ** level, { padding: false }),
      gravity: grown(3, 'researches', 6, (level) => calculateEffects.S3Research6(level)),
      rank: grown(3, 'researchesExtra', 1, (level) => calculateEffects.S3Extra1(level) ** global.accretionInfo.effective),
      boost: format(1.11),
      higher: rank < global.accretionInfo.maxRank,
      satellitePrice: [format(each / 2), format(each)] as [string, string],
      satellites: [format(satellites, { padding: true }), upgrades[12] === 1 ? null : format(satellites * (1.14 / 1.1) ** structures[4].true, { padding: true })] as [string, string | null],
      auto: autoKnown(auto(3)),
    },
  };
  return { stage: 3, money: mass, has: format(mass), currency: 'Mass', hint: dustHint(facts), titles: dustTitles(facts), lines: dustLines(facts) };
}

/** What a number holds. Beyond it, late in the game, what is for sale stays in the original's own tab only. */
const isHeld = ({ cost }: Item): boolean => Number.isFinite(cost);
/** Only true vacuum goes that far, and keeps that tab. */
const elsewhere = (dust: number): string => (player.inflation.vacuum && dust >= 1e300 ? ` What costs over ${format(1e308)} is in the Upgrade tab.` : '');
/** The heaviest Element ever made, since the vacuum is what it is. */
const heaviest = (): number => player.progress.element[player.inflation.vacuum ? 0 : 1]!;
/** What Interstellar has only in true vacuum. */
function readVacuumStars(): StarsInVacuum {
  const [, neutron, hole] = player.collapse.stars;
  const galaxy = player.researchesExtra[5]![0]! >= 1;
  const milestone = player.strangeness[4]![9]!;
  const late = player.strangeness[5]![10]! >= 4 && player.tree[1]![7]! >= 3;
  return {
    capture: late,
    inner: (galaxy || hole > 0) && milestone >= 3,
    quark: (galaxy || neutron > 0) && milestone >= 2,
    white: (galaxy || hole > 0) && late,
    automatic: isAutomatic(),
    intergalactic: player.strangeness[5]![3]! >= 1,
    quasi: player.tree[1]![9]! >= 1 || player.challenges.active !== 0,
    bought: player.researchesAuto[0]!,
    spared: player.tree[1]![5]! >= 4,
    ranked: player.challenges.active === 0,
    holes: format(effectsCache.star[2], { padding: true }),
  };
}
function readInterstellar(): Seen {
  const { mass, stars } = player.collapse;
  const { unlockB, unlockU, unlockR } = global.collapseInfo;
  const { elementsInfo } = global;
  const stardust = player.buildings[4][0].current;
  const dust = stardust.toNumber();
  const { vacuum } = player.inflation;
  const galaxy = player.researchesExtra[5]![0]! >= 1;
  const nova = player.researchesExtra[4]![0]!;
  const upgrades = player.upgrades[4]!;
  const all = vacuum ? [...items(4), upgradeAutomatization(4)] : items(4);
  // The original changes this name only when its own description is open.
  all.find(({ kind }) => kind === 'researchesExtra')!.name = ['Nova', 'Supernova', 'Hypernova'][Math.min(nova, 2)]!;
  // In the order the game checks them: the Solar mass first.
  const needs: Record<string, string> = {};
  for (const { kind, index, open } of all) {
    const heavy = kind === 'upgrades' ? unlockU[index] : kind === 'researches' ? unlockR[index] : undefined;
    if (!open && heavy !== undefined && !galaxy && mass < heavy) needs[`${kind}${index}`] = `Needs ${format(heavy)} Solar mass`;
  }
  const first = (index: number): string => `Needs ${global.upgradesInfo[4]!.name[index]}`;
  needs.upgrades2 ??= first(1);
  needs.upgrades3 ??= upgrades[2] === 1 ? 'Needs a Neutron star' : first(2);
  needs.upgrades4 ??= first(3);
  needs.upgrades5 ??= first(4);
  for (let index = 1; index < elementsInfo.name.length; index++) {
    const level = player.elements[index]!;
    all.push({
      kind: 'elements', index, name: elementsInfo.name[index]!, level: level > 0 ? 1 : 0, max: 1, cost: Number(elementsInfo.cost[index]), scaling: 0,
      open: checkUpgrade(index, 4, 'elements'), waits: level > 0 && level < 1,
    });
  }
  const next = unlockB[Math.min(nova + 2, 4)]!;
  const planets = calculateEffects.S4Research0();
  const facts = {
    dust,
    max: isMax(),
    // From the third level of that milestone all of it comes by itself and resets nothing.
    loses: upgrades[0] === 1 && player.strangeness[4]![4]! < 3,
    remnants: stars.map((count) => galaxy || count > 0) as [boolean, boolean, boolean],
    opened: player.strangeness[4]![2]!,
    nucleosynthesis: player.strangeness[4]![9]! >= 1,
    heaviest: heaviest(),
    needs,
    vacuum: vacuum ? readVacuumStars() : null,
    items: all.filter(isHeld),
    numbers: {
      planets: grown(4, 'researches', 0, (level) => planets * calculateEffects.S4Research0_base() ** (level - player.researches[4]![0]!)),
      each: grown(4, 'researches', 1, (level) => calculateEffects.S4Research1(level), { padding: false }),
      burst: grown(4, 'researches', 4, (level) => calculateEffects.S4Research4(false, level)),
      transfer: format(calculateEffects.S4Extra1()),
      nova: nova >= global.researchesExtraInfo[4]!.max[0]! ? null : galaxy || mass >= next ? '' : format(next),
      carbon: format(calculateEffects.element6()),
      beryllium: format(1.4),
      chromium: format(calculateEffects.element24(), { padding: true }),
      auto: autoKnown(auto(4)),
    },
  };
  return { stage: 4, money: dust, has: format(stardust), currency: 'Stardust', hint: starHint(facts) + elsewhere(dust), titles: starTitles(facts), lines: starLines(facts) };
}

function readIntergalactic(): Seen {
  const stardust = player.buildings[4][0].current;
  const dust = stardust.toNumber();
  const upgrades = player.upgrades[5]!;
  const [makes, boosts, , , formation] = player.researches[5]!;
  const stars = global.buildingsInfo.name[4]!;
  const { max } = global.researchesInfo[5]!;
  const { milestones } = player;
  const { vacuum } = player.inflation;
  const last = vacuum ? 5 : 4;
  // What one Galaxy multiplies by, with Quasar or without: as `stage5Cache` works it out.
  const base = (vacuum ? 2 + (player.tree[0][4]! >= 1 ? global.milestonesInfo[5]!.reward[1]! : 0) : 6) + calculateEffects.S5Upgrade2();
  // Before that, the original shows nothing Universes open.
  const open = player.progress.main >= 19 && (vacuum ? player.accretion.rank >= 7 : player.tree[1]![9]! >= 1);
  const [, groups, , , clusters] = player.researchesExtra[5]!;
  const facts = {
    dust,
    max: isMax(),
    opened: [vacuum || milestones[2]![0]! >= 7, vacuum || milestones[3]![0]! >= 7, vacuum || milestones[4]![1]! >= 8] as [boolean, boolean, boolean],
    galaxies: player.researchesExtra[5]![0]! >= 1,
    merge: vacuum ? player.accretion.rank >= 7 : milestones[5]![1]! >= 8,
    universes: open ? player.verses[0].true[vacuum ? 0 : 1]! : -1,
    stable: player.challenges.active !== 1,
    results: [groups!, clusters!] as [number, number],
    vacuum: vacuum ? { automatic: isAutomatic(), bought: player.researchesAuto[0]! } : null,
    bound: vacuum ? player.challenges.active !== 0 : player.strangeness[5]![3]! >= 1,
    items: [...items(5), ...(vacuum ? [upgradeAutomatization(5)] : [])].filter(isHeld),
    numbers: {
      nebulas: format(calculateEffects.S5Upgrade0()),
      clusters: format(calculateEffects.S5Upgrade1()),
      galaxy: [format(base), upgrades[2] === 1 ? null : format(base + calculateEffects.S5Upgrade2(false, 1))] as Pair,
      burst: format(1000 * 10 ** formation!),
      explosion: format(100 * 10 ** formation!),
      swarms: grown(5, 'researches', 2, calculateEffects.S5Research2_3),
      clouds: grown(5, 'researches', 3, calculateEffects.S5Research2_3),
      group: grown(5, 'researchesExtra', 5, (level) => 50 - calculateEffects.S5Extra5(level), { padding: false }),
      dominant: grown(5, 'researchesExtra', 2, (level) => calculateEffects.S5Extra2(level), { counts: global.mergeInfo.S5Extra2 }),
      merges: format(calculateEffects.mergeMaxResets()),
      makes: makes! >= max[0]! ? null : stars[Math.min(makes! + 2, last)]!,
      boosts: boosts! >= max[1]! ? null : stars[Math.max(last - 1 - boosts!, 1)]!,
      auto: autoKnown(auto(5)),
    },
  };
  return { stage: 5, money: dust, has: format(stardust), currency: 'Stardust', hint: galaxyHint(facts) + elsewhere(dust), titles: galaxyTitles(facts), lines: galaxyLines(facts) };
}

/** For sale in Abyss only. Its price skips what Strangeness already gives, as `buyUpgrades` counts it. */
function resetAutomatization(): Item {
  const { name, costRange, max } = global.researchesAutoInfo;
  const level = player.researchesAuto[2]!;
  const skipped = [1, 2, 3, 4].filter((stage) => player.strangeness[stage]![4]! >= 1).length;
  const at = Math.max(level - skipped + (player.inflation.vacuum ? 1 : 0), 0);
  return { kind: 'researchesAuto', index: 2, name: name[2]!, level, max: max[2]!, cost: costRange[2]![at] ?? 0, scaling: 0, open: checkUpgrade(2, 6, 'researchesAuto') };
}
function readAbyss(): Seen {
  const matter = player.buildings[6][0].current;
  const { energy } = player.darkness;
  const [aggregation] = player.researches[6]!;
  const nucleation = player.upgrades[6]![0] === 1;
  const reset = resetAutomatization();
  // As the game counts it: how many levels multiply by 3.
  const strong = (player.challenges.active === 0 ? 2 : 6) + player.researchesExtra[6]![0]!;
  const unlocks = nucleation ? undefined : [6, 10, 12, 20].find((level) => level > aggregation!);
  const facts = {
    matter: matter.toNumber(), energy, nucleation,
    max: isMax(),
    darkness: player.strangeness[6]![3]! >= 1,
    resets: player.progress.main >= 19,
    vacuum: player.inflation.vacuum,
    items: [...items(6), reset],
    numbers: {
      makes: format(aggregation! < strong ? 3 : 2),
      strong: format(strong),
      unlocks: unlocks === undefined ? null : format(unlocks),
      speed: format(1.1),
      later: grown(6, 'researches', 1, (level) => 1 + level, { padding: false }),
      planets: grown(6, 'researches', 2, (level) => 1 + level / 100, { padding: false }),
      energies: grown(6, 'researches', 3, (level) => 1 + level, { padding: false }),
      delay: grown(6, 'researchesExtra', 2, (level) => calculateEffects.effectiveDarkEnergy() ** (level / 5)),
      universes: grown(6, 'researchesExtra', 3, (level) => calculateEffects.darkSoftcap(true) ** (level / 40)),
      power: grown(6, 'researchesExtra', 4, (level) => (4 + level) / 20, { padding: false }),
      galaxies: format(global.mergeInfo.score / 1e4 + 1),
      // The game's own description names it.
      reset: reset.level >= reset.max ? null : /auto (\w+)/.exec(global.researchesAutoInfo.effectText[2]!())?.[1] ?? null,
    },
  };
  return {
    stage: 6, money: facts.matter, has: format(matter), currency: 'Dark matter', ...(nucleation && { also: { has: format(energy), currency: 'Dark energy' } }),
    hint: darkHint(facts), titles: darkTitles(facts), lines: darkLines(facts),
  };
}
const READ: Record<number, () => Seen> = { 2: readSubmerged, 3: readAccretion, 4: readInterstellar, 5: readIntergalactic, 6: readAbyss };
const read = (): Seen => (READ[player.stage.active] ?? readMicroworld)();

const names = (lines: Line[]): Set<string> => new Set(lines.map(({ id }) => id));

/** The upgrades of the stage on screen, bought only through the game's own function. */
export class Shop {
  seen = $state.raw(read());
  /** Where the money comes from. It waits for the pointer too: a longer one would push the lines down. */
  hint = $state(this.seen.hint);
  /** So do the titles. */
  #titles = $state.raw(this.seen.titles);
  /** The pointer may be on the list: no line may move. */
  busy = false;
  /** The lines under "Owned": those that are, unless one was bought or lost while the pointer may be on the list. */
  #away = $state.raw<ReadonlySet<string>>(owned(this.seen.lines));
  /** The lines that are there. New ones wait too, unless the player just unlocked them from the list. */
  #known = $state.raw<ReadonlySet<string>>(names(this.seen.lines));
  /** What a narrow screen shows. */
  view = $state<'structures' | 'upgrades'>('structures');
  /** The game's own list would be shown too. */
  shown = $state(false);
  readonly groups: Group[] = $derived(arrange(this.seen.lines, this.#away, this.#titles, this.#known));
  readonly ready = $derived(this.seen.lines.filter(({ state }) => state === 'ready').length);
  #bought: (affects: Affects) => void;

  constructor(bought: (affects: Affects) => void) { this.#bought = bought; }

  update(): void {
    const { stage } = this.seen;
    this.seen = read();
    // By the player, a shortcut or an auto: a line moves only once nobody can be pressing there.
    if (!this.busy || this.seen.stage !== stage) this.#tidy();
  }

  buy({ kind, index, affects }: Line): void {
    if (!this.shown || this.seen.stage !== player.stage.active) return;
    const before = names(read().lines);
    if (!buyUpgrades(index, this.seen.stage, kind)) return;
    this.update();
    this.#know(revealed(this.#known, before, names(this.seen.lines)));
    this.#bought(affects);
  }

  /** What was just bought joins the owned ones: only when no pointer can be on the list. */
  settle(): void {
    this.busy = false;
    this.#tidy();
  }

  #tidy(): void {
    this.hint = this.seen.hint;
    this.#titles = this.seen.titles;
    this.#know();
    const now = owned(this.seen.lines);
    if (now.size !== this.#away.size || [...now].some((id) => !this.#away.has(id))) this.#away = now;
  }

  #know(now = names(this.seen.lines)): void {
    if (now.size !== this.#known.size || [...now].some((id) => !this.#known.has(id))) this.#known = now;
  }

  /** The game's own description, with its numbers of now. */
  words(line: Line): string {
    const { kind, index } = line;
    // Read again each time the game is.
    const { stage } = this.seen;
    if (isSecret(line, heaviest())) return 'Effect is not yet known.';
    if (kind === 'researchesAuto') return global.researchesAutoInfo.effectText[index]!();
    if (kind === 'elements') return global.elementsInfo.effectText[index]!();
    return kind === 'ASR' ? global.ASRInfo.effectText() : global[`${kind}Info`][stage]!.effectText[index]!();
  }
  price = (amount: number): string => format(amount);
}
