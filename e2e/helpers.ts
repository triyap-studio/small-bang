import type { Page } from '@playwright/test';
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf',
};
export const START = new Date('2027-01-01T12:00:00Z').getTime();
export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;

export async function serve(folder: string): Promise<{ url: string; close: () => Promise<void> }> {
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    const file = join(folder, normalize(path === '/' ? '/index.html' : path));
    try {
      if (!statSync(file).isFile()) throw new Error('not a file');
    } catch { response.writeHead(404).end(); return; }
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(response);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`,
    close: () => new Promise((done) => { server.closeAllConnections(); server.close(() => done()); }),
  };
}

/** Opens the game at a fixed time that only moves when asked, with the same luck every time. */
export async function open(page: Page, url: string, save?: string, at = START): Promise<void> {
  await page.clock.install({ time: at - SECOND });
  await page.clock.pauseAt(at);
  await page.addInitScript((value) => {
    let seed = 20270101;
    Math.random = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
    // What our code reports counts as a failure too: a broken chamber closes quietly.
    const report = console.error;
    console.error = (...what) => { report(...what); setTimeout(() => { throw new Error(what.map(String).join(' ')); }); };
    // Half an hour goes by in a moment: one picture a second is enough, and the chamber still runs.
    window.requestAnimationFrame = (draw) => window.setTimeout(() => draw(performance.now()), 1000);
    window.cancelAnimationFrame = (id) => clearTimeout(id);
    if (value !== undefined && localStorage.getItem('fundamentalSave') === null) localStorage.setItem('fundamentalSave', value);
  }, save);
  await page.goto(url);
  await ready(page);
}

export async function ready(page: Page): Promise<void> {
  await page.locator('#loading').waitFor({ state: 'detached' });
}

/** Presses a button wherever it is, shown or not: only the rules decide what happens, never the layout. */
export async function press(page: Page, ...selectors: string[]): Promise<void> {
  await page.evaluate((all) => { for (const one of all) document.querySelector<HTMLElement>(one)!.click(); }, selectors);
}

/** From now on, tries every structure and upgrade of these stages every 5 seconds, or of the active stage alone. */
export async function buyEverything(page: Page, ...stages: number[]): Promise<void> {
  await page.evaluate((list) => {
    // Not the automation researches: their button changes stage when it cannot buy.
    const buttons = [...document.querySelectorAll<HTMLElement>(
      '[id^="building"], [id^="upgrade"], [id^="element"], [id^="research"]:not([id^="researchAuto"]) > input, #ASR > input',
    )].filter((button) => /^(building\d+Btn|upgrade\d+|element[1-9]\d*|)$/.test(button.id));
    const buy = (): void => { for (const button of buttons) button.click(); };
    setInterval(() => {
      if (list.length === 0) return buy();
      for (const stage of list) { document.getElementById(`stageSwitch${stage}`)!.click(); buy(); }
    }, 5000);
  }, stages);
}

type Save = Record<string, any>;
export const decode = (save: string): Save => JSON.parse(Buffer.from(save, 'base64').toString('latin1'));
export const encode = (save: Save): string => Buffer.from(JSON.stringify(save), 'latin1').toString('base64');

/** What the game keeps, after pressing its own Save button. */
export async function raw(page: Page): Promise<string> {
  await press(page, '#save');
  return (await page.evaluate(() => localStorage.getItem('fundamentalSave')))!;
}
export const saved = async (page: Page): Promise<Save> => decode(await raw(page));
