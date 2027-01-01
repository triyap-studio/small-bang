import { beforeEach, describe, expect, test, vi } from 'vitest';
import { asideIn } from '../../src/client/lib/aside.ts';
import { Cloud, type CloudDeps } from '../../src/client/lib/cloud.svelte.ts';
import type { Kept, Link, Push } from '../../src/shared/cloud.ts';
import { LARGEST_SAVE, readSave } from '../../src/shared/save.ts';
import { newGame, text } from '../shared/game.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const TRIYAP = 'https://triyap.test';
const SAVE = 'fundamentalSave';
/** A game told apart by how many of the first structure it has, last played now. */
function played(n: number, change: (game: any) => void = () => {}): string {
  const game = newGame();
  game.buildings[1][1].true = n;
  game.time.updated = Date.now();
  change(game);
  return text(game);
}
const count = (save: string | null | undefined): number => save ? JSON.parse(atob(save)).buildings[1][1].true : -1;
const last = (save: string | null | undefined): number => readSave(save ?? '')!.updated;
const large = (n: number, size = LARGEST_SAVE + 4): string => {
  const length = (fileName: string): number => JSON.stringify(JSON.parse(atob(played(n, (game) => { game.fileName = fileName; })))).length;
  return played(n, (game) => { game.fileName = 'x'.repeat(size / 4 * 3 - length('')); });
};
const settle = () => vi.advanceTimersByTimeAsync(0);

/** The server, as far as one browser can tell. */
class FakeServer {
  games = new Map<string, Kept & { at: number }>();
  puts: Push[] = [];
  gets = 0;
  last = new Map<string, string>();
  /** 'deaf': it cannot be reached. 'mute': it works, but no answer comes back. 'gameless': it only tells who plays. */
  trouble: 'deaf' | 'mute' | 'gameless' | 'silent' | null = null;
  signedIn: string | null = 'lea';
  check: 'no' | 'soon' | 'now' = 'no';
  triyapUp: boolean | 'hangs' = true;

  keep(who: string, push: Push): number {
    const rev = (this.games.get(who)?.rev ?? 0) + 1;
    this.games.set(who, { ...push, yours: null, rev, at: Date.now() - push.ago });
    this.last.set(push.device, push.id);
    return rev;
  }
  kept(who: string, device = ''): Kept | null {
    const g = this.games.get(who);
    return g ? { rev: g.rev, id: g.id, yours: this.last.get(device) ?? null, ago: Date.now() - g.at, text: g.text } : null;
  }
  fetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const late = () => new Promise<Response>((_, no) => init?.signal?.addEventListener('abort', () => no(new DOMException('late', 'TimeoutError'))));
    if (url.startsWith(TRIYAP) && this.triyapUp === 'hangs') return late();
    if (url.startsWith(TRIYAP)) return new Response(null, { status: this.triyapUp ? 200 : 503 });
    if (this.trouble === 'deaf' || (this.trouble === 'gameless' && url.startsWith('/api/game'))) throw new TypeError('no network');
    if (this.trouble === 'silent') return late();
    const res = this.#answer(url, init);
    if (this.trouble === 'mute') throw new TypeError('the line was cut');
    return res;
  };
  #answer(url: string, init?: RequestInit): Response {
    const who = this.signedIn;
    if (url === '/api/me') return Response.json({ me: who && { id: who, name: who, check: this.check }, triyap: TRIYAP });
    if (url === '/auth/logout') { this.signedIn = null; return new Response(null, { status: 204 }); }
    if (!who || this.check === 'now') return new Response(null, { status: 401 });
    if (init?.method !== 'PUT') { this.gets++; return Response.json(this.kept(who, url.split('device=')[1])); }
    const push = JSON.parse(init.body as string) as Push;
    this.puts.push(push);
    const there = this.kept(who, push.device);
    if (there && there.rev !== push.base) return Response.json(there, { status: 409 });
    return Response.json({ rev: this.keep(who, push) });
  }
}

