const attempt = <T>(f: () => T, otherwise: T): T => {
  try {
    return f();
  } catch {
    return otherwise;
  }
};

/** Where the original keeps its first slot, the only one that follows an account. */
export const SAVE = 'fundamentalSave';

/** What a browser stores, as far as it lets us. */
export interface Box {
  get(key: string): string | null;
  set(key: string, value: string): void;
  drop(key: string): void;
}

export const browserBox: Box = {
  get: (key) => attempt(() => localStorage.getItem(key), null),
  set: (key, value) => attempt(() => localStorage.setItem(key, value), undefined),
  drop: (key) => attempt(() => localStorage.removeItem(key), undefined),
};

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** Two tabs would overwrite each other's game: only the first one plays. A page being reloaded takes a moment to let go. */
export async function claimTab(): Promise<boolean> {
  const { locks } = navigator;
  if (!locks) return true;
  for (let i = 0; i < 4; i++) {
    if (i) await wait(200);
    const mine = await new Promise<boolean>((done) => {
      locks.request('smallbang.tab', { ifAvailable: true }, (lock) => {
        done(lock !== null);
        return lock ? new Promise(() => {}) : undefined;
      }).catch(() => done(true));
    });
    if (mine) return true;
  }
  return false;
}
