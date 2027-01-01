import { decide, type Kept, type Link, type Push } from '../../shared/cloud.ts';
import { LARGEST_SAVE, movedTo, readSave, type Save } from '../../shared/save.ts';
import type { Aside, SetAside } from './aside.ts';
import { SAVE, type Box } from './storage.ts';

export interface Me { id: string; name: string; check: 'no' | 'soon' | 'now' }

export interface CloudDeps {
  fetch: typeof fetch;
  box: Box;
  aside: Aside;
  now: () => number;
  /** The game of this browser, saved just now if it is being played. */
  here: () => string | null;
  /** Plays another game from now on; `null` for a new one. False when the browser would not store it: nothing changed then. */
  load: (text: string | null) => boolean;
  /** Leaves this page. */
  go: (url: string) => void;
}

const LINK = 'smallbang.cloud';
const CHECKED = 'smallbang.checked';
/** Set from the moment the player deletes their game until the new one reaches the account: the pushes that carried the new one. */
const DELETED = 'smallbang.deleted';
const CHECK_AGAIN_MS = 10 * 60_000;
/** Nobody waits longer than that before playing. */
const OPEN_MS = 3000;
const PUSH_MS = 10_000;
const SENT = 5;
/** Browsers refuse to carry 64 KB or more for a page that is gone. */
const KEEPALIVE_MOST = 60_000;
const TRIYAP_DOWN = 'triyap.com does not answer. Try again in a moment.';
const SIGNED_OUT = 'You are signed out. Sign in again to keep your game safe.';
const REFUSED = 'This browser refuses to store your game. Free some space, or allow this site to store data.';

const newId = (): string => Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join('');

/** The account, and its game on the server. The game of this browser never waits for it. */
export class Cloud {
  me = $state.raw<Me | null>(null);
  /** Where one signs in; null when this server has no accounts. */
  triyap = $state<string | null>(null);
  problem = $state('');
  /** Two games for one account: nothing is sent until the player chose. */
  conflict = $state.raw<{ here: Save; there: Save } | null>(null);
  /** The game of this browser is more than the server takes. */
  tooLarge = $state(false);
  /** This page is on its way to Triyap: do not start to play. */
  leaving = false;

  #deps: CloudDeps;
  #link: Link | null;
  readonly #device: string;
  /** The account's game in `conflict`, and its number. */
  #thereRev = 0;
  /** The server told who plays here. */
  #known = false;
  #busy = false;
  /** Counts what happened to the game, to tell whether it went on during a push. */
  #changes = 0;
  /** What was stored when last looked at. */
  #seen: string | null;
  /** The player is just back: what the tab did alone meanwhile does not count yet. */
  #returning = false;
  /** Unless the player did something meanwhile. */
  #touched = false;
  /** Games set aside since this page opened, so that the list follows. */
  #asides = $state(0);

  constructor(deps: CloudDeps) {
    this.#deps = deps;
    this.#link = readLink(deps.box.get(LINK));
    this.#device = this.#link?.device ?? newId();
    this.#seen = deps.box.get(SAVE);
  }