/** A browser: what it stores, and the game on its screen. */
function browser(server: FakeServer, opts: { refuses?: boolean; full?: boolean } = {}) {
  const stored = new Map<string, string>();
  const box = {
    get: (key: string) => stored.get(key) ?? null,
    set: (key: string, value: string) => { if (!opts.refuses && !(opts.full && key === 'smallbang.aside')) stored.set(key, value); },
    drop: (key: string) => void stored.delete(key),
  };
  const b = {
    stored,
    went: [] as string[],
    loads: 0,
    onPut: (_: RequestInit): void => {},
    cloud: null as unknown as Cloud,
    aside: asideIn(box, () => Date.now()),
    save: () => stored.get(SAVE) ?? null,
    link: () => JSON.parse(stored.get('smallbang.cloud') ?? 'null') as Link | null,
    others: (who: string) => b.aside.list(who).map((game) => count(game.text)),
    /** Opens the page again. */
    async open() { b.cloud = new Cloud(deps); await b.cloud.open(); await settle(); },
    /** The game goes on, in front of the player or in a tab nobody sees. */
    play(n: number, seen = true) { stored.set(SAVE, played(n)); if (seen) b.cloud.changed(); },
    async minute() { await vi.advanceTimersByTimeAsync(MINUTE); await b.cloud.tick(); await settle(); },
    bought: () => count(b.save()),
  };
  const deps: CloudDeps = {
    fetch: (input, init) => { if (init?.method === 'PUT') b.onPut(init); return server.fetch(input, init); }, box, aside: b.aside, now: () => Date.now(),
    here: () => b.save(),
    load(save) {
      if (opts.refuses) return false;
      b.loads++;
      if (save === null) stored.delete(SAVE);
      else stored.set(SAVE, save);
      return true;
    },
    go: (url) => void b.went.push(url),
  };
  return b;
}

let server: FakeServer;
beforeEach(() => { vi.useFakeTimers({ now: 1.8e12 }); server = new FakeServer(); return () => vi.useRealTimers(); });

describe('a guest', () => {
  test('sends nothing', async () => {
    server.signedIn = null;
    const b = browser(server);
    await b.open();
    b.play(3);
    await b.minute();
    await b.cloud.back();
    expect([server.puts.length, server.gets, b.cloud.me, b.cloud.triyap]).toEqual([0, 0, null, TRIYAP]);
  });

  test('brings the game along when signing in', async () => {
    const b = browser(server);
    b.stored.set(SAVE, played(3));
    await b.open();
    expect(count(server.kept('lea')!.text)).toBe(3);
    expect(b.loads).toBe(0);
    expect(b.link()).toMatchObject({ who: 'lea', rev: 1, dirty: false });
  });
});

describe('sending', () => {
  test('once a minute, when something changed', async () => {
    const b = browser(server);
    await b.open();
    await b.minute();
    expect(server.puts).toHaveLength(0);
    b.play(1);
    await b.minute();
    expect(server.puts).toHaveLength(1);
    await b.minute();
    expect(server.puts).toHaveLength(1);
  });

  test('says how long ago the game stopped, whatever the date here', async () => {
    const b = browser(server);
    await b.open();
    b.play(1);
    await vi.advanceTimersByTimeAsync(HOUR);
    await b.cloud.push();
    expect(server.puts[0]!.ago).toBe(HOUR);
  });

  test('never twice at once, and what changed meanwhile goes next', async () => {
    const b = browser(server);
    await b.open();
    b.play(1);
    const sending = b.cloud.push();
    b.play(2);
    await Promise.all([sending, b.cloud.push()]);
    expect(server.puts.map((p) => count(p.text))).toEqual([1]);
    expect(b.link()!.dirty).toBe(true);
    await b.minute();
    expect([server.kept('lea')!.rev, count(server.kept('lea')!.text)]).toEqual([2, 2]);
  });

  test('a lost answer asks nothing of anyone, here or after opening again', async () => {
    const b = browser(server);
    await b.open();
    b.play(1);
    server.trouble = 'mute';
    await b.cloud.push(true);
    server.trouble = null;
    expect(server.kept('lea')!.rev).toBe(1);
    await b.open();
    expect(b.cloud.conflict).toBeNull();
    expect(b.bought()).toBe(1);
    // And without opening again.
    b.play(2);
    server.trouble = 'mute';
    await b.cloud.push(true);
    server.trouble = null;
    b.play(3);
    await b.minute();
    expect(b.cloud.conflict).toBeNull();
    expect(count(server.kept('lea')!.text)).toBe(3);
  });

  test('waits for the server to come back', async () => {
    const b = browser(server);
    b.stored.set(SAVE, played(1));
    server.trouble = 'silent';
    const opening = b.open();
    await vi.advanceTimersByTimeAsync(3000);
    await opening;
    expect(b.bought()).toBe(1);
    server.trouble = null;
    await b.minute();
    expect(count(server.kept('lea')!.text)).toBe(1);
    expect(b.cloud.me?.name).toBe('lea');
  });
});

