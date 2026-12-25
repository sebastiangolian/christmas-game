import { expect, it } from 'vitest';
import { Course } from '../src/game/course';
import { difficulty, ENDLESS, NIGHTS } from '../src/game/nights';
import { nextRank, RANKS, rankOf } from '../src/game/ranks';

it('gives a name to every long way, and always knows the next one', () => {
  expect(rankOf(2999)).toBeNull();
  expect(rankOf(3000)?.name).toBe('Night Owl');
  expect(rankOf(1e9)).toBe(RANKS.at(-1));
  expect(nextRank(0)).toBe(RANKS[0]);
  expect(nextRank(3000)).toBe(RANKS[1]);
  expect(nextRank(25_000)).toBeNull();
});

it('Endless Night never stops growing, but never becomes a wall', () => {
  let before = -1;
  for (let s = 0; s < 60_000; s += 500) {
    const now = difficulty(ENDLESS, s);
    expect(now).toBeGreaterThan(before);
    before = now;
  }
  expect(before).toBeLessThan(1.15);
  // A night that ends has nothing beyond its hardest point.
  expect(difficulty(NIGHTS[0]!, 1e6)).toBe(1);
});

it('cocoa gets rare far out', () => {
  const share = (from: number) => {
    let [cocoa, all] = [0, 0];
    for (let seed = 1; seed <= 12; seed++) {
      const course = new Course(ENDLESS, seed);
      for (let index = from; index < from + 80; index++) for (const { kind } of course.chunk(index).pickups) {
        all++;
        if (kind === 'cocoa') cocoa++;
      }
    }
    return cocoa / all;
  };
  expect(share(2)).toBeGreaterThan(0.3);
  expect(share(90)).toBeLessThan(0.24);
});
