/** In bytes, and in characters: a save only holds the 64 signs of base64. */
export const LARGEST_SAVE = 65_536;

const STAGES = ['', 'Microworld', 'Submerged', 'Accretion', 'Interstellar', 'Intergalactic', 'Abyss'];
/** The latest date JavaScript knows. */
const LAST_DATE = 8.64e15;

/** What we read in a save. The text itself is the game: it is never written again from these values. */
export interface Save {
  /** Exactly what the game stores: base64 of JSON. */
  text: string;
  /** When it was last played, in ms. */
  updated: number;
  started: number;
  /** Time played, in ms. */
  online: number;
  /** The furthest stage of this run, 1 to 6. */
  stage: number;
  /** The game's own count of what was reached, 0 to 25. */
  progress: number;
  /** Nothing anyone would miss. */
  untouched: boolean;
}

type Loose = Record<string, unknown>;
const isObject = (value: unknown): value is Loose => typeof value === 'object' && value !== null && !Array.isArray(value);
const isDate = (value: unknown): value is number => typeof value === 'number' && value >= 0 && value <= LAST_DATE;
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
/** Something above zero, in lists of numbers or of structures. */
const some = (value: unknown): boolean => Array.isArray(value)
  ? value.some(some)
  : isObject(value) ? some(value.true) : typeof value === 'number' && value > 0;

function parse(text: string): Loose | null {
  if (text.length === 0 || text.length > LARGEST_SAVE || !/^[A-Za-z0-9+/]+={0,2}$/.test(text)) return null;
  try {
    const game: unknown = JSON.parse(atob(text));
    return isObject(game) ? game : null;
  } catch { return null; }
}

/** Null when the game itself could not load it. */
export function readSave(text: string): Save | null {
  const game = parse(text);
  if (!game) return null;
  const { version, inflation, time, stage, progress, discharge } = game;
  if (typeof version !== 'string' || !/^v0\.\d+\.\d+$/.test(version)) return null;
  if (!isObject(inflation) || !isObject(time) || !isObject(stage) || !isObject(progress)) return null;
  const { updated, started, online } = time;
  if (!isDate(updated) || !isDate(started) || !isCount(stage.current) || !STAGES[stage.current] || !isCount(progress.main)) return null;
  return {
    text, updated, started, online: isCount(online) ? online : 0, stage: stage.current, progress: progress.main,
    untouched: stage.current === 1 && !some(stage.resets) && progress.main === 0 && inflation.vacuum !== true
      && !some(game.buildings) && !some(game.upgrades) && !(isObject(discharge) && some(discharge.current)),
  };
}

/** The same game, last played at `at`. */
export function movedTo(text: string, at: number): string {
  const game = JSON.parse(atob(text)) as { time: Loose };
  game.time.updated = at;
  return btoa(JSON.stringify(game));
}

/** Enough to tell two games apart. `played` is in seconds. */
export function summary(save: Save): { stage: string; progress: number; played: number } {
  return { stage: STAGES[save.stage]!, progress: save.progress, played: Math.floor(save.online / 1000) };
}
