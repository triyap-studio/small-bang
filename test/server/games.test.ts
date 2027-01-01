import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { signPass } from '../../scripts/fake-triyap.ts';
import type { Kept, Push } from '../../src/shared/cloud.ts';
import { LARGEST_SAVE } from '../../src/shared/save.ts';
import { newGame, text } from '../shared/game.ts';
import { ids, passKeys, signIn, startTestServer, TRIYAP, type TestServer } from './helpers.ts';

const HOUR = 3_600_000;
const ID = 'a'.repeat(32);
const PHONE = 'd'.repeat(32);
const LAPTOP = 'e'.repeat(32);
let server: TestServer;
let lea: string;
beforeEach(async () => { server = await startTestServer(); lea = await signIn(server, 'Lea'); });
afterEach(() => server.close());

/** A game told apart by its file name. */
const game = (fileName = 'mine'): string => text({ ...newGame(), fileName });
const sized = (size: number): string => game('x'.repeat(size / 4 * 3 - JSON.stringify({ ...newGame(), fileName: '' }).length));
const put = (body: Partial<Push> | string, cookie = lea, headers: Record<string, string> = {}) =>
  fetch(`${server.at}/api/game`, {
    method: 'PUT', headers: { cookie, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify({ base: 0, id: ID, device: PHONE, ago: 0, text: game(), ...body }),
  });
const get = (cookie = lea, device = PHONE) => fetch(`${server.at}/api/game?device=${device}`, { headers: { cookie } });
const kept = async (cookie = lea) => (await (await get(cookie)).json()) as Kept | null;

test('keeps a game and numbers each push', async () => {
  expect(await kept()).toBeNull();
  const first = await put({ text: game('seven') });
  expect([first.status, await first.json()]).toEqual([200, { rev: 1 }]);
  expect(await kept()).toEqual({ rev: 1, id: ID, yours: ID, ago: 0, text: game('seven') });
  expect(await (await put({ base: 1, id: 'b'.repeat(32) })).json()).toEqual({ rev: 2 });
});

test.each(['stage1', 'stage5', 'stage6', 'vacuum'])('gives back the save %s as it came, character for character', async (name) => {
  const save = readFileSync(`e2e/saves/${name}.txt`, 'utf8');
  expect((await put({ text: save })).status).toBe(200);
  expect((await kept())!.text).toBe(save);
});

test('takes a save up to the largest size', async () => {
  expect(sized(LARGEST_SAVE)).toHaveLength(65_536);
  expect((await put({ text: sized(LARGEST_SAVE + 4) })).status).toBe(400);
  expect((await put({ text: sized(LARGEST_SAVE) + 'A' })).status).toBe(400);
  expect(await kept()).toBeNull();
  expect((await put({ text: sized(LARGEST_SAVE) })).status).toBe(200);
});

test('refuses a push that starts from an older one, and hands over what it has', async () => {
  await put({});
  await put({ base: 1, id: 'b'.repeat(32), text: game('fifty') });
  for (const base of [0, 1, 3]) {
    const res = await put({ base, text: game('nine') });
    expect([res.status, await res.json()]).toEqual([409, { rev: 2, id: 'b'.repeat(32), yours: 'b'.repeat(32), ago: 0, text: game('fifty') }]);
  }
  expect((await kept())!.text).toBe(game('fifty'));
});

test('of two first pushes at once, one wins', async () => {
  const both = await Promise.all([put({}), put({ id: 'b'.repeat(32) })]);
  expect(both.map((res) => res.status).sort()).toEqual([200, 409]);
});

test('a push from an older game when nothing is kept here starts again from one', async () => {
  expect(await (await put({ base: 41 })).json()).toEqual({ rev: 1 });
});

test('tells each device which of its pushes came last', async () => {
  await put({});
  for (let base = 1; base < 25; base++) await put({ base, id: 'b'.repeat(32), device: LAPTOP });
  const [phone, laptop, other] = await Promise.all([PHONE, LAPTOP, 'f'.repeat(32)].map(async (device) => (await get(lea, device)).json() as Promise<Kept>));
  expect([phone!.yours, laptop!.yours, other!.yours]).toEqual([ID, 'b'.repeat(32), null]);
  // One that was refused did not arrive.
  await put({ base: 1, id: 'c'.repeat(32) });
  expect((await kept())!.yours).toBe(ID);
  expect((await get(lea, 'x')).status).toBe(400);
});

test('tells how long ago a game stopped by its own clock alone', async () => {
  await put({ ago: HOUR });
  server.clock.step(HOUR);
  expect((await kept())!.ago).toBe(2 * HOUR);
  await put({ base: 1, ago: 400 * 24 * HOUR });
  expect((await kept())!.ago).toBe(30 * 24 * HOUR);
  expect((await put({ base: 2, ago: -1 })).status).toBe(400);
});

test('writes nothing that is not a game', async () => {
  await put({});
  const bad = [
    '{"base":1', 'null', { base: 1, text: '' }, { base: 1, id: 'short' }, { base: -1 }, { base: 1, device: 'x' },
    { base: 1, text: text({ ...newGame(), version: 'v9' }) }, { base: 1, text: newGame() }, { base: 1, text: undefined },
  ];
  for (const body of bad) expect((await put(body)).status).toBe(400);
  const long = JSON.stringify({ base: 1, id: ID, device: PHONE, ago: 0, text: game() });
  expect((await put(long + ' '.repeat(70_001 - long.length))).status).toBe(413);
  expect((await put(long + ' '.repeat(70_000 - long.length))).status).toBe(200);
  expect((await kept())!.rev).toBe(2);
});

test('a game is for its player alone', async () => {
  await put({ text: game('seven') });
  const sam = await signIn(server, 'Sam');
  expect(await kept(sam)).toBeNull();
  expect((await get('')).status).toBe(401);
  expect((await put({}, '')).status).toBe(401);
  for (const origin of ['https://evil.example', TRIYAP]) expect((await put({ base: 1 }, lea, { origin })).status).toBe(403);
  server.clock.step(7 * 24 * HOUR + 1);
  expect((await get()).status).toBe(401);
  expect((await put({ base: 1 })).status).toBe(401);
});

test('goes with the account', async () => {
  await put({});
  const order = signPass(passKeys.privateKey, { v: 1, game: 'small-bang', use: 'forget', id: ids('Lea'), nickname: 'Lea', state: '', exp: server.clock.now() + 60_000 });
  await fetch(`${server.at}/auth/forget`, { method: 'POST', body: order });
  expect((await get()).status).toBe(401);
  expect(await kept(await signIn(server, 'Lea'))).toBeNull();
});

test('slows down a visitor who keeps pushing', async () => {
  for (let i = 0; i < 30; i++) expect((await put({ base: i })).status).toBe(200);
  expect((await put({ base: 30 })).status).toBe(429);
});
