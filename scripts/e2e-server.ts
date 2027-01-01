import { fileURLToPath } from 'node:url';
import { createServer } from '../src/server/server.ts';
import { newPassKeys, startFakeTriyap } from './fake-triyap.ts';

// The built game with its real server, a database that vanishes with it, and a stand-in for triyap.com.
const port = Number(process.env.PORT ?? 8797);
const keys = newPassKeys();
await startFakeTriyap({ port: port + 1000, gameOrigin: `http://localhost:${port}`, privateKey: keys.privateKey });
await createServer({
  port, now: Date.now, staticDir: fileURLToPath(new URL('../dist', import.meta.url)),
  triyapUrl: `http://localhost:${port + 1000}`, passPublicKey: keys.publicKey,
});
