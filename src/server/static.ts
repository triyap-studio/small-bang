import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { basename, extname, resolve, sep } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

/** The original's pictures and letters are many, and keep their names: a day without asking again. */
function cacheFor(path: string): string {
  if (path.startsWith('/assets/')) return 'public, max-age=31536000, immutable';
  return /^\/(Used_art|Fonts)\//.test(path) ? 'public, max-age=86400' : 'no-cache';
}

export async function serveStatic(root: string, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const notFound = () => void res.writeHead(404).end();
  if (req.method !== 'GET' && req.method !== 'HEAD') return notFound();
  let path: string;
  try {
    path = decodeURIComponent((req.url ?? '/').split('?')[0]!);
  } catch {
    return notFound();
  }
  const isPage = path === '/';
  const base = resolve(root);
  const file = resolve(base, '.' + (isPage ? '/index.html' : path));
  if (!file.startsWith(base + sep)) return notFound();
  try {
    const body = await readFile(file);
    res.writeHead(200, {
      'content-type': basename(file) === 'LICENSE' ? TYPES['.txt'] : TYPES[extname(file)] ?? 'application/octet-stream',
      'cache-control': cacheFor(path),
      'x-content-type-options': 'nosniff',
    });
    res.end(body);
  } catch {
    notFound();
  }
}