describe('two devices', () => {
  test('the phone left open takes what the computer did, and never writes over it', async () => {
    const [phone, computer] = [browser(server), browser(server)];
    await phone.open();
    phone.play(1);
    await phone.cloud.push(true);
    await computer.open();
    expect(computer.bought()).toBe(1);
    computer.play(9);
    await computer.cloud.push(true);
    const before = server.puts.length;
    await vi.advanceTimersByTimeAsync(HOUR);
    await phone.cloud.back();
    expect(phone.bought()).toBe(9);
    expect(last(phone.save())).toBe(Date.now() - HOUR);
    expect(server.puts).toHaveLength(before);
    phone.play(10);
    await phone.minute();
    expect(count(server.kept('lea')!.text)).toBe(10);
  });

  test('closing the page loses the answer, and still asks nothing after playing elsewhere', async () => {
    const [phone, computer] = [browser(server), browser(server)];
    await phone.open();
    phone.play(1);
    server.trouble = 'mute';
    await phone.cloud.push(true);
    server.trouble = null;
    await computer.open();
    for (let n = 2; n < 40; n++) { computer.play(n); await computer.minute(); }
    await phone.open();
    expect([phone.cloud.conflict, phone.bought()]).toEqual([null, 39]);
  });

  async function torn() {
    const [phone, computer] = [browser(server), browser(server)];
    await phone.open();
    phone.play(1);
    await phone.cloud.push();
    await computer.open();
    computer.play(9);
    await computer.cloud.push();
    phone.play(2);
    await phone.minute();
    expect([count(phone.cloud.conflict!.here.text), count(phone.cloud.conflict!.there.text)]).toEqual([2, 9]);
    return phone;
  }

  test('both went on: nothing is sent until one is chosen', async () => {
    const phone = await torn();
    const before = server.puts.length;
    phone.play(3);
    await phone.minute();
    await phone.cloud.push(true);
    expect(server.puts).toHaveLength(before);
    expect(count(server.kept('lea')!.text)).toBe(9);
  });

  test('choosing the account sets the one here aside', async () => {
    const phone = await torn();
    await phone.cloud.choose('there');
    expect([phone.bought(), phone.cloud.conflict]).toEqual([9, null]);
    expect(phone.others('lea')).toEqual([2]);
  });

  test('choosing this one sets the account\'s aside, and sends', async () => {
    const phone = await torn();
    await phone.cloud.choose('here');
    expect(phone.bought()).toBe(2);
    expect(count(server.kept('lea')!.text)).toBe(2);
    expect(phone.others('lea')).toEqual([9]);
  });

  test('a game set aside can be played again, and takes the place of the other', async () => {
    const phone = await torn();
    await phone.cloud.choose('there');
    await phone.cloud.resume(phone.aside.list('lea')[0]!.at);
    expect(phone.bought()).toBe(2);
    // It did not work while it was set aside.
    expect(last(phone.save())).toBe(Date.now());
    expect(phone.others('lea')).toEqual([9]);
    expect(count(server.kept('lea')!.text)).toBe(2);
  });
});

