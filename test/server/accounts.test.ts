import { generateKeyPairSync } from 'node:crypto';
import { afterEach, describe, expect, test } from 'vitest';
import { signPass, type Pass } from '../../scripts/fake-triyap.ts';
import { cookiesOf, ids, passKeys, signIn, startTestServer, TRIYAP, type TestServer } from './helpers.ts';

const DAY = 86_400_000;
let server: TestServer;
afterEach(() => server.close());

const get = (path: string, cookie = '') => fetch(server.at + path, { redirect: 'manual', headers: { cookie } });
const post = (path: string, body: string, headers: Record<string, string> = {}) => fetch(server.at + path, { method: 'POST', body, headers });
const me = async (cookie: string) => (await (await get('/api/me', cookie)).json()) as { me: { id: string; name: string; check: string } | null; triyap: string | null };

/** Leaves for Triyap: the number it is given, and the cookie that remembers it. */
async function leave(query = '') {
  const res = await get(`/auth/login${query}`);
  const target = new URL(res.headers.get('location')!);
  return { target, state: target.searchParams.get('state')!, cookie: cookiesOf(res) };
}
const pass = (state: string, over: Partial<Pass> = {}, key = passKeys.privateKey) =>
  signPass(key, { v: 1, game: 'small-bang', use: 'play', id: 't-ada', nickname: 'Ada', state, exp: server.clock.now() + 60_000, ...over });
const back = async (text: string, cookie: string) => {
  const res = await get(`/auth/return?pass=${encodeURIComponent(text)}`, cookie);
  return { res, to: res.headers.get('location') };
};

describe('coming back from Triyap', () => {
  test('opens a session, and never tells the page the number Triyap knows', async () => {
    server = await startTestServer();
    const { target, state, cookie } = await leave();
    expect(target.origin + target.pathname).toBe(`${TRIYAP}/play/small-bang`);
    expect((await leave('?quiet=1')).target.searchParams.get('quiet')).toBe('1');
    const { res, to } = await back(pass(state), cookie);
    expect([res.status, to]).toEqual([303, '/']);
    const [session] = res.headers.getSetCookie().filter((line) => line.startsWith('bang.session='));
    for (const part of ['HttpOnly', 'SameSite=Lax', 'Path=/', 'Max-Age=7776000']) expect(session).toContain(part);
    const answer = await me(cookiesOf(res));
    expect(answer).toEqual({ me: { id: expect.stringMatching(/^[0-9a-f]{32}$/), name: 'Ada', check: 'no' }, triyap: TRIYAP });
  });

  test('refuses a pass that is not for this browser, this game, this use and this minute', async () => {
    server = await startTestServer();
    const { state, cookie } = await leave();
    const other = await leave();
    const good = pass(state);
    const [body, signature] = good.split('.') as [string, string];
    const forged = `${Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, 'base64url').toString()), id: 't-bo' })).toString('base64url')}.${signature}`;
    const stranger = generateKeyPairSync('ed25519').privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64');
    const bad = {
      'another key': pass(state, {}, stranger), changed: forged, late: pass(state, { exp: server.clock.now() }),
      'another game': pass(state, { game: 'goo-to-zoo' }), 'to forget': pass(state, { use: 'forget' }),
      'another browser': pass(other.state), 'a number that starts alike': pass(state.slice(0, 8) + other.state.slice(8)), empty: '', nonsense: 'a.b.c',
    };
    for (const [why, text] of Object.entries(bad)) expect((await back(text, cookie)).to, why).toBe('/?sign_in=failed');
    const { res, to } = await back(good, cookie);
    expect(to).toBe('/');
    // The number serves once, even for a browser that kept its cookie.
    expect((await back(good, cookie)).to).toBe('/?sign_in=failed');
    // Going back, or reloading, once signed in is no mistake to talk about.
    expect((await back(good, cookiesOf(res))).to).toBe('/');
  });

  test('two tabs may sign in at once', async () => {
    server = await startTestServer();
    const [one, two] = [await leave(), await leave()];
    const both = `${one.cookie}; ${two.cookie}`;
    expect((await back(pass(two.state), both)).to).toBe('/');
    expect((await back(pass(one.state), both)).to).toBe('/');
  });

  test('closes the session when Triyap says nobody is signed in, for a number it gave', async () => {
    server = await startTestServer();
    const session = await signIn(server, 'Ada');
    const { state, cookie } = await leave();
    await get(`/auth/return?signed_out=1&state=${'a'.repeat(43)}`, `${session}; ${cookie}`);
    expect((await me(session)).me).not.toBeNull();
    await get(`/auth/return?signed_out=1&state=${state}`, `${session}; ${cookie}`);
    expect((await me(session)).me).toBeNull();
  });
});

