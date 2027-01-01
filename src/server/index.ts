import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from './server.ts';

const dist = fileURLToPath(new URL('../../dist', import.meta.url));

const server = await createServer({
  port: Number(process.env.PORT ?? 8793),
  now: Date.now,
  version: process.env.GIT_SHA,
  dbPath: process.env.DB_PATH ?? fileURLToPath(new URL('../../data/bang.db', import.meta.url)),
  staticDir: existsSync(dist) ? dist : undefined,
  clientIpHeader: process.env.CLIENT_IP_HEADER,
  triyapUrl: process.env.TRIYAP_URL || undefined,
  passPublicKey: process.env.PASS_PUBLIC_KEY || undefined,
  secureCookies: process.env.SITE_URL?.startsWith('https:'),
});
console.log(`Small Bang listening on http://localhost:${server.port}`);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void server.close().then(() => process.exit(0)));
}