  /** Before playing. */
  async open(): Promise<void> {
    await this.#alone(async () => {
      const limit = deadline(OPEN_MS);
      if (!(await this.#ask(limit))) return;
      const check = this.me?.check ?? 'no';
      // First, while there is time: Triyap may not answer.
      if (check !== 'now') await this.#compare(limit);
      if (check !== 'no') {
        const recent = this.#deps.now() - Number(this.#deps.box.get(CHECKED) ?? 0) < CHECK_AGAIN_MS;
        if (!recent && (await this.#triyapAnswers(limit))) {
          // Noted first: whatever happens there, the two sites cannot send a player back and forth.
          this.#deps.box.set(CHECKED, String(this.#deps.now()));
          this.leaving = true;
          this.#deps.go('/auth/login?quiet=1');
          return;
        }
        if (check === 'now') this.#signedOut();
      }
    });
    void this.#sendIfNeeded();
  }

  /**
   * To call now and then while the page is in front of the player: notes whether the game went on. What a tab does behind
   * others is not noted, so that it gives way to a game played elsewhere. Only the first slot is looked at.
   */
  changed(): void {
    const text = this.#deps.box.get(SAVE);
    if ((this.#returning && !this.#touched) || text === this.#seen) return;
    this.#seen = text;
    this.#went(text);
  }

  /** The player pressed something. */
  touched(): void {
    if (!this.#returning || this.#touched) return;
    this.#touched = true;
    this.#went(this.#deps.box.get(SAVE));
  }

  /** The player leaves this page, for another or for good. */
  async leave(): Promise<void> {
    this.#deps.here();
    this.changed();
    if (this.me && this.#link?.dirty) await this.push(true);
  }

  /** The player deleted their game: the new one is to replace the account's. Called once the browser holds nothing any more. */
  deleted(): void {
    if (!this.#link) return;
    this.#tie(this.#link);
    this.#deps.box.set(DELETED, '');
  }

  /** Every minute. */
  async tick(): Promise<void> {
    // Just signed in, the account's game may still have to be looked at.
    if (this.#known && (!this.me || this.#link?.who === this.me.id)) return this.#sendIfNeeded();
    await this.#alone(async () => {
      const limit = deadline(PUSH_MS);
      if (await this.#ask(limit)) await this.#compare(limit);
    });
    await this.#sendIfNeeded();
  }

  /** The player is back on this page, and may have played elsewhere. */
  async back(): Promise<void> {
    if (!this.me) return;
    this.#returning = true;
    this.#touched = false;
    try {
      await this.#alone(() => this.#compare(deadline(PUSH_MS)));
    } finally {
      this.#returning = false;
    }
    await this.#sendIfNeeded();
  }

  /** `leaving`: the page may be gone before the answer. */
  async push(leaving = false): Promise<void> {
    await this.#alone(async () => {
      // The second try is for a push of ours whose answer was lost.
      if ((await this.#send(leaving)) === 'again') await this.#send(leaving);
    });
  }

  async choose(which: 'here' | 'there'): Promise<void> {
    const { conflict, me } = this;
    if (!conflict || !me) return;
    const { there } = conflict;
    const here = this.#deps.here() ?? conflict.here.text;
    this.problem = '';
    if (which === 'here') {
      if (!this.#setAside(there.text, me.id)) return;
      this.conflict = null;
      this.#tie({ who: me.id, rev: this.#thereRev, sent: this.#link?.sent ?? [], last: null, device: this.#device, dirty: true });
      return this.push();
    }
    if (!this.#setAside(here, me.id)) return;
    if (this.#take(me.id, this.#thereRev, there.text)) this.conflict = null;
  }

  /** The games set aside that whoever plays here may see. */
  others(): SetAside[] {
    void this.#asides;
    return this.#deps.aside.list(this.me?.id ?? null);
  }

  /** Plays a game set aside; the one played until now takes its place. */
  async resume(at: number): Promise<void> {
    const wanted = this.others().find((game) => game.at === at);
    if (!wanted?.save) return;
    const here = this.#deps.here();
    if (here !== null && !this.#setAside(here, this.#link?.who ?? null)) return;
    if (!this.#load(movedTo(wanted.text, this.#deps.now()))) return;
    this.#deps.aside.take(at);
    this.#went(wanted.text);
    await this.push();
  }

  async signIn(): Promise<void> {
    this.problem = '';
    if (await this.#triyapAnswers()) this.#deps.go('/auth/login');
    else this.problem = TRIYAP_DOWN;
  }

  /** Out of this game, in this browser; triyap.com stays signed in. */
  async signOut(): Promise<'out' | 'unsent'> {
    const text = this.#deps.here();
    // One that can never be sent stays in this browser, and an empty slot has nothing to send.
    const sendable = text !== null && readSave(text) !== null;
    if (sendable) {
      this.#went(text);
      await this.push();
      if (!this.me || this.#link?.who !== this.me.id || this.#link.dirty) return 'unsent';
    }
    try {
      const res = await this.#deps.fetch('/auth/logout', { method: 'POST', signal: deadline(PUSH_MS) });
      if (!res.ok) return 'unsent';
    } catch {
      return 'unsent';
    }
    this.me = null;
    this.#tie(null);
    if (sendable) this.#load(null);
    return 'out';
  }

  /** One thing at a time: what comes meanwhile is dropped, and the next minute sees to it. */
  async #alone(work: () => Promise<void>): Promise<void> {
    if (this.#busy) return;
    this.#busy = true;
    try {
      await work();
    } catch {
      // No answer: one plays on, and the next minute tries again.
    } finally {
      this.#busy = false;
    }
  }

  async #sendIfNeeded(): Promise<void> {
    if (this.me && this.#link?.dirty) await this.push();
  }

  async #ask(signal: AbortSignal): Promise<boolean> {
    const res = await this.#deps.fetch('/api/me', { signal });
    if (!res.ok) return false;
    const { me, triyap } = (await res.json()) as { me: Me | null; triyap: string | null };
    this.me = me;
    this.triyap = triyap;
    this.#known = true;
    return true;
  }

  /** Puts the game of this browser and the one of the account together. */
  async #compare(signal: AbortSignal): Promise<void> {
    const { me } = this;
    if (!me || this.conflict) return;
    const res = await this.#deps.fetch(`/api/game?device=${this.#device}`, { signal });
    if (res.status === 401) return this.#signedOut();
    if (res.ok) this.#settle(me.id, (await res.json()) as Kept | null);
  }

  #settle(who: string, kept: Kept | null): void {
    const text = this.#deps.here();
    const local = text === null ? null : readSave(text);
    const link = this.#link;
    const foreign = link !== null && link.who !== who;
    const mark = this.#deps.box.get(DELETED);
    const arrived = mark !== null && kept !== null && [kept.id, kept.yours].some((id) => id !== null && mark.split(' ').includes(id));
    if (arrived) this.#deps.box.drop(DELETED);
    const deleted = mark !== null && !arrived;
    this.#measure(text);
    // Nothing here to compare: too large, it stays; damaged, the original says so, unless the account has one to play.
    if (text !== null && !local && !foreign && (this.tooLarge || !kept)) return;
    const there = kept && readSave(movedTo(kept.text, this.#deps.now() - kept.ago));
    if (kept && !there) return;
    const todo = decide(local, link, who, kept, deleted);
    if (todo === 'keep' || todo === 'send') {
      if (deleted && there && !this.#setAside(there.text, who)) return;
      this.#tie({ who, rev: kept?.rev ?? 0, sent: link?.sent ?? [], last: link?.last ?? null, device: this.#device, dirty: todo === 'send', print: link?.print });
    } else if (todo === 'choose') {
      this.#deps.box.drop(DELETED);
      this.#thereRev = kept!.rev;
      this.conflict = { here: local!, there: there! };
    } else {
      // Nothing is lost for good: not a damaged game, not someone else's, not what this tab did alone.
      const alone = local !== null && link !== null && !foreign && link.print !== printOf(local.text);
      if (text !== null && (!local || ((foreign || alone) && !local.untouched)) && !this.#setAside(text, foreign ? link.who : who, alone)) return;
      if (this.#take(who, kept?.rev ?? 0, there?.text ?? null)) this.#deps.box.drop(DELETED);
    }
  }

  /** Plays the account's game, or a new one. */
  #take(who: string, rev: number, text: string | null): boolean {
    // Nothing stored and nothing to play: the page is about to start a new game by itself.
    if ((text !== null || this.#deps.box.get(SAVE) !== null) && !this.#load(text)) return false;
    this.#tie({ who, rev, sent: [], last: null, device: this.#device, dirty: false, print: text === null ? undefined : printOf(text) });
    return true;
  }

  #load(text: string | null): boolean {
    if (!this.#deps.load(text)) {
      this.problem = REFUSED;
      return false;
    }
    this.#seen = text;
    return true;
  }

  /** False when the browser would not keep it: what was about to replace it must not. */
  #setAside(text: string, who: string | null, alone = false): boolean {
    const kept = this.#deps.aside.add(text, who, alone);
    if (kept) this.#asides++;
    else this.problem = REFUSED;
    return kept;
  }

  /** The game went on, and the account does not know yet. */
  #went(text: string | null): void {
    this.#changes++;
    this.#measure(text);
    if (this.#link && (!this.#link.dirty || this.#link.last)) this.#tie({ ...this.#link, dirty: true, last: null });
  }

  #measure(text: string | null): void {
    this.tooLarge = text !== null && text.length > LARGEST_SAVE;
  }

  async #send(leaving: boolean): Promise<'again' | void> {
    const link = this.#link;
    if (!this.me || !link || link.who !== this.me.id || this.conflict) return;
    const here = readSave(this.#deps.here() ?? '');
    if (!here) return;
    const id = newId();
    // Noted before it leaves: the answer may never come.
    this.#tie({ ...link, sent: [id, ...link.sent].slice(0, SENT), last: id, print: printOf(here.text) });
    const mark = this.#deps.box.get(DELETED);
    if (mark !== null) this.#deps.box.set(DELETED, `${mark} ${id}`.trim());
    const changes = this.#changes;
    const push: Push = { base: link.rev, id, device: this.#device, ago: Math.max(0, this.#deps.now() - here.updated), text: here.text };
    const body = JSON.stringify(push);
    const res = await this.#deps.fetch('/api/game', { method: 'PUT', body, keepalive: leaving && body.length < KEEPALIVE_MOST, signal: deadline(PUSH_MS) });
    if (res.ok) {
      const { rev } = (await res.json()) as { rev: number };
      this.#tie({ ...this.#link!, rev, dirty: this.#changes !== changes });
      this.#deps.box.drop(DELETED);
    } else if (res.status === 401) this.#signedOut();
    else if (res.status === 409) {
      const kept = (await res.json()) as Kept | null;
      this.#settle(this.me.id, kept);
      return this.conflict ? undefined : 'again';
    }
  }

  /** The link stays: signing in again goes on from there. */
  #signedOut(): void {
    this.me = null;
    this.problem = SIGNED_OUT;
  }

  #tie(link: Link | null): void {
    this.#link = link;
    if (link) this.#deps.box.set(LINK, JSON.stringify(link));
    else this.#deps.box.drop(LINK);
  }

  async #triyapAnswers(signal = deadline(OPEN_MS)): Promise<boolean> {
    if (!this.triyap) return false;
    try {
      return (await this.#deps.fetch(`${this.triyap}/api/version`, { signal })).ok;
    } catch {
      return false;
    }
  }
}

function deadline(ms: number): AbortSignal {
  const late = new AbortController();
  setTimeout(() => late.abort(), ms);
  return late.signal;
}

/** Short, and different for two different texts as far as it matters here. */
function printOf(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return `${text.length}.${hash >>> 0}`;
}

function readLink(text: string | null): Link | null {
  try {
    const link = JSON.parse(text ?? 'null') as Link | null;
    return link && typeof link.who === 'string' && Number.isInteger(link.rev) && Array.isArray(link.sent) && typeof link.device === 'string' ? link : null;
  } catch {
    return null;
  }
}
