import { checkUpgrade } from '../../../Source_TS/Check.ts';
import Overlimit from '../../../Source_TS/Limit.ts';
import { global, player } from '../../../Source_TS/Player.ts';
import { buyUpgrades, calculateBuildingsCost, calculateEffects } from '../../../Source_TS/Stage.ts';
import { format } from '../../../Source_TS/Update.ts';
import { arrange, hint, lines, turned, type Affects, type Facts, type Group, type Item, type Line } from './upgrades.ts';

/** Microworld, as in `stage.active`. */
const STAGE = 1;

/** Now, and after an upgrade that multiplies it. */
function twice(amount: Overlimit, by: number, padding: boolean): [string, string] {
  return [format(amount, { padding }), format(new Overlimit(amount).multiply(by), { padding })];
}
const making = (structure: number): [string, string] =>
  twice(new Overlimit(global.buildingsInfo.producing[STAGE]![structure]!).multiply(global.inflationInfo.globalSpeed), 4, true);

function items(): Item[] {
  const upgrades = global.upgradesInfo[STAGE]!;
  const researches = global.researchesInfo[STAGE]!;
  const level = player.ASR[STAGE]!;
  const open = (kind: Item['kind'], index: number): boolean => checkUpgrade(index, STAGE, kind);
  return [
    ...upgrades.name.slice(0, upgrades.maxActive).map((name, index): Item =>
      ({ kind: 'upgrades', index, name, level: player.upgrades[STAGE]![index]!, max: 1, cost: Number(upgrades.cost[index]), scaling: 0, open: open('upgrades', index) })),
    ...researches.name.slice(0, researches.maxActive).map((name, index): Item => ({
      kind: 'researches', index, name, level: player.researches[STAGE]![index]!, max: researches.max[index]!, cost: Number(researches.cost[index]),
      scaling: Number(researches.scaling[index]), open: open('researches', index),
    })),
    { kind: 'ASR', index: 0, name: global.ASRInfo.name, level, max: global.ASRInfo.max[STAGE]!, cost: global.ASRInfo.costRange[STAGE]![level] ?? 0, scaling: 0, open: open('ASR', 0) },
  ];
}

function read(): Facts {
  return {
    energy: player.discharge.energy,
    free: player.strangeness[STAGE]![4]! >= 2,
    max: player.toggles.max[0] !== global.hotkeys.shift,
    superposition: player.upgrades[STAGE]![5] === 1,
    items: items(),
    numbers: {
      particle: twice(calculateBuildingsCost(1, STAGE), 1 / 8, false),
      atoms: making(2),
      molecules: making(3),
      deuterium: format(calculateEffects.S1Upgrade7()),
      tritium: format(calculateEffects.S1Research2()),
      auto: global.buildingsInfo.name[STAGE]![player.ASR[STAGE]! + 1] ?? null,
    },
  };
}

/** Microworld's upgrades, bought only through the game's own function. */
export class Shop {
  facts = $state.raw(read());
  /** About Energy. It waits for the pointer too: a longer one would push the lines down. */
  hint = $state(hint(this.facts));
  /** The pointer may be on the list: no line may move. */
  busy = false;
  /** Just bought, and not put away yet. */
  #fresh = $state.raw<ReadonlySet<string>>(new Set());
  /** What a narrow screen shows. */
  view = $state<'structures' | 'upgrades'>('structures');
  /** The game's own list would be shown too. */
  shown = $state(false);
  readonly #lines = $derived(lines(this.facts));
  readonly groups: Group[] = $derived(arrange(this.#lines, this.#fresh));
  readonly ready = $derived(this.#lines.filter(({ state }) => state === 'ready').length);
  #bought: (affects: Affects) => void;

  constructor(bought: (affects: Affects) => void) { this.#bought = bought; }

  update(): void {
    const before = this.#lines;
    this.facts = read();
    // By the player, a shortcut or an auto: the line moves only once nobody can be pressing there.
    const owned = this.busy ? turned(before, this.#lines) : [];
    if (owned.length) this.#fresh = new Set([...this.#fresh, ...owned]);
    if (!this.busy) this.hint = hint(this.facts);
  }

  buy({ kind, index, affects }: Line): void {
    if (!this.shown || !buyUpgrades(index, STAGE, kind)) return;
    this.update();
    this.#bought(affects);
  }

  /** What was just bought joins the owned ones: only when no pointer can be on the list. */
  settle(): void {
    this.busy = false;
    this.hint = hint(this.facts);
    if (this.#fresh.size) this.#fresh = new Set();
  }

  /** The game's own description, with its numbers of now. */
  words({ kind, index }: Line): string {
    // Read again each time the facts are.
    void this.facts;
    return kind === 'ASR' ? global.ASRInfo.effectText() : global[`${kind}Info`][STAGE]!.effectText[index]!();
  }
  price = (amount: number): string => format(amount);
}
