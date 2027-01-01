import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The version of Fundamental this game is made from. */
export const UPSTREAM = '7f76e9740a8b9982a0c0c917d0b0d7cda21e5445';
const root = fileURLToPath(new URL('..', import.meta.url));

/** Folder of the original game, built with its author's own settings, kept between runs. */
export async function original(): Promise<string> {
  const folder = `${root}.original/${UPSTREAM}`;
  if (existsSync(folder)) return folder;
  const part = `${folder}.part`;
  rmSync(part, { recursive: true, force: true });
  mkdirSync(part, { recursive: true });
  const files = execFileSync('git', ['archive', UPSTREAM], { cwd: root, maxBuffer: 1 << 30 });
  execFileSync('tar', ['-x', '-C', part], { input: files });
  await build({ entryPoints: [`${part}/Source_TS/Main.ts`], bundle: true, minify: true, target: 'esnext', outfile: `${part}/Code.js`, logLevel: 'error' });
  renameSync(part, folder);
  return folder;
}
