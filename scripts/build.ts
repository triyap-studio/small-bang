import { svelte } from '@sveltejs/vite-plugin-svelte';
import { execFileSync } from 'node:child_process';
import { cpSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build as bundle } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));

export interface BuildOptions {
  out: string;
  /** Adds the speed panel. Never for players. */
  speed: boolean;
  /** The commit, for the link to the source the licence asks for. */
  sha: string;
  /** Builds again at each change. */
  watch?: boolean;
}

/** The page and the pictures are copied as they are: the game looks them up by name while it runs. */
export async function build({ out, speed, sha, watch }: BuildOptions): Promise<void> {
  await bundle({
    root, configFile: false, logLevel: 'warn', publicDir: false,
    plugins: [svelte({ compilerOptions: { css: 'injected' } }), { name: 'copies', closeBundle: () => copy(out, sha) }],
    define: { DEV_SPEED: JSON.stringify(speed), BUILD_SHA: JSON.stringify(sha) },
    build: {
      outDir: out, emptyOutDir: true, target: 'es2023', sourcemap: true, watch: watch ? {} : null, chunkSizeWarningLimit: 2000,
      rollupOptions: {
        input: `${root}src/client/main.ts`,
        output: { entryFileNames: 'Code.js', chunkFileNames: 'assets/[name]-[hash].js', assetFileNames: 'assets/[name]-[hash][extname]' },
      },
    },
  });
}

/** After each build, since each one empties the folder. */
function copy(out: string, sha: string): void {
  const styles = readdirSync(root).filter((file) => /^Style.*\.css$/.test(file));
  for (const name of ['index.html', 'LICENSE', 'Used_art', 'Fonts', ...styles]) cpSync(`${root}${name}`, `${out}/${name}`, { recursive: true });
  cpSync(`${root}public`, out, { recursive: true });
  const letters = `${root}node_modules/@fontsource/familjen-grotesk`;
  for (const weight of [400, 600]) cpSync(`${letters}/files/familjen-grotesk-latin-${weight}-normal.woff2`, `${out}/Fonts/Familjen/${weight}.woff2`);
  cpSync(`${letters}/LICENSE`, `${out}/Fonts/Familjen/LICENSE`);
  writeFileSync(`${out}/source.txt`, sha);
  writeFileSync(`${out}/last_build.txt`, String(Date.now()));
}

if (import.meta.main) {
  const sha = process.env.GIT_SHA || execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  await build({ out: `${root}dist`, speed: process.argv.includes('--speed'), sha });
}
