import { expect, it } from 'vitest';
import { NIGHTS } from '../src/game/nights';
import type { Result } from '../src/game/rating';
import { SLEIGHS } from '../src/game/sleighs';
import { currentSleigh, isOpen, isUnlocked, needOf, newSleighs, nextNight, record, suggested, totalStars, type Progress } from '../src/progress';

const [first, second] = NIGHTS as [(typeof NIGHTS)[number], (typeof NIGHTS)[number]];
const result = (rating: Result['rating'], score: number): Result => ({ rating, score, delivered: 1, targets: 2, share: 0.5, allWreaths: false });

it('opens the next night with the first star', () => {
  const progress: Progress = {};
  expect(NIGHTS.filter((night) => isOpen(progress, night))).toEqual([first]);
  expect(record(progress, first, result(0, 900)).opened).toBeNull();
  expect(nextNight(progress)).toBe(first);
  expect(record(progress, first, result(1, 500)).opened).toBe(second);
  expect(record(progress, first, result(2, 500)).opened).toBeNull();
  expect(nextNight(progress)).toBe(second);
});

it('never loses a better result', () => {
  const progress: Progress = {};
  record(progress, first, result(3, 1000));
  expect(record(progress, first, result(1, 2000)).newBest).toBe(true);
  expect(record(progress, first, result(0, 10)).newBest).toBe(false);
  expect(progress[first.id]).toEqual({ rating: 3, score: 2000 });
  expect(totalStars(progress)).toBe(3);
});

it('stays on the last night when all are done', () => {
  const progress: Progress = Object.fromEntries(NIGHTS.map((night) => [night.id, { rating: 1, score: 1 }]));
  expect(nextNight(progress)).toBe(NIGHTS.at(-1));
});

it('opens sleighs with stars, and the last ones with crowns and wreaths', () => {
  const progress: Progress = {};
  expect(SLEIGHS.filter((sleigh) => isUnlocked(progress, sleigh)).map(({ id }) => id)).toEqual(['classic']);
  expect(currentSleigh(progress, 'gold').id).toBe('classic');
  for (const night of NIGHTS) record(progress, night, result(3, 1));
  expect(SLEIGHS.filter((sleigh) => !isUnlocked(progress, sleigh)).map(({ id }) => id)).toEqual(['storm', 'comet', 'forest']);
  const before = structuredClone(progress);
  for (const night of NIGHTS) record(progress, night, { ...result(3, 0), allWreaths: true }, true);
  expect(newSleighs(before, progress).map(({ id }) => id)).toEqual(['storm', 'comet', 'forest']);
  expect(SLEIGHS.every((sleigh) => isUnlocked(progress, sleigh))).toBe(true);
  expect(currentSleigh(progress, 'gold').id).toBe('gold');
  expect(currentSleigh(progress, 'spaceship').id).toBe('classic');
  expect(newSleighs({}, { hollow: { rating: 3, score: 1 }, pines: { rating: 2, score: 1 } }).map(({ id }) => id)).toEqual(['evergreen', 'midnight']);
  expect(newSleighs(progress, progress)).toEqual([]);
});

it('gives a crown for three stars on a daring flight, and keeps it', () => {
  const progress: Progress = {};
  record(progress, first, result(3, 100));
  record(progress, first, result(2, 100), true);
  expect(progress[first.id]!.crown).toBeUndefined();
  record(progress, first, result(3, 100), true);
  record(progress, first, result(1, 100));
  expect(progress[first.id]!.crown).toBe(true);
  const rider = SLEIGHS.find(({ crowns }) => crowns === 5)!;
  expect(isUnlocked(progress, rider)).toBe(false);
  for (const night of NIGHTS.slice(0, 5)) record(progress, night, result(3, 100), true);
  expect(isUnlocked(progress, rider)).toBe(true);
});

it('keeps the best daring score apart, because it was earned on another course', () => {
  const progress: Progress = {};
  record(progress, first, result(2, 3000));
  expect(record(progress, first, result(3, 9000), true).newBest).toBe(false);
  expect(progress[first.id]).toEqual({ rating: 3, score: 3000, daring: 9000, crown: true });
  expect(record(progress, first, result(1, 9500), true).newBest).toBe(true);
  expect(record(progress, first, result(1, 3500)).newBest).toBe(true);
  expect(progress[first.id]).toEqual({ rating: 3, score: 3500, daring: 9500, crown: true });
});

it('offers the way on first, and then the flight before or what is still missing', () => {
  const some: Progress = { [first.id]: { rating: 1, score: 1 } };
  expect(suggested(some, 'classic', first.id)).toBe(second.id);
  const all: Progress = Object.fromEntries(NIGHTS.map((night) => [night.id, { rating: 3, score: 1 }]));
  all[NIGHTS[4]!.id]!.rating = 2;
  // Another try, or the next night that has not got everything.
  expect(suggested(all, 'classic', NIGHTS[4]!.id)).toBe(NIGHTS[4]!.id);
  expect(suggested(all, 'classic', NIGHTS[2]!.id)).toBe(NIGHTS[4]!.id);
  expect(suggested(all, 'classic', NIGHTS[7]!.id)).toBe(NIGHTS[4]!.id);
  expect(suggested(all, 'classic', null)).toBe(NIGHTS[4]!.id);
  expect(suggested(all, 'classic', 'endless')).toBe('endless');
  // On daring flights the missing crowns count.
  all[first.id]!.crown = true;
  expect(suggested(all, 'daring', first.id)).toBe(second.id);
  all[NIGHTS[4]!.id]!.rating = 3;
  expect(suggested(all, 'classic', NIGHTS[6]!.id)).toBe(NIGHTS[6]!.id);
});

it('says what a sleigh still needs', () => {
  const by = (id: string) => SLEIGHS.find((sleigh) => sleigh.id === id)!;
  expect(needOf({ [first.id]: { rating: 3, score: 1, crown: true } }, by('storm'))).toBe(`${by('storm').stars > 3 ? `${by('storm').stars - 3} more stars and ` : ''}4 more crowns will bring it.`);
  expect(needOf({ [first.id]: { rating: 2, score: 1 } }, by('evergreen'))).toBe('1 more star will bring it.');
});
