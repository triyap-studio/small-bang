import type { Save } from './save.ts';

/** An account's game, as the server keeps it. */
export interface Kept {
  /** Grows with each push. */
  rev: number;
  /** Drawn by the browser that pushed it. */
  id: string;
  /** The last push of the asking device that arrived, whoever pushed since. */
  yours: string | null;
  /** In ms, how long ago the game was as `text` says. Never a date: two devices seldom agree on the time. */
  ago: number;
  text: string;
}

export interface Push {
  /** The `rev` it goes on from; 0 when there was none. */
  base: number;
  /** 16 random bytes, in hexadecimal. */
  id: string;
  /** As long, and the same for all the pushes of a browser. */
  device: string;
  ago: number;
  text: string;
}

/** What ties the game of a browser to an account. */
export interface Link {
  /** The account it belongs to. */
  who: string;
  /** The push it goes on from. */
  rev: number;
  /** The last pushes that left from here, whether or not an answer came. */
  sent: string[];
  /** The last of them, while the game has not gone on since: if it arrived, nothing is new here. */
  last: string | null;
  device: string;
  /** It went on since the last push. */
  dirty: boolean;
  /** Tells whether a text is the one last sent or taken. */
  print?: string;
}

/**
 * What to do with the game of this browser and the one of the account `who`. `take`: the account's replaces it; `fresh`: a
 * new one does. Only `choose` could lose something, so the player is asked. `deleted`: the player deleted the game of this
 * browser on purpose, so the new one replaces the account's, unless that one went on elsewhere since.
 */
export function decide(local: Save | null, link: Link | null, who: string, kept: Kept | null, deleted: boolean): 'send' | 'keep' | 'take' | 'fresh' | 'choose' {
  if (deleted && link?.who === who && (!kept || kept.rev <= link.rev || link.sent.includes(kept.id))) return 'send';
  if (!local || (link && link.who !== who)) return kept ? 'take' : 'fresh';
  if (!kept) return 'send';
  if (!link) return local.untouched ? 'take' : 'choose';
  if (kept.rev < link.rev) return 'send';
  const fresh = link.dirty && !(link.last && link.last === kept.yours);
  const onward = kept.rev === link.rev || link.sent.includes(kept.id);
  if (onward) return fresh ? 'send' : 'keep';
  return fresh ? 'choose' : 'take';
}
