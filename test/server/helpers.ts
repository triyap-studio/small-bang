import { newPassKeys, signPass } from '../../scripts/fake-triyap.ts';
import { createServer, type ServerOptions } from '../../src/server/server.ts';

export const TRIYAP = 'https://triyap.test';
export const passKeys = newPassKeys();
/** The Triyap id behind a test nickname. */
export const ids = (name: string) => `t-${name.toLowerCase()}`;

/** The cookies an answer leaves in the browser, as it would send them back. */
export const cookiesOf = (res: Response) =>
  res.headers.getSetCookie().filter((line) => !line.includes('Max-Age=0')).map((line) => line.split(';')[0]!).join('; ');

export type TestServer = Awaited<ReturnType<typeof startTestServer>>;

export async function startTestServer(opts: Partial<ServerOptions> = {}) {
  let time = 1_800_000_000_000;
  const clock = { now: () => time, step: (ms: number) => void (time += ms) };
  const server = await createServer({ triyapUrl: TRIYAP, passPublicKey: passKeys.publicKey, ...opts, port: 0, now: clock.now });
  return { ...server, clock, at: `http://127.0.0.1:${server.port}` };
}

/** Signs in the way a browser does; returns the cookie of the session. */
export async function signIn(server: TestServer, name: string): Promise<string> {
  const left = await fetch(`${server.at}/auth/login`, { redirect: 'manual' });
  const state = new URL(left.headers.get('location')!).searchParams.get('state')!;
  const pass = signPass(passKeys.privateKey, {
    v: 1, game: 'small-bang', use: 'play', id: ids(name), nickname: name, state, exp: server.clock.now() + 60_000,
  });
  return cookiesOf(await fetch(`${server.at}/auth/return?pass=${pass}`, { redirect: 'manual', headers: { cookie: cookiesOf(left) } }));
}
