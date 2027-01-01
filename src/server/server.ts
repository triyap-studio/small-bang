import { createServer as createHttpServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { z } from 'zod';
import { readSave } from '../shared/save.ts';
import { answer, createAccounts, readBody } from './accounts.ts';
import { visitorOf } from './address.ts';
import { openDb } from './db.ts';
import { bucketsBy } from './limits.ts';
import { readKey } from './pass.ts';
import { serveStatic } from './static.ts';

export interface ServerOptions {
  port: number;
  now: () => number;
  dbPath?: string;
  staticDir?: string;
  /** The deployed commit, for the pipeline to check. */
  version?: string;
  /** The header a proxy puts the visitor's address in. Only safe when nothing else can reach the server. */
  clientIpHeader?: string;
  /** Without these two there are only guests. */
  triyapUrl?: string;
  /** SPKI, base64. */
  passPublicKey?: string;
  /** Set when the site is served over https. */
  secureCookies?: boolean;
}

export interface GameServer {
  port: number;
  close(): Promise<void>;
}

/** A save, and what goes with it. */
const LARGEST_PUSH = 70_000;
const DRAWN = /^[0-9a-f]{32}$/;
const push = z.object({
  base: z.number().int().nonnegative(),
  id: z.string().regex(DRAWN),
  device: z.string().regex(DRAWN),
  ago: z.number().nonnegative(),
  text: z.string().refine((text) => readSave(text) !== null),
});

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

const CLEAN_EVERY_MS = 3_600_000;

export async function createServer(opts: ServerOptions): Promise<GameServer> {
  const { now } = opts;
  // Before the database: a server that cannot start must leave it alone.
  if (opts.passPublicKey) readKey(opts.passPublicKey);
  const db = openDb(opts.dbPath ?? ':memory:', now);
  const mayAuth = bucketsBy(1, 60, now);
  const mayPush = bucketsBy(0.5, 30, now);

  /** Browsers name the origin of every write; triyap.com is the same site to them, so its cookies would come along. */
  const ownPage = ({ headers: { origin, host } }: IncomingMessage): boolean =>
    !origin || (URL.canParse(origin) && new URL(origin).host === host);
  const accounts = createAccounts({
    people: db.people, triyapUrl: opts.triyapUrl, publicKey: opts.passPublicKey, secure: opts.secureCookies ?? false, now, ownPage,
  });
  const headers: Record<string, string> = {
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'same-origin',
    'content-security-policy': [
      "default-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "worker-src 'self' blob:",
      ['connect-src', "'self'", accounts.triyap].filter(Boolean).join(' '), "frame-ancestors 'none'",
    ].join('; '),
    ...(opts.secureCookies ? { 'strict-transport-security': 'max-age=31536000' } : {}),
  };

  /** Nobody, when Triyap has not vouched for them in too long. */
  function player(req: IncomingMessage): string | null {
    const session = accounts.session(req);
    return session && session.check !== 'now' ? session.id : null;
  }
  async function putGame(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (!ownPage(req)) return answer(res, 403);
    if (!mayPush(visitorOf(req, opts.clientIpHeader))) return answer(res, 429);
    const text = await readBody(req, LARGEST_PUSH);
    if (text === null) return answer(res, 413);
    const sent = push.safeParse(parse(text));
    // Asked once all is read: an account may be erased meanwhile.
    const who = player(req);
    if (!who) return answer(res, 401);
    if (!sent.success) return answer(res, 400);
    const done = db.games.put(who, sent.data);
    if (done === 'stale') answer(res, 409, db.games.get(who, sent.data.device));
    else answer(res, 200, done);
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
    const path = (req.url ?? '/').split('?', 1)[0]!;
    const route = `${req.method} ${path}`;
    if (route === 'GET /api/version') return answer(res, 200, { sha: opts.version || 'dev' });
    if (path.startsWith('/auth/') && !mayAuth(visitorOf(req, opts.clientIpHeader))) return answer(res, 429);
    if (await accounts.handle(req, res)) return;
    if (route === 'GET /api/game') {
      const who = player(req);
      if (!who) return answer(res, 401);
      const device = new URLSearchParams(req.url!.split('?')[1]).get('device') ?? '';
      return DRAWN.test(device) ? answer(res, 200, db.games.get(who, device)) : answer(res, 400);
    }
    if (route === 'PUT /api/game') return putGame(req, res);
    if (path.startsWith('/api/') || !opts.staticDir) return answer(res, 404);
    await serveStatic(opts.staticDir, req, res);
  }

  const http = createHttpServer((req, res) => {
    handle(req, res).catch((error: Error) => {
      // The name only: a message could quote what was sent.
      console.error('request failed:', error.name);
      if (!res.headersSent) answer(res, 500);
      else res.end();
    });
  });
  const cleanUp = (): void => {
    try {
      db.people.cleanUp();
    } catch (error) {
      console.error('clean up failed:', (error as Error).name);
    }
  };
  cleanUp();
  const cleaning = setInterval(cleanUp, CLEAN_EVERY_MS);
  await new Promise<void>((resolve, reject) => {
    http.once('error', reject);
    http.listen(opts.port, () => resolve());
  });

  return {
    port: (http.address() as AddressInfo).port,
    close: () => new Promise((resolve) => {
      clearInterval(cleaning);
      http.close(() => {
        db.close();
        resolve();
      });
      http.closeIdleConnections();
    }),
  };
}
