import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { LARGEST_SAVE, movedTo, readSave, summary } from '../../src/shared/save.ts';
import { newGame, text } from './game.ts';

test('a new game is read', () => {
  const save = readSave(text(newGame()));
  expect(save).toMatchObject({ text: text(newGame()), updated: 1798804800000, started: 1798804800000, online: 0, stage: 1, progress: 0, untouched: true });
});

test('a game is untouched until something was bought or won', () => {
  const changes: ((game: ReturnType<typeof newGame>) => void)[] = [
    (game) => { game.buildings[1][1].true = 1; },
    (game) => { game.upgrades[1][2] = 1; },
    (game) => { game.stage.resets = 1; },
    (game) => { game.stage.current = 2; },
    (game) => { game.progress.main = 1; },
    (game) => { game.discharge.current = 1; },
    (game) => { game.inflation.vacuum = true; },
  ];
  for (const change of changes) {
    const game = newGame();
    change(game);
    expect(readSave(text(game))?.untouched, String(change)).toBe(false);
  }
});

test.each(['stage1', 'stage2', 'stage3', 'stage4', 'stage5', 'stage6', 'vacuum'])('the prepared save %s is read', (name) => {
  expect(readSave(readFileSync(`e2e/saves/${name}.txt`, 'utf8'))?.untouched).toBe(false);
});

const without = (change: (game: any) => void): string => { const game = newGame(); change(game); return text(game); };
test.each<[string, string]>([
  ['nothing', ''],
  ['not base64', '{"version":"v0.3.0"}'],
  ['not JSON', btoa('hello')],
  ['a list', btoa('[]')],
  ['null', btoa('null')],
  ['no inflation', without((game) => { delete game.inflation; })],
  ['no time', without((game) => { delete game.time; })],
  ['a date that is not one', without((game) => { game.time.updated = null; })],
  ['a date far outside', without((game) => { game.time.updated = 1e300; })],
  ['no start', without((game) => { game.time.started = 'x'; })],
  ['no stage', without((game) => { game.stage = { current: 9 }; })],
  ['no progress', without((game) => { delete game.progress; })],
  ['another version', without((game) => { game.version = 'v1.0.0'; })],
  ['a version that is not text', without((game) => { game.version = 3; })],
])('refused: %s', (_, value) => {
  expect(readSave(value)).toBeNull();
});

test('a save is refused past the largest size', () => {
  const sized = (size: number): string => {
    const game = newGame();
    game.fileName = '';
    game.fileName = 'x'.repeat(size / 4 * 3 - JSON.stringify(game).length);
    return text(game);
  };
  expect(sized(LARGEST_SAVE)).toHaveLength(65_536);
  expect(readSave(sized(LARGEST_SAVE))).not.toBeNull();
  expect(readSave(sized(LARGEST_SAVE + 4))).toBeNull();
});

test('moving a game in time changes nothing else', () => {
  const game = newGame();
  game.fileName = String.fromCharCode(...new TextEncoder().encode('é ∞ <b>'));
  const moved = JSON.parse(atob(movedTo(text(game), 1_800_000_000_000)));
  expect(moved).toEqual({ ...game, time: { ...game.time, updated: 1_800_000_000_000 } });
});

test('a game is told by its stage, its progress and the time played', () => {
  const game = newGame();
  game.stage.current = 3;
  game.progress.main = 5;
  game.time.online = 3_700_999;
  expect(summary(readSave(text(game))!)).toEqual({ stage: 'Accretion', progress: 5, played: 3700 });
  const names = [1, 2, 3, 4, 5, 6].map((current) => { game.stage.current = current; return summary(readSave(text(game))!).stage; });
  expect(names).toEqual(['Microworld', 'Submerged', 'Accretion', 'Interstellar', 'Intergalactic', 'Abyss']);
});
