import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from './build.ts';
import { newPassKeys, startFakeTriyap } from './fake-triyap.ts';

// The game with its speed panel, built again at each change, its server, and a stand-in for triyap.com where any nickname signs in.
const port = Number(process.env.PORT ?? 8793);
const keys = newPassKeys();
await startFakeTriyap({ port: port + 1000, gameOrigin: `http://localhost:${port}`, privateKey: keys.privateKey });
await build({ out: fileURLToPath(new URL('../dist', import.meta.url)), speed: true, sha: 'dev', watch: true });
const server = spawn(process.execPath, ['--watch', 'src/server/index.ts'], {
  stdio: 'inherit', env: { ...process.env, PORT: String(port), TRIYAP_URL: `http://localhost:${port + 1000}`, PASS_PUBLIC_KEY: keys.publicKey },
});

const stop = (code: number): never => {
  server.kill('SIGTERM');
  process.exit(code);
};
server.on('exit', (code) => stop(code ?? 0));
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
