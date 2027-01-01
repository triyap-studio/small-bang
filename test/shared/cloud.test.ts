import { expect, test } from 'vitest';
import { decide, type Kept, type Link } from '../../src/shared/cloud.ts';
import { readSave, type Save } from '../../src/shared/save.ts';
import { newGame, text } from './game.ts';

const fresh = readSave(text(newGame()))!;
const game = newGame();
game.buildings[1][1].true = 3;
const played = readSave(text(game))!;
const kept = (rev: number, id = 'theirs'): Kept => ({ rev, id, yours: null, ago: 0, text: played.text });
const link = (over: Partial<Link> = {}): Link => ({ who: 'lea', rev: 5, sent: ['mine'], last: null, device: 'd', dirty: false, ...over });

test.each<[string, Save | null, Link | null, Kept | null, string]>([
  ['a guest who played, nothing kept', played, null, null, 'send'],
  ['a guest who did not play, nothing kept', fresh, null, null, 'send'],
  ['a guest who did not play', fresh, null, kept(5), 'take'],
  ['a new browser', null, null, kept(5), 'take'],
  ['a new browser, nothing kept', null, null, null, 'fresh'],
  ['a guest who played', played, null, kept(5), 'choose'],
  ['nothing new anywhere', played, link(), kept(5), 'keep'],
  ['played here since', played, link({ dirty: true }), kept(5), 'send'],
  ['played elsewhere since', played, link(), kept(6), 'take'],
  ['played here and elsewhere', played, link({ dirty: true }), kept(6), 'choose'],
  ['our own push, whose answer was lost', played, link(), kept(6, 'mine'), 'keep'],
  ['our own push, and played since', played, link({ dirty: true }), kept(6, 'mine'), 'send'],
  ['closed right after a push that arrived, then played elsewhere', played, link({ dirty: true, last: 'mine' }), { ...kept(9), yours: 'mine' }, 'take'],
  ['the same, but played here after it', played, link({ dirty: true, last: null }), { ...kept(9), yours: 'mine' }, 'choose'],
  ['closed right after a push that never arrived, then played elsewhere', played, link({ dirty: true, last: 'mine' }), { ...kept(9), yours: 'older' }, 'choose'],
  ['an older copy was put back on the server', played, link(), kept(4), 'send'],
  ['the server lost it', played, link(), null, 'send'],
  ['the browser lost it', null, link(), kept(5), 'take'],
  ['the game of someone else', played, link({ who: 'sam', dirty: true }), kept(5), 'take'],
  ['the game of someone else, nothing kept', played, link({ who: 'sam', dirty: true }), null, 'fresh'],
  ['the same number, from someone else', played, link({ who: 'sam' }), kept(5), 'take'],
])('%s', (_, local, from, there, expected) => {
  expect(decide(local, from, 'lea', there, false)).toBe(expected);
  // Having deleted a game changes nothing for someone else's account.
  if (from?.who !== 'lea') expect(decide(local, from, 'lea', there, true)).toBe(expected);
});

test.each<[string, Save | null, Kept | null, string]>([
  ['the game it knew is on the account', fresh, kept(5), 'send'],
  ['its own last push, whose answer was lost', fresh, kept(6, 'mine'), 'send'],
  ['nothing on the account', fresh, null, 'send'],
  ['an older copy was put back on the server', fresh, kept(4), 'send'],
  ['the new game not started yet', null, kept(5), 'send'],
  ['one played elsewhere since', played, kept(9), 'choose'],
  ['one played elsewhere since, the new game not started yet', null, kept(9), 'take'],
])('a deleted game is replaced on the account, unless it went on elsewhere: %s', (_, local, there, expected) => {
  expect(decide(local, link({ dirty: true }), 'lea', there, true)).toBe(expected);
});
