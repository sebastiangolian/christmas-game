import { expect, it } from 'vitest';
import { ENDLESS, NIGHTS } from '../src/game/nights';
import type { Result } from '../src/game/rating';
import { SLEIGHS } from '../src/game/sleighs';
import { bestOf, currentSleigh, isOpen, isUnlocked, needOf, newSleighs, nextNight, record, stillOpen, suggested, totalStars, triumphOf, type Progress, totalBeaten } from '../src/progress';
import { opponentsOf } from '../src/game/rivals';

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
  expect(progress[first.id]).toEqual({ rating: 3, score: 2000, classic: 2000 });
  expect(totalStars(progress)).toBe(3);
});

it('stays on the last night when all are done', () => {
  const progress: Progress = Object.fromEntries(NIGHTS.map((night) => [night.id, { rating: 1, score: 1 }]));
  expect(nextNight(progress)).toBe(NIGHTS.at(-1));
});

it('opens sleighs with stars, and the last ones with crowns, wreaths and windows', () => {
  const progress: Progress = {};
  expect(SLEIGHS.filter((sleigh) => isUnlocked(progress, sleigh)).map(({ id }) => id)).toEqual(['classic']);
  expect(currentSleigh(progress, 'gold').id).toBe('classic');
  for (const night of NIGHTS) record(progress, night, result(3, 1));
  expect(SLEIGHS.filter((sleigh) => !isUnlocked(progress, sleigh)).map(({ id }) => id)).toEqual(['storm', 'comet', 'slipstream', 'northwind', 'forest', 'candlelight', 'advent']);
  const before = structuredClone(progress);
  for (const night of NIGHTS) record(progress, night, { ...result(3, 0), allWreaths: true }, 'daring');
  expect(newSleighs(before, progress).map(({ id }) => id)).toEqual(['storm', 'comet', 'forest']);
  // The first two of every night bring twenty, all three bring thirty.
  for (const night of NIGHTS) record(progress, night, result(3, opponentsOf(night.id)[1]!.points + 5));
  expect(totalBeaten(progress)).toBe(20);
  expect(needOf(progress, SLEIGHS.find(({ id }) => id === 'northwind')!)).toBe('10 more beaten opponents will bring it.');
  for (const night of NIGHTS) record(progress, night, result(3, 99_999));
  expect(SLEIGHS.every((sleigh) => isUnlocked(progress, sleigh, 24))).toBe(true);
  expect(newSleighs(progress, progress, 6, 23).map(({ id }) => id)).toEqual(['candlelight']);
  expect(currentSleigh(progress, 'advent', 23).id).toBe('classic');
  expect(needOf(progress, SLEIGHS.find(({ id }) => id === 'advent')!, 20)).toBe('4 more windows of the calendar will bring it.');
  expect(currentSleigh(progress, 'gold').id).toBe('gold');
  expect(currentSleigh(progress, 'spaceship').id).toBe('classic');
  expect(newSleighs({}, { hollow: { rating: 3, score: 1 }, pines: { rating: 2, score: 1 } }).map(({ id }) => id)).toEqual(['evergreen', 'midnight']);
  expect(newSleighs(progress, progress)).toEqual([]);
});

it('gives a crown for three stars on a daring flight, and keeps it', () => {
  const progress: Progress = {};
  record(progress, first, result(3, 100));
  record(progress, first, result(2, 100), 'daring');
  expect(progress[first.id]!.crown).toBeUndefined();
  record(progress, first, result(3, 100), 'daring');
  record(progress, first, result(1, 100));
  expect(progress[first.id]!.crown).toBe(true);
  const rider = SLEIGHS.find(({ crowns }) => crowns === 5)!;
  expect(isUnlocked(progress, rider)).toBe(false);
  for (const night of NIGHTS.slice(0, 5)) record(progress, night, result(3, 100), 'daring');
  expect(isUnlocked(progress, rider)).toBe(true);
});

it('keeps the best daring score apart, because it was earned on another course', () => {
  const progress: Progress = {};
  record(progress, first, result(2, 3000));
  expect(record(progress, first, result(3, 9000), 'daring').newBest).toBe(false);
  expect(progress[first.id]).toEqual({ rating: 3, score: 3000, classic: 3000, daring: 9000, crown: true });
  expect(record(progress, first, result(1, 9500), 'daring').newBest).toBe(true);
  expect(record(progress, first, result(1, 3500)).newBest).toBe(true);
  expect(progress[first.id]).toEqual({ rating: 3, score: 3500, classic: 3500, daring: 9500, crown: true });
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
  // Every star is there: now the letters count.
  expect(suggested(all, 'classic', NIGHTS[6]!.id)).toBe(first.id);
});

