import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { newGame, text } from '../shared/game.ts';
import { signIn, startTestServer, type TestServer } from './helpers.ts';

let folder: string;
let server: TestServer;
beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'small-bang-'));
  const staticDir = join(folder, 'dist');
  mkdirSync(join(staticDir, 'Used_art'), { recursive: true });
  cpSync('Used_art/Brown dwarf.png', join(staticDir, 'Used_art/Brown dwarf.png'));
  cpSync('LICENSE', join(staticDir, 'LICENSE'));
  cpSync('index.html', join(staticDir, 'index.html'));
  for (const name of ['source.txt', 'letters.ttf']) writeFileSync(join(staticDir, name), 'x');
  writeFileSync(join(folder, 'package.json'), 'secret');
  server = await startTestServer({ staticDir, dbPath: join(folder, 'bang.db') });
});
afterEach(async () => { await server.close(); rmSync(folder, { recursive: true }); });

/** `fetch` would tidy the path first. */
const ask = (path: string): Promise<{ status?: number; type?: string }> => new Promise((done, fail) => {
  request({ host: '127.0.0.1', port: server.port, path }, (res) => { res.resume(); done({ status: res.statusCode, type: res.headers['content-type'] }); }).on('error', fail).end();
});

test('serves the game, its pictures and its licence', async () => {
  expect(await ask('/')).toEqual({ status: 200, type: 'text/html; charset=utf-8' });
  expect(await ask('/Used_art/Brown%20dwarf.png')).toEqual({ status: 200, type: 'image/png' });
  expect(await ask('/LICENSE')).toEqual({ status: 200, type: 'text/plain; charset=utf-8' });
  expect(await ask('/source.txt')).toEqual({ status: 200, type: 'text/plain; charset=utf-8' });
  expect(await ask('/letters.ttf')).toEqual({ status: 200, type: 'font/ttf' });
});

test('serves nothing else', async () => {
  for (const path of ['/../package.json', '/%2e%2e/package.json', '/..%2fpackage.json', '/../bang.db', '/Used_art', '/nothing.png', '/%']) {
    expect((await ask(path)).status, path).toBe(404);
  }
});

test('an error tells neither the game nor the cookie', async () => {
  const cookie = await signIn(server, 'Lea');
  const other = new DatabaseSync(join(folder, 'bang.db'));
  other.exec('DROP TABLE games');
  other.close();
  const said = vi.spyOn(console, 'error').mockImplementation(() => {});
  const save = text(newGame());
  const res = await fetch(`${server.at}/api/game`, {
    method: 'PUT', headers: { cookie }, body: JSON.stringify({ base: 0, id: 'a'.repeat(32), device: 'd'.repeat(32), ago: 0, text: save }),
  });
  const lines = JSON.stringify(said.mock.calls);
  said.mockRestore();
  expect(res.status).toBe(500);
  expect(await res.text()).toBe('');
  expect(lines).toContain('request failed');
  for (const secret of [save, save.slice(0, 40), cookie, cookie.split('=')[1]!, 'Lea']) expect(lines).not.toContain(secret);
});
