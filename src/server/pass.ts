import { createPublicKey, verify, type KeyObject } from 'node:crypto';
import { z } from 'zod';

const pass = z.object({
  v: z.literal(1),
  game: z.literal('small-bang'),
  use: z.enum(['play', 'forget']),
  id: z.string().min(1).max(64),
  nickname: z.string().trim().min(1).max(16),
  state: z.string().max(43),
  exp: z.number(),
});

/** What Triyap says of a player. Never their mail. */
export type Pass = Omit<z.infer<typeof pass>, 'game'> & { game: string };

export function readKey(publicKey: string): KeyObject {
  const key = createPublicKey({ key: Buffer.from(publicKey, 'base64'), format: 'der', type: 'spki' });
  if (key.asymmetricKeyType !== 'ed25519') throw new Error('the key for passes must be an Ed25519 one');
  return key;
}

/** Null unless Triyap signed it, for this game, less than a minute ago. */
export function readPass(text: string, key: KeyObject, now: number): Pass | null {
  const [body, signature, ...rest] = text.split('.');
  if (!body || !signature || rest.length > 0) return null;
  if (!verify(null, Buffer.from(body), key, Buffer.from(signature, 'base64url'))) return null;
  try {
    const read = pass.safeParse(JSON.parse(Buffer.from(body, 'base64url').toString()));
    return read.success && read.data.exp > now ? read.data : null;
  } catch {
    return null;
  }
}
