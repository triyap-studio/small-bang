import type { IncomingMessage, ServerResponse } from 'node:http';
import { SESSION_MS, type People, type Session } from './db.ts';
import { newToken } from './identity.ts';
import { readKey, readPass } from './pass.ts';

const START_MS = 30 * 60_000;
const PASS_BYTES = 4096;
const STATE = /^[A-Za-z0-9_-]{43}$/;

export interface AccountsOptions {
  people: People;
  /** Without both of these there are only guests. */
  triyapUrl?: string;
  publicKey?: string;
  /** On https: the cookies are then sealed to this very host. */
  secure: boolean;
  now(): number;
  /** True for a request made by a page of this game. */
  ownPage(req: IncomingMessage): boolean;
}

export interface Accounts {
  /** Where players sign in; null when there are only guests. */
  triyap: string | null;
  /** True when the request was for here. */
  handle(req: IncomingMessage, res: ServerResponse): Promise<boolean>;
  session(req: IncomingMessage): Session | null;
}

/** Null when it is longer than `limit` bytes. */
export async function readBody(req: IncomingMessage, limit: number): Promise<string | null> {
  // Before reading: giving up halfway closes the line, and the answer with it.
  if (Number(req.headers['content-length']) > limit) return null;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > limit) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString();
}

export function answer(res: ServerResponse, status: number, body?: unknown, headers: Record<string, string> = {}): void {
  res.setHeader('cache-control', 'no-store');
  if (body === undefined) res.writeHead(status, headers).end();
  else res.writeHead(status, { 'content-type': 'application/json', ...headers }).end(JSON.stringify(body));
}

export function createAccounts(opts: AccountsOptions): Accounts {
  const { people, now } = opts;
  const triyap = opts.triyapUrl && opts.publicKey ? { url: new URL(opts.triyapUrl).origin, key: readKey(opts.publicKey) } : null;
  const prefix = opts.secure ? '__Host-' : '';
  const SESSION = `${prefix}bang.session`;
  const start = (state: string) => `${prefix}bang.go.${state.slice(0, 8)}`;
  /** Numbers that came back, until no pass can carry them any more. */
  const used = new Map<string, number>();

  const set = (name: string, value: string, ms: number) =>
    `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${ms / 1000}${opts.secure ? '; Secure' : ''}`;
  const clear = (name: string) => set(name, '', 0);
  function read(req: IncomingMessage, name: string): string | undefined {
    for (const part of (req.headers.cookie ?? '').split(';')) {
      const at = part.indexOf('=');
      if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim() || undefined;
    }
    return undefined;
  }
  /** Whether this browser left from here with that number. */
  const left = (req: IncomingMessage, state: string): boolean => STATE.test(state) && read(req, start(state)) === state;
  function useOnce(state: string, until: number): boolean {
    for (const [old, end] of used) if (end <= now()) used.delete(old);
    if (used.has(state)) return false;
    used.set(state, until);
    return true;
  }
  const go = (res: ServerResponse, location: string, cookies: string[] = []) =>
    void res.writeHead(303, { location, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'set-cookie': cookies }).end();

  function login(query: URLSearchParams, res: ServerResponse): void {
    const state = newToken();
    go(res, `${triyap!.url}/play/small-bang?state=${state}${query.has('quiet') ? '&quiet=1' : ''}`, [set(start(state), state, START_MS)]);
  }

  function comeBack(req: IncomingMessage, query: URLSearchParams, res: ServerResponse): void {
    const token = read(req, SESSION);
    if (query.has('signed_out')) {
      const state = query.get('state') ?? '';
      if (!left(req, state)) return go(res, '/');
      if (token) people.signOut(token);
      return go(res, '/', [clear(start(state)), clear(SESSION)]);
    }
    const pass = readPass(query.get('pass') ?? '', triyap!.key, now());
    if (pass?.use !== 'play' || !left(req, pass.state) || !useOnce(pass.state, pass.exp)) {
      return go(res, people.session(token) ? '/' : '/?sign_in=failed');
    }
    const session = people.signIn(pass.id, pass.nickname);
    if (token) people.signOut(token);
    go(res, '/', [clear(start(pass.state)), set(SESSION, session, SESSION_MS)]);
  }

  async function forget(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const { origin } = req.headers;
    if (origin && origin !== triyap!.url) return answer(res, 403);
    const pass = readPass((await readBody(req, PASS_BYTES)) ?? '', triyap!.key, now());
    const cors = { 'access-control-allow-origin': triyap!.url };
    if (pass?.use !== 'forget') return answer(res, 403, undefined, cors);
    people.forget(pass.id);
    answer(res, 204, undefined, cors);
  }

  function whoAmI(req: IncomingMessage, res: ServerResponse): void {
    const token = read(req, SESSION);
    const me = people.session(token);
    try {
      if (me && people.touch(token!)) res.setHeader('set-cookie', set(SESSION, token!, SESSION_MS));
    } catch {
      // A full disk or a long lock must not keep anyone from playing; the next visit tries again.
    }
    answer(res, 200, { me, triyap: triyap?.url ?? null });
  }

  function logout(req: IncomingMessage, res: ServerResponse): void {
    if (!opts.ownPage(req)) return answer(res, 403);
    const token = read(req, SESSION);
    if (token) people.signOut(token);
    answer(res, 204, undefined, { 'set-cookie': clear(SESSION) });
  }

  return {
    triyap: triyap?.url ?? null,
    session: (req) => people.session(read(req, SESSION)),
    async handle(req, res) {
      const [path = '/', search] = (req.url ?? '/').split('?', 2);
      const query = new URLSearchParams(search);
      const route = `${req.method} ${path}`;
      if (route === 'GET /api/me') whoAmI(req, res);
      else if (!path.startsWith('/auth/')) return false;
      else if (!triyap) answer(res, 404);
      else if (route === 'GET /auth/login') login(query, res);
      else if (route === 'GET /auth/return') comeBack(req, query, res);
      else if (route === 'POST /auth/forget') await forget(req, res);
      else if (route === 'POST /auth/logout') logout(req, res);
      else answer(res, 404);
      return true;
    },
  };
}
