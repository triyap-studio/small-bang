import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Kept, Push } from '../shared/cloud.ts';
import { hashToken, newPersonId, newToken } from './identity.ts';

const DAY = 86_400_000;
export const SESSION_MS = 90 * DAY;
/** How long a session may go without Triyap saying the account still stands: asked for, then demanded. */
const CHECK_SOON_MS = DAY;
const CHECK_NOW_MS = 7 * DAY;
/** No game sleeps that long: further back tells nothing. */
const LONGEST_AGO = 30 * DAY;

/** `id` is ours: the number Triyap knows someone by never reaches a page. */
export interface Session { id: string; name: string; check: 'no' | 'soon' | 'now' }

export interface People {
  session(token: string | undefined): Session | null;
  /** Prolongs a session, once a day at most; true when its cookie is to be sent again. */
  touch(token: string): boolean;
  /** Returns the token of a new session. */
  signIn(triyapId: string, nickname: string): string;
  signOut(token: string): void;
  /** Erases all that is held about someone. */
  forget(triyapId: string): void;
  /** Drops the sessions that are over, and what was noted of devices long gone. */
  cleanUp(): void;
}

export interface Games {
  get(personId: string, device: string): Kept | null;
  /** 'stale' when it does not go on from what is kept: nothing is written then. */
  put(personId: string, push: Push): { rev: number } | 'stale';
}

export interface Db {
  people: People;
  games: Games;
  close(): void;
}

interface SessionRow { id: string; name: string; checked_at: number; touched_at: number }

export function openDb(path: string, now: () => number): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  // A backup may hold the file for a moment; wait rather than fail.
  const db = new DatabaseSync(path, { timeout: 2000 });
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS people(
      id TEXT PRIMARY KEY, triyap_id TEXT UNIQUE NOT NULL, name TEXT NOT NULL, seen_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(
      token_hash TEXT PRIMARY KEY, person_id TEXT NOT NULL, expires_at INTEGER NOT NULL,
      touched_at INTEGER NOT NULL, checked_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS games(
      person_id TEXT PRIMARY KEY, rev INTEGER NOT NULL, push_id TEXT NOT NULL, save TEXT NOT NULL,
      as_of INTEGER NOT NULL, updated_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS pushes(
      person_id TEXT NOT NULL, device TEXT NOT NULL, push_id TEXT NOT NULL, at INTEGER NOT NULL,
      PRIMARY KEY(person_id, device));
  `);
  const bySession = db.prepare(`SELECT p.id, p.name, s.checked_at, s.touched_at
    FROM sessions s JOIN people p ON p.id = s.person_id WHERE s.token_hash = ? AND s.expires_at > ?`);
  const prolong = db.prepare('UPDATE sessions SET touched_at = ?, expires_at = ? WHERE token_hash = ?');
  const seen = db.prepare('UPDATE people SET seen_at = ? WHERE id = ?');
  const know = db.prepare(`INSERT INTO people VALUES(?, ?, ?, ?)
    ON CONFLICT(triyap_id) DO UPDATE SET name = excluded.name, seen_at = excluded.seen_at RETURNING id`);
  const addSession = db.prepare('INSERT INTO sessions VALUES(?, ?, ?, ?, ?)');
  const dropSession = db.prepare('DELETE FROM sessions WHERE token_hash = ?');
  const dropOld = db.prepare('DELETE FROM sessions WHERE expires_at <= ?');
  const byTriyap = db.prepare('SELECT id FROM people WHERE triyap_id = ?');
  const dropOf = ['DELETE FROM sessions WHERE person_id = ?', 'DELETE FROM games WHERE person_id = ?', 'DELETE FROM pushes WHERE person_id = ?', 'DELETE FROM people WHERE id = ?'].map((sql) => db.prepare(sql));
  const arrived = db.prepare(`INSERT INTO pushes VALUES(?, ?, ?, ?)
    ON CONFLICT(person_id, device) DO UPDATE SET push_id = excluded.push_id, at = excluded.at`);
  const dropPushes = db.prepare('DELETE FROM pushes WHERE at <= ?');
  const gameOf = db.prepare(`SELECT rev, push_id, save, as_of,
    (SELECT p.push_id FROM pushes p WHERE p.person_id = g.person_id AND p.device = ?) AS yours FROM games g WHERE person_id = ?`);
  const goOn = db.prepare(`UPDATE games SET rev = rev + 1, push_id = ?, save = ?, as_of = ?, updated_at = ?
    WHERE person_id = ? AND rev = ? RETURNING rev`);
  const begin = db.prepare('INSERT INTO games VALUES(?, 1, ?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING rev');

  function together<T>(work: () => T): T {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  const find = (token: string) => bySession.get(hashToken(token), now()) as SessionRow | undefined;

  return {
    people: {
      session(token) {
        const row = token ? find(token) : undefined;
        if (!row) return null;
        const age = now() - row.checked_at;
        return { id: row.id, name: row.name, check: age <= CHECK_SOON_MS ? 'no' : age <= CHECK_NOW_MS ? 'soon' : 'now' };
      },
      touch(token) {
        const row = find(token);
        if (!row || now() - row.touched_at < DAY) return false;
        prolong.run(now(), now() + SESSION_MS, hashToken(token));
        seen.run(now(), row.id);
        return true;
      },
      signIn: (triyapId, nickname) => together(() => {
        const { id } = know.get(newPersonId(), triyapId, nickname, now()) as { id: string };
        const token = newToken();
        addSession.run(hashToken(token), id, now() + SESSION_MS, now(), now());
        return token;
      }),
      signOut: (token) => void dropSession.run(hashToken(token)),
      forget(triyapId) {
        const row = byTriyap.get(triyapId) as { id: string } | undefined;
        if (!row) return;
        together(() => { for (const drop of dropOf) drop.run(row.id); });
        // The journal beside the file still holds what was deleted.
        db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      },
      cleanUp() {
        dropOld.run(now());
        dropPushes.run(now() - SESSION_MS);
      },
    },
    games: {
      get(personId, device) {
        const row = gameOf.get(device, personId) as { rev: number; push_id: string; yours: string | null; save: string; as_of: number } | undefined;
        if (!row) return null;
        const ago = Math.min(LONGEST_AGO, Math.max(0, now() - row.as_of));
        return { rev: row.rev, id: row.push_id, yours: row.yours, ago, text: row.save };
      },
      put: (personId, { base, id, device, ago, text }) => together(() => {
        const asOf = now() - Math.min(LONGEST_AGO, ago);
        const row = goOn.get(id, text, asOf, now(), personId, base) ?? begin.get(personId, id, text, asOf, now());
        if (!row) return 'stale';
        arrived.run(personId, device, id, now());
        return row as { rev: number };
      }),
    },
    close: () => db.close(),
  };
}