test('the same account is the same person on two devices, by its latest name', async () => {
  server = await startTestServer();
  const phone = await signIn(server, 'Ada');
  const laptop = await signIn(server, 'Ada');
  expect((await me(phone)).me!.id).toBe((await me(laptop)).me!.id);
  const { state, cookie } = await leave();
  await back(pass(state, { nickname: 'Countess' }), cookie);
  expect((await me(phone)).me!.name).toBe('Countess');
});

test('cookies are for https only on the real site', async () => {
  server = await startTestServer({ secureCookies: true });
  const { state, cookie } = await leave();
  expect(cookie).toBe(`__Host-bang.go.${state.slice(0, 8)}=${state}`);
  const lines = (await back(pass(state), cookie)).res.headers.getSetCookie();
  expect(lines.some((line) => line.startsWith('__Host-bang.session='))).toBe(true);
  for (const line of lines) expect(line).toContain('Secure');
});

test('a session goes on with each visit, and asks to be checked', async () => {
  server = await startTestServer();
  const phone = await signIn(server, 'Ada');
  const laptop = await signIn(server, 'Ada');
  server.clock.step(DAY + 1);
  const visit = await get('/api/me', phone);
  expect(visit.headers.get('set-cookie')).toContain('Max-Age=7776000');
  expect(await visit.json()).toMatchObject({ me: { check: 'soon' } });
  expect((await get('/api/me', phone)).headers.get('set-cookie')).toBeNull();
  server.clock.step(6 * DAY);
  expect((await me(phone)).me!.check).toBe('now');
  expect((await post('/auth/logout', '', { cookie: phone })).status).toBe(204);
  expect((await me(phone)).me).toBeNull();
  expect((await me(laptop)).me).not.toBeNull();
  // That was a visit too: 90 days from there.
  server.clock.step(89 * DAY);
  expect((await get('/api/version')).status).toBe(200);
  server.clock.step(DAY);
  expect((await me(laptop)).me).toBeNull();
});

test('takes orders from its own pages only', async () => {
  server = await startTestServer();
  const cookie = await signIn(server, 'Ada');
  // triyap.com is the same site to a browser, so its cookies come along.
  for (const origin of ['https://evil.example', TRIYAP]) expect((await post('/auth/logout', '', { cookie, origin })).status).toBe(403);
  expect((await me(cookie)).me?.name).toBe('Ada');
  expect((await post('/auth/logout', '', { cookie, origin: server.at })).status).toBe(204);
});

test('forgets someone when Triyap asks, and lets nobody else ask', async () => {
  server = await startTestServer();
  const session = await signIn(server, 'Ada');
  const ask = (text: string, origin = TRIYAP) => post('/auth/forget', text, { origin });
  const order = pass('', { id: ids('Ada'), use: 'forget' });
  expect((await ask(pass('', { id: ids('Ada') }))).status).toBe(403);
  expect((await ask('nonsense')).status).toBe(403);
  expect((await ask(order, 'https://evil.example')).status).toBe(403);
  expect((await me(session)).me).not.toBeNull();
  const res = await ask(order);
  expect([res.status, res.headers.get('access-control-allow-origin')]).toEqual([204, TRIYAP]);
  expect((await me(session)).me).toBeNull();
  // Someone who never played here is forgotten just as well.
  expect((await ask(order)).status).toBe(204);
});

test('slows down a visitor who keeps asking', async () => {
  server = await startTestServer();
  for (let i = 0; i < 60; i++) expect((await get('/auth/login')).status).toBe(303);
  expect((await get('/auth/login')).status).toBe(429);
  server.clock.step(1000);
  expect((await get('/auth/login')).status).toBe(303);
});

test('without a key there are only guests', async () => {
  server = await startTestServer({ passPublicKey: undefined });
  expect((await get('/auth/login')).status).toBe(404);
  expect(await me('')).toEqual({ me: null, triyap: null });
});

test('every answer says what a page may do, and which version this is', async () => {
  server = await startTestServer({ version: 'abc', secureCookies: true });
  const res = await get('/api/version');
  expect(await res.json()).toEqual({ sha: 'abc' });
  expect(Object.fromEntries(res.headers)).toMatchObject({
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'same-origin',
    'strict-transport-security': 'max-age=31536000',
    'content-security-policy': `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' ${TRIYAP}; frame-ancestors 'none'`,
  });
});
