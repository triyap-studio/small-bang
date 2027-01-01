import { readFileSync } from 'node:fs';

/** What the original saves right after it starts, at 2027-01-01T12:00:00Z. */
const first = readFileSync(new URL('../../e2e/saves/new.txt', import.meta.url), 'utf8');

export const newGame = (): any => JSON.parse(atob(first));
export const text = (game: unknown): string => btoa(JSON.stringify(game));