describe('accounts', () => {
  test('the game of one never enters the account of another', async () => {
    const b = browser(server);
    await b.open();
    b.play(5);
    await b.cloud.push();
    b.play(6);
    server.signedIn = 'sam';
    await b.open();
    expect([b.bought(), server.kept('sam')]).toEqual([-1, null]);
    b.play(1);
    await b.minute();
    expect(count(server.kept('sam')!.text)).toBe(1);
    expect(count(server.kept('lea')!.text)).toBe(5);
    // Sam is not even shown it, and Lea finds it again.
    expect(b.aside.list('sam')).toEqual([]);
    expect(b.others('lea')).toEqual([6]);
  });

  test('nor when the server told who plays, but not yet their game', async () => {
    const b = browser(server);
    await b.open();
    b.play(5);
    await b.cloud.push();
    server.keep('sam', { base: 0, id: 'x', device: 'other', ago: 0, text: played(8) });
    server.signedIn = 'sam';
    server.trouble = 'gameless';
    await b.open();
    b.play(6);
    server.trouble = null;
    await b.cloud.push();
    expect(count(server.kept('sam')!.text)).toBe(8);
    await b.minute();
    expect([b.bought(), count(server.kept('sam')!.text)]).toEqual([8, 8]);
    expect(b.others('lea')).toEqual([6]);
  });

  test('signed out elsewhere: one plays on, and the account finds it again', async () => {
    const b = browser(server);
    await b.open();
    b.play(1);
    await b.cloud.push();
    server.signedIn = null;
    b.play(2);
    await b.minute();
    expect([b.cloud.me, b.bought()]).toEqual([null, 2]);
    expect(b.cloud.problem).not.toBe('');
    b.play(3);
    server.signedIn = 'lea';
    await b.open();
    expect(b.cloud.conflict).toBeNull();
    expect(count(server.kept('lea')!.text)).toBe(3);
  });

  test('signing out sends first, then leaves nothing behind', async () => {
    const b = browser(server);
    await b.open();
    b.play(4);
    expect(await b.cloud.signOut()).toBe('out');
    expect(count(server.kept('lea')!.text)).toBe(4);
    expect([b.save(), b.link(), b.cloud.me]).toEqual([null, null, null]);
  });

  test('signing out without the server keeps everything', async () => {
    const b = browser(server);
    await b.open();
    b.play(4);
    server.trouble = 'deaf';
    expect(await b.cloud.signOut()).toBe('unsent');
    expect([b.bought(), b.link()!.who, b.cloud.me?.name]).toEqual([4, 'lea', 'lea']);
  });

  test('signing out keeps a game the account never received', async () => {
    const b = browser(server);
    b.stored.set(SAVE, played(77));
    server.trouble = 'gameless';
    await b.open();
    expect(b.cloud.me?.name).toBe('lea');
    expect(await b.cloud.signOut()).toBe('unsent');
    expect([b.bought(), b.cloud.me?.name]).toEqual([77, 'lea']);
  });

  test('signing out leaves a game too large to be sent where it is', async () => {
    const b = browser(server);
    b.stored.set(SAVE, large(6));
    await b.open();
    expect(await b.cloud.signOut()).toBe('out');
    expect([b.bought(), b.cloud.me, b.link()]).toEqual([6, null, null]);
  });

  test('signing out works with an empty first slot', async () => {
    const b = browser(server);
    await b.open();
    expect(await b.cloud.signOut()).toBe('out');
  });

  test('a Triyap that hangs delays the game by 3 seconds at most, and the account is still looked at', async () => {
    server.keep('lea', { base: 0, id: 'x', device: 'other', ago: 0, text: played(8) });
    server.check = 'soon';
    server.triyapUp = 'hangs';
    const b = browser(server);
    let open = false;
    const opening = b.open().then(() => { open = true; });
    await vi.advanceTimersByTimeAsync(3000);
    await settle();
    expect([open, b.bought()]).toEqual([true, 8]);
    await opening;
  });

  test('an account to check goes through Triyap once in a while, before playing', async () => {
    server.check = 'soon';
    const b = browser(server);
    await b.open();
    expect([b.went, b.cloud.leaving]).toEqual([['/auth/login?quiet=1'], true]);
    await b.open();
    expect([b.went.length, b.cloud.leaving, b.cloud.me?.name]).toEqual([1, false, 'lea']);
    server.check = 'now';
    server.triyapUp = false;
    await vi.advanceTimersByTimeAsync(HOUR);
    await b.open();
    expect([b.went.length, b.cloud.me]).toEqual([1, null]);
    expect(b.cloud.problem).not.toBe('');
  });

  test('signing in says so when Triyap does not answer', async () => {
    server.signedIn = null;
    const b = browser(server);
    await b.open();
    server.triyapUp = false;
    await b.cloud.signIn();
    expect([b.went, b.cloud.problem]).toEqual([[], 'triyap.com does not answer. Try again in a moment.']);
    server.triyapUp = true;
    await b.cloud.signIn();
    expect(b.went).toEqual(['/auth/login']);
  });
});

test('a browser that refuses to store says so, and is not asked again and again', async () => {
  server.keep('lea', { base: 0, id: 'x', device: 'y', ago: 0, text: played(7) });
  const b = browser(server, { refuses: true });
  await b.open();
  await b.minute();
  expect([b.loads, b.cloud.problem]).toEqual([0, 'This browser refuses to store your game. Free some space, or allow this site to store data.']);
  expect(count(server.kept('lea')!.text)).toBe(7);
});

