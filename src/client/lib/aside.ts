import { readSave, type Save } from '../../shared/save.ts';
import type { Box } from './storage.ts';

const KEY = 'smallbang.aside';
const MOST = 10;
const KEPT_MS = 30 * 86_400_000;

export interface SetAside {
  /** When it was set aside; no two have the same. */
  at: number;
  text: string;
  /** Null when it cannot be read: it can still be taken out as a file. */
  save: Save | null;
}
interface Entry { at: number; who: string | null; text: string; alone?: boolean }

/** The games that gave way to another: in this browser only, for a while. */
export interface Aside {
  /**
   * One that is already there is not added again. `alone`: what a tab did behind others, of which only the latest is kept.
   * False when the browser would not store it.
   */
  add(text: string, who: string | null, alone?: boolean): boolean;
  /** Those anyone here may see: of the account `who`, or of nobody. The latest first. */
  list(who: string | null): SetAside[];
  take(at: number): string | null;
}

export function asideIn(box: Box, now: () => number): Aside {
  function all(): Entry[] {
    try {
      const kept = JSON.parse(box.get(KEY) ?? '[]') as Entry[];
      return kept.filter(({ at, text }) => typeof text === 'string' && at > now() - KEPT_MS);
    } catch {
      return [];
    }
  }
  const write = (entries: Entry[]): void => box.set(KEY, JSON.stringify(entries));
  return {
    add(text, who, alone) {
      const before = all();
      if (before.some((entry) => entry.text === text && entry.who === who)) return true;
      const at = Math.max(now(), ...before.map((entry) => entry.at + 1));
      const kept = alone ? before.filter((entry) => !(entry.alone && entry.who === who)) : before;
      write([{ at, who, text, ...(alone ? { alone } : {}) }, ...kept].slice(0, MOST));
      return all().some((entry) => entry.at === at);
    },
    list: (who) => all().filter((entry) => entry.who === null || entry.who === who).map(({ at, text }) => ({ at, text, save: readSave(text) })),
    take(at) {
      const before = all();
      write(before.filter((entry) => entry.at !== at));
      return before.find((entry) => entry.at === at)?.text ?? null;
    },
  };
}
