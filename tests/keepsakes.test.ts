import { describe, expect, it } from 'vitest';
import { KEEPSAKES, keepsakeName, keepsakes, newKeepsakes } from '../src/game/keepsakes';
import { NIGHTS } from '../src/game/nights';
import type { Progress } from '../src/progress';
import { buildOrnament } from '../src/render/models/ornaments';

describe('keepsakes', () => {
  it('has a piece with a name of its own for every night', () => {
    expect(KEEPSAKES).toHaveLength(NIGHTS.length);
    expect(new Set(KEEPSAKES.map(keepsakeName)).size).toBe(NIGHTS.length);
    expect(KEEPSAKES.map(keepsakeName)).not.toContain(undefined);
  });

  it('hangs a piece for a night with a star, always in the same place', () => {
    const progress: Progress = { hollow: { rating: 0, score: 50 }, pines: { rating: 1, score: 9 }, city: { rating: 3, score: 9, crown: true } };
    expect(keepsakes(progress)).toEqual([{ id: 'pines', place: 1, golden: false }, { id: 'city', place: 4, golden: true }]);
    expect(keepsakes({})).toEqual([]);
  });

  it('knows what a flight has brought', () => {
    const before: Progress = { hollow: { rating: 2, score: 9 }, pines: { rating: 1, score: 9 } };
    expect(newKeepsakes(before, { ...before, pines: { rating: 3, score: 99 } })).toEqual([]);
    expect(newKeepsakes(before, { ...before, harbour: { rating: 1, score: 9 } })).toEqual([{ id: 'harbour', place: 2, golden: false }]);
    // The same piece again, now in its golden ring.
    expect(newKeepsakes(before, { ...before, hollow: { rating: 3, score: 9, crown: true } })).toEqual([{ id: 'hollow', place: 0, golden: true }]);
  });

  it.each(KEEPSAKES)('makes a piece for %s that is easy to see and hangs around its middle', (id) => {
    for (const golden of [false, true]) {
      const geometry = buildOrnament(id, golden);
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      expect(max.x - min.x).toBeGreaterThan(1.1);
      expect(max.y).toBeLessThan(2.6);
      expect(min.y).toBeGreaterThan(-2.2);
      expect(Math.abs(max.x + min.x)).toBeLessThan(0.3);
    }
  });
});