describe('a tab left open behind', () => {
  test('what it did alone gives way to what was played elsewhere', async () => {
    const [computer, phone] = [browser(server), browser(server)];
    await computer.open();
    computer.play(1);
    await computer.cloud.leave();
    await phone.open();
    phone.play(5);
    await phone.cloud.leave();
    await vi.advanceTimersByTimeAsync(HOUR);
    computer.play(2, false);
    const returning = computer.cloud.back();
    // The page looks at its game on its own now and then, even before the account answered.
    computer.cloud.changed();
    await returning;
    expect([computer.bought(), computer.cloud.conflict, last(computer.save())]).toEqual([5, null, Date.now() - HOUR]);
    expect(computer.others('lea')).toEqual([2]);
  });

  test('the same when it was closed without being looked at', async () => {
    const [computer, phone] = [browser(server), browser(server)];
    await computer.open();
    computer.play(1);
    await computer.cloud.leave();
    await phone.open();
    phone.play(5);
    await phone.cloud.leave();
    computer.play(2, false);
    await computer.open();
    expect([computer.bought(), computer.cloud.conflict, computer.others('lea')]).toEqual([5, null, [2]]);
  });

  test('only its latest state is kept aside, and nothing when it did nothing', async () => {
    const [computer, phone] = [browser(server), browser(server)];
    await computer.open();
    computer.play(1);
    await computer.cloud.leave();
    for (const n of [10, 20, 30]) {
      await phone.open();
      phone.play(n);
      await phone.cloud.leave();
      if (n < 30) computer.play(n + 1, false);
      await computer.cloud.back();
      await computer.cloud.leave();
    }
    expect([computer.bought(), computer.others('lea'), phone.others('lea')]).toEqual([30, [21], []]);
  });

  test('what the player does before the account answered is not dropped', async () => {
    const [computer, phone] = [browser(server), browser(server)];
    await computer.open();
    computer.play(1);
    await computer.cloud.leave();
    await phone.open();
    phone.play(5);
    await phone.cloud.leave();
    const returning = computer.cloud.back();
    computer.cloud.touched();
    computer.play(2);
    await returning;
    expect([computer.bought(), count(computer.cloud.conflict?.here.text), count(computer.cloud.conflict?.there.text)]).toEqual([2, 2, 5]);
  });

  test('what it did counts when nobody played elsewhere', async () => {
    const b = browser(server);
    await b.open();
    b.play(1);
    await b.cloud.leave();
    b.play(2, false);
    await b.cloud.back();
    expect([b.bought(), b.loads]).toEqual([2, 0]);
    b.cloud.changed();
    await b.minute();
    expect(count(server.kept('lea')!.text)).toBe(2);
  });
});

describe('a game deleted on purpose', () => {
  async function erased(how: 'delete' | 'clear') {
    const b = browser(server);
    await b.open();
    b.play(5);
    await b.cloud.push();
    if (how === 'clear') b.stored.clear();
    else b.stored.delete(SAVE);
    b.cloud.deleted();
    await b.open();
    return b;
  }

  test.each(['delete', 'clear'] as const)('does not come back from the account: %s', async (how) => {
    const b = await erased(how);
    expect([b.save(), b.loads, b.stored.has('smallbang.deleted')]).toEqual([null, 0, true]);
    b.play(0);
    await b.minute();
    expect(count(server.kept('lea')!.text)).toBe(0);
    expect(b.others('lea')).toEqual([5]);
    expect(b.stored.has('smallbang.deleted')).toBe(false);
  });

  test('is set aside once, however long the new one takes to arrive', async () => {
    const b = await erased('delete');
    await b.open();
    await b.open();
    b.play(0);
    server.trouble = 'deaf';
    await b.minute();
    expect(b.stored.has('smallbang.deleted')).toBe(true);
    server.trouble = null;
    await b.open();
    expect([count(server.kept('lea')!.text), b.others('lea')]).toEqual([0, [5]]);
  });

  test('a new game that arrived, though its answer was lost, is no reason to write over what came after', async () => {
    const [computer, phone] = [await erased('delete'), browser(server)];
    computer.play(0);
    server.trouble = 'mute';
    await computer.cloud.leave();
    server.trouble = null;
    await phone.open();
    phone.play(50);
    await phone.cloud.leave();
    await computer.open();
    expect([computer.bought(), count(server.kept('lea')!.text), computer.stored.has('smallbang.deleted')]).toEqual([50, 50, false]);
  });

  test('a new game that never arrived does not replace one played elsewhere since without a question', async () => {
    const [computer, phone] = [await erased('delete'), browser(server)];
    computer.play(1);
    server.trouble = 'deaf';
    await computer.cloud.leave();
    server.trouble = null;
    await phone.open();
    phone.play(50);
    await phone.cloud.leave();
    await computer.open();
    expect([count(computer.cloud.conflict?.there.text), count(server.kept('lea')!.text)]).toEqual([50, 50]);
  });

  test('a guest leaves no mark', async () => {
    server.signedIn = null;
    const b = browser(server);
    await b.open();
    b.cloud.deleted();
    expect([...b.stored.keys()]).toEqual([]);
  });

  test('says nothing of the game of the next account', async () => {
    const b = await erased('delete');
    server.keep('sam', { base: 0, id: 'x', device: 'other', ago: 0, text: played(8) });
    server.signedIn = 'sam';
    await b.open();
    expect([b.bought(), b.stored.has('smallbang.deleted')]).toEqual([8, false]);
  });
});