it('remembers how close a night was, and leads to the closest one when every night has a star', () => {
  const flown = (delivered: number, rating: Result['rating']): Result => ({ rating, score: 1, delivered, targets: 40, share: delivered / 40, allWreaths: false });
  const progress: Progress = {};
  record(progress, first, flown(15, 0));
  expect(progress[first.id]!.missing).toBe(5);
  record(progress, first, flown(22, 1));
  expect(progress[first.id]!.missing).toBe(8);
  // A worse flight and one of the daring course change nothing.
  record(progress, first, flown(12, 0));
  record(progress, first, { ...flown(29, 1), targets: 60 }, 'daring');
  expect(progress[first.id]).toMatchObject({ rating: 1, missing: 8, missingCrown: 25 });
  // One that was lost had enough presents and still no star: they were not what was missing.
  record(progress, first, { ...flown(33, 0), lost: true });
  expect(progress[first.id]!.missing).toBe(8);
  record(progress, first, flown(29, 1));
  expect(progress[first.id]!.missing).toBe(1);
  record(progress, first, flown(37, 3));
  expect(progress[first.id]).not.toHaveProperty('missing');
  record(progress, first, flown(37, 3), 'daring');
  expect(progress[first.id]).not.toHaveProperty('missingCrown');

  const all: Progress = Object.fromEntries(NIGHTS.map(({ id }) => [id, { rating: 1, score: 1, missing: 9 }]));
  all[NIGHTS[2]!.id]!.missing = 4;
  all[NIGHTS[9]!.id]!.missing = 5;
  expect(suggested(all, 'classic', NIGHTS[9]!.id)).toBe(NIGHTS[2]!.id);
  // Somewhere else after another try, but not far away.
  expect(suggested(all, 'classic', NIGHTS[2]!.id)).toBe(NIGHTS[9]!.id);
  all[NIGHTS[2]!.id]!.missing = 1;
  expect(suggested(all, 'classic', NIGHTS[2]!.id)).toBe(NIGHTS[2]!.id);
});

it('joins what two devices know about the way to the next star', () => {
  const night = (rating: 1 | 2, missing?: number) => ({ n: { rating, score: 1, ...(missing ? { missing } : {}) } });
  expect(bestOf(night(1, 5), night(1, 3)).n!.missing).toBe(3);
  expect(bestOf(night(1, 1), night(2, 6)).n!.missing).toBe(6);
  expect(bestOf(night(2), night(1, 2)).n).not.toHaveProperty('missing');
});

it('says what a sleigh still needs', () => {
  const by = (id: string) => SLEIGHS.find((sleigh) => sleigh.id === id)!;
  expect(needOf({ [first.id]: { rating: 3, score: 1, crown: true } }, by('storm'))).toBe(`${by('storm').stars > 3 ? `${by('storm').stars - 3} more stars and ` : ''}4 more crowns will bring it.`);
  expect(needOf({ [first.id]: { rating: 2, score: 1 } }, by('evergreen'))).toBe('1 more star will bring it.');
});

it('knows what is still open when every star is there', () => {
  const all: Progress = Object.fromEntries(NIGHTS.map(({ id }) => [id, { rating: 3, score: 1 }]));
  expect(stillOpen(all, first.id)).toEqual({ id: second.id, letters: 3 });
  all[NIGHTS[4]!.id]!.wishes = [0, 2];
  expect(stillOpen(all)).toEqual({ id: NIGHTS[4]!.id, letters: 1 });
  expect(stillOpen(all, NIGHTS[4]!.id)).toEqual({ id: first.id, letters: 3 });
  for (const { id } of NIGHTS) Object.assign(all[id]!, { wishes: [0, 1, 2] });
  expect(stillOpen(all, first.id)).toEqual({ id: second.id, letters: 0 });
  for (const { id } of NIGHTS) if (id !== first.id) all[id]!.wreaths = true;
  // The only one that is left, although it was flown just now.
  expect(stillOpen(all, first.id)).toEqual({ id: first.id, letters: 0 });
  all[first.id]!.wreaths = true;
  expect(stillOpen(all)).toBeNull();
  expect(suggested(all, 'classic', NIGHTS[5]!.id)).toBe(NIGHTS[5]!.id);
});

it('tells about everything great that is complete, one after another and once', () => {
  const all = (over: Partial<Progress[string]> = {}): Progress => Object.fromEntries(NIGHTS.map(({ id }) => [id, { rating: 3, score: 1, ...over }]));
  expect(triumphOf({ ...all(), [first.id]: { rating: 2, score: 1 } }, [])).toBeNull();
  expect(triumphOf(all(), [])).toBe('stars');
  expect(triumphOf(all(), ['stars'])).toBeNull();
  expect(triumphOf(all({ crown: true, wishes: [0, 1, 2] }), ['stars'])).toBe('crowns');
  expect(triumphOf(all({ crown: true, wishes: [0, 1, 2] }), ['stars', 'crowns'])).toBe('wishes');
  expect(triumphOf(all({ classic: 99_999 }), ['stars'])).toBe('rivals');
  const full = all({ classic: 99_999, crown: true, wishes: [0, 1, 2], wreaths: true });
  expect(triumphOf(full, ['stars'])).toBe('everything');
  // Whoever has heard of everything does not hear of its parts.
  expect(triumphOf(full, ['everything'])).toBeNull();
});

it('opens Endless Night with enough stars', () => {
  expect(isOpen({ [first.id]: { rating: 3, score: 1 } }, ENDLESS)).toBe(false);
  expect(isOpen({ [first.id]: { rating: 3, score: 1 }, [second.id]: { rating: 1, score: 1 } }, ENDLESS)).toBe(true);
});
