import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { build } from '../scripts/build.ts';

const root = mkdtempSync(join(tmpdir(), 'small-bang-'));
const plain = join(root, 'plain');
const fast = join(root, 'fast');
beforeAll(async () => {
  await build({ out: plain, speed: false, sha: 'abc123' });
  await build({ out: fast, speed: true, sha: 'abc123' });
}, 60_000);
afterAll(() => rmSync(root, { recursive: true }));

const read = (file: string): string => readFileSync(join(plain, file), 'utf8');
const scripts = (folder: string): string => readdirSync(folder, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.js')).map((file) => readFileSync(join(folder, file), 'utf8')).join('\n');

describe('the built game', () => {
  test('holds everything the page asks for', () => {
    for (const file of ['index.html', 'Code.js', 'assets', 'Used_art/Atom.png', 'Used_art/SVG/Files.svg', 'Fonts/Inter/License.txt', 'Style.css', 'Style_Phone.css', 'Style_PhoneMini.css', 'icon.svg', 'theme.css', 'Fonts/Familjen/400.woff2', 'Fonts/Familjen/600.woff2', 'Fonts/Familjen/LICENSE']) {
      expect(statSync(join(plain, file)).size, file).toBeGreaterThan(0);
    }
  });
  test('comes with the licence, untouched', () => {
    expect(read('LICENSE')).toBe(readFileSync('LICENSE', 'utf8'));
  });
  test('is called Small Bang and sends nobody to the Discord of the original', () => {
    const page = read('index.html');
    expect(page).toContain('<title>Small Bang</title>');
    expect(page).toContain('href="icon.svg"');
    expect(page).toContain('<script src="Code.js" type="module"></script>');
    expect(page.toLowerCase()).not.toContain('discord');
    expect(scripts(plain).toLowerCase()).not.toContain('discord');
  });
  test('tells which version it is', () => {
    expect(read('source.txt')).toBe('abc123');
    expect(Math.abs(Number(read('last_build.txt')) - Date.now())).toBeLessThan(120_000);
    expect(scripts(plain)).toContain('/tree/abc123');
  });
  test('has the speed panel only when asked', () => {
    expect(scripts(plain)).not.toContain('speedBoost');
    expect(scripts(fast)).toContain('speedBoost');
  });
});