describe('a game that cannot be sent', () => {
  test('damaged, with nothing on the account: it is left for the original to show', async () => {
    const b = browser(server);
    b.stored.set(SAVE, 'damaged');
    await b.open();
    await b.minute();
    expect([b.save(), b.loads, server.puts.length]).toEqual(['damaged', 0, 0]);
  });

  test('damaged, with one on the account: it is kept before it gives way', async () => {
    server.keep('lea', { base: 0, id: 'x', device: 'other', ago: 0, text: played(8) });
    const b = browser(server);
    b.stored.set(SAVE, 'damaged');
    await b.open();
    expect(b.bought()).toBe(8);
    expect(b.aside.list('lea').map((game) => [game.text, game.save])).toEqual([['damaged', null]]);
  });

  test('too large: it stays here, says so, and the account keeps its own', async () => {
    const b = browser(server);
    await b.open();
    b.play(5);
    await b.cloud.push();
    b.stored.set(SAVE, large(6));
    b.cloud.changed();
    await b.minute();
    await b.open();
    expect([b.bought(), b.loads, b.cloud.tooLarge, count(server.kept('lea')!.text)]).toEqual([6, 0, true, 5]);
    b.play(7);
    await b.minute();
    expect([b.cloud.tooLarge, count(server.kept('lea')!.text)]).toEqual([false, 7]);
  });

  test('a large push leaves without keepalive, which browsers refuse past 64 KB', async () => {
    const b = browser(server);
    await b.open();
    const sent: [number, boolean | undefined][] = [];
    b.onPut = (init) => void sent.push([(init.body as string).length, init.keepalive]);
    b.play(1);
    await b.cloud.leave();
    b.stored.set(SAVE, large(2, 60_000));
    await b.cloud.leave();
    expect(sent.map(([, keepalive]) => keepalive)).toEqual([true, false]);
    expect(sent[1]![0]).toBeGreaterThanOrEqual(60_000);
  });
});

test('with no room to set a game aside, nothing is given up', async () => {
  server.keep('lea', { base: 0, id: 'x', device: 'other', ago: 0, text: played(9) });
  const full = { full: true };
  const b = browser(server, full);
  b.stored.set(SAVE, played(2));
  await b.open();
  for (const which of ['here', 'there'] as const) {
    await b.cloud.choose(which);
    expect([b.bought(), count(server.kept('lea')!.text), b.cloud.conflict === null, b.cloud.problem !== '']).toEqual([2, 9, false, true]);
  }
  full.full = false;
  await b.cloud.choose('there');
  expect([b.bought(), b.others('lea'), b.cloud.conflict, b.cloud.problem]).toEqual([9, [2], null, '']);
});

test('sets aside ten games at most, for 30 days', async () => {
  const b = browser(server);
  for (let n = 1; n <= 11; n++) { b.aside.add(played(n), 'lea'); await vi.advanceTimersByTimeAsync(1000); }
  expect(b.others('lea')).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  await vi.advanceTimersByTimeAsync(30 * 24 * HOUR);
  expect(b.aside.list('lea')).toEqual([]);
  b.stored.set('smallbang.aside', '{"broken');
  expect(b.aside.list('lea')).toEqual([]);
});
