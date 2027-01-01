import { readSave, type Save } from '../../shared/save.ts';
import type { Box } from './storage.ts';

const KEY = 'smallbang.aside';
const MOST = 3;
const KEPT_MS = 30 * 86_400_000;

export interface SetAside {
  /** When it was set aside; no two have the same. */
  at: number;
  text: string;
  /** Null when it cannot be read: it can still be taken out as a file. */
  save: Save | null;
}
interface Entry { at: number; who: string | null; text: string }

/** The games that gave way to another: in this browser only, for a while. */
export interface Aside {
  /** One that is already there is not added again. */
  add(text: string, who: string | null): void;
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
    add(text, who) {
      const before = all();
      if (before.some((entry) => entry.text === text && entry.who === who)) return;
      const at = Math.max(now(), ...before.map((entry) => entry.at + 1));
      write([{ at, who, text }, ...before].slice(0, MOST));
    },
    list: (who) => all().filter((entry) => entry.who === null || entry.who === who).map(({ at, text }) => ({ at, text, save: readSave(text) })),
    take(at) {
      const before = all();
      write(before.filter((entry) => entry.at !== at));
      return before.find((entry) => entry.at === at)?.text ?? null;
    },
  };
}
