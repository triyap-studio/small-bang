import { createPrivateKey, generateKeyPairSync, sign } from 'node:crypto';
import { createServer } from 'node:http';
import type { Pass } from '../src/server/pass.ts';

export type { Pass };

export function newPassKeys(): { privateKey: string; publicKey: string } {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  return {
    privateKey: privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64'),
    publicKey: publicKey.export({ format: 'der', type: 'spki' }).toString('base64'),
  };
}

export function signPass(privateKey: string, pass: Pass): string {
  const key = createPrivateKey({ key: Buffer.from(privateKey, 'base64'), format: 'der', type: 'pkcs8' });
  const body = Buffer.from(JSON.stringify(pass)).toString('base64url');
  return `${body}.${sign(null, Buffer.from(body), key).toString('base64url')}`;
}

/** Stands in for triyap.com while developing and testing: any nickname signs in, without a mail. */
export async function startFakeTriyap(opts: { port: number; gameOrigin: string; privateKey: string }): Promise<{ close(): Promise<void> }> {
  if (new URL(opts.gameOrigin).hostname !== 'localhost') throw new Error('the fake Triyap only works with a game on localhost');
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname === '/api/version') {
      res.writeHead(200, { 'access-control-allow-origin': '*', 'content-type': 'application/json' }).end('{"sha":"fake"}');
      return;
    }
    const state = url.searchParams.get('state') ?? '';
    if (url.pathname !== '/play/small-bang' || !/^[A-Za-z0-9_-]{43}$/.test(state)) {
      res.writeHead(404).end();
      return;
    }
    const kept = /(?:^|; )fake-triyap=([^;]*)/.exec(req.headers.cookie ?? '')?.[1];
    const quiet = url.searchParams.has('quiet');
    const nickname = (url.searchParams.get('nickname') ?? (quiet && kept ? decodeURIComponent(kept) : '')).trim().slice(0, 16);
    const back = (query: string) => res.writeHead(303, {
      location: `${opts.gameOrigin}/auth/return?${query}`,
      'set-cookie': `fake-triyap=${encodeURIComponent(nickname)}; Path=/; HttpOnly; SameSite=Lax`,
    }).end();
    if (nickname) {
      const id = `fake-${nickname.toLowerCase()}`;
      const pass = signPass(opts.privateKey, { v: 1, game: 'small-bang', use: 'play', id, nickname, state, exp: Date.now() + 60_000 });
      back(`pass=${pass}`);
    } else if (quiet) {
      back(`signed_out=1&state=${state}`);
    } else {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(`<!doctype html><html lang="en"><title>Fake Triyap</title>
<form><input type="hidden" name="state" value="${state}"><label>Triyap nickname <input name="nickname" maxlength="16" required autofocus></label>
<button>Sign in</button></form></html>`);
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(opts.port, () => resolve());
  });
  return {
    close: () => new Promise((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    }),
  };
}

if (import.meta.main) {
  const { PORT, GAME_ORIGIN, PASS_PRIVATE_KEY } = process.env;
  await startFakeTriyap({ port: Number(PORT), gameOrigin: GAME_ORIGIN!, privateKey: PASS_PRIVATE_KEY! });
}
