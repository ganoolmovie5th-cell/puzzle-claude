import { moveTile, shufflePuzzle } from './puzzle';
import { getStars } from './stars';
import { checkUnlocked } from './achievements';
import { formatTime } from '../utils/time';
import { GRID_SIZES, Difficulty, HistoryEntry } from './types';

const positions = (s: ReturnType<typeof shufflePuzzle>) => s.tiles.map((t) => `${t.row},${t.col}`);

describe('shufflePuzzle', () => {
  it.each([3, 4, 5])('keeps a valid permutation on %ix%i', (n) => {
    const s = shufflePuzzle(n);
    expect(s.tiles).toHaveLength(n * n);
    expect(new Set(positions(s)).size).toBe(n * n);
    expect(s.tiles.every((t) => t.row >= 0 && t.row < n && t.col >= 0 && t.col < n)).toBe(true);
    expect(s.moves).toBe(0);
    expect(s.solved).toBe(false);
  });
  it('with 0 shuffle moves stays solved layout, empty tile bottom-right', () => {
    const s = shufflePuzzle(3, 0);
    const empty = s.tiles[s.emptyIndex];
    expect([empty.row, empty.col]).toEqual([2, 2]);
    s.tiles.forEach((t) => expect([t.row, t.col]).toEqual([Math.floor(t.id / 3), t.id % 3]));
  });
  it('is always solvable: parity of inversions matches blank row (3x3)', () => {
    for (let k = 0; k < 30; k++) {
      const s = shufflePuzzle(3);
      const grid: number[] = new Array(9).fill(0);
      s.tiles.forEach((t) => (grid[t.row * 3 + t.col] = t.id === s.emptyIndex ? 0 : t.id + 1));
      const flat = grid.filter((v) => v !== 0);
      let inv = 0;
      for (let i = 0; i < flat.length; i++) for (let j = i + 1; j < flat.length; j++) if (flat[i] > flat[j]) inv++;
      expect(inv % 2).toBe(0);
    }
  });
});

describe('moveTile', () => {
  const solved3 = () => shufflePuzzle(3, 0);
  it('rejects non-adjacent and diagonal moves', () => {
    expect(moveTile(solved3(), 0, 0)).toBeNull();
    expect(moveTile(solved3(), 1, 1)).toBeNull();
  });
  it('rejects clicking the empty tile itself', () => {
    expect(moveTile(solved3(), 2, 2)).toBeNull();
  });
  it('swaps with the empty tile, counts a move, and does not mutate input', () => {
    const s = solved3();
    const before = JSON.stringify(s.tiles);
    const next = moveTile(s, 2, 1)!;
    expect(next.moves).toBe(1);
    expect(JSON.stringify(s.tiles)).toBe(before);
    const empty = next.tiles[next.emptyIndex];
    expect([empty.row, empty.col]).toEqual([2, 1]);
    expect(next.solved).toBe(false);
  });
  it('detects solved state after moving back', () => {
    const s = solved3();
    const moved = moveTile(s, 2, 1)!;
    const back = moveTile(moved, 2, 2)!;
    expect(back.solved).toBe(true);
    expect(back.moves).toBe(2);
  });
});

describe('getStars', () => {
  it.each([
    ['3x3', 30000, 3], ['3x3', 30001, 2], ['3x3', 60000, 2], ['3x3', 60001, 1], ['3x3', 120000, 1], ['3x3', 120001, 0],
    ['7x7', 240000, 3], ['7x7', 1200001, 0],
  ] as [Difficulty, number, number][])('%s at %ims is %i stars', (d, ms, stars) => {
    expect(getStars(d, ms)).toBe(stars);
  });
  it('has a target for every grid size', () => {
    for (const d of Object.keys(GRID_SIZES) as Difficulty[]) expect(getStars(d, 1)).toBe(3);
  });
});

describe('formatTime', () => {
  it.each([[null, '-'], [0, '0:00'], [999, '0:00'], [5000, '0:05'], [65000, '1:05'], [3600000, '60:00']])('%s -> %s', (ms, out) => {
    expect(formatTime(ms as number | null)).toBe(out);
  });
});

describe('checkUnlocked', () => {
  const best = (o: Partial<Record<Difficulty, number | null>> = {}) => ({ '3x3': null, '4x4': null, '5x5': null, '6x6': null, '7x7': null, ...o });
  const entry = (difficulty: Difficulty, moves = 100): HistoryEntry => ({ difficulty, moves } as HistoryEntry);
  it('unlocks nothing on empty history', () => expect(checkUnlocked([], best(), [])).toEqual([]));
  it('unlocks first_solve once and skips already unlocked', () => {
    expect(checkUnlocked([entry('3x3')], best(), []).map((a) => a.id)).toContain('first_solve');
    expect(checkUnlocked([entry('3x3')], best(), ['first_solve']).map((a) => a.id)).not.toContain('first_solve');
  });
  it('speed achievement requires strictly under 30s', () => {
    expect(checkUnlocked([], best({ '3x3': 29999 }), []).map((a) => a.id)).toContain('speed_3x3');
    expect(checkUnlocked([], best({ '3x3': 30000 }), []).map((a) => a.id)).not.toContain('speed_3x3');
  });
});
