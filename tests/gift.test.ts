import { expect, it } from 'vitest';
import { nightOf, readChallenge, writeChallenge } from '../src/game/challenge';
import { Course } from '../src/game/course';
import { TWISTS } from '../src/game/daily';
import { Flight } from '../src/game/flight';
import { GIFT_LANDS, giftCourse, giftNight, isDamagedGift, readGift, WORDS_LENGTH, writeGift } from '../src/game/gift';
import { NIGHTS } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { rate } from '../src/game/rating';
import { teamById } from '../src/game/teams';
import { Trace } from '../src/game/trace';
import { fly } from './helpers';

const present = { course: giftCourse('candy', 1, 4711), gentle: true, name: 'Zosia Ł.', words: 'Wesołych Świąt! 🎄 100% <b>magic</b>.' };

it('arrives as it was wrapped', () => {
  const link = writeGift(present);
  expect(link).toMatch(/^gift=[\w.%~!*'()-]+$/);
  expect(readGift(`#${link}`)).toEqual(present);
  expect(readGift(`#${writeGift({ ...present, name: '', words: '' })}`)).toMatchObject({ name: '', words: '' });
  // Even the longest one fits into every messenger.
  expect(writeGift({ ...present, name: 'Ż'.repeat(28), words: 'ż'.repeat(WORDS_LENGTH) }).length).toBeLessThan(1000);
});

it('keeps pictures that are joined to one, and nothing else that joins', () => {
  const words = 'From 👨‍👩‍👧 with ❤️‍🔥 and 👩🏽‍🎄';
  expect(readGift(`#${writeGift({ ...present, words })}`)!.words).toBe(words);
  expect(readGift(`#${writeGift({ ...present, words: 'a\u200Db \u200D🎄\u200D' })}`)!.words).toBe('ab 🎄');
  // Cut in the middle of a family nothing is left that joins.
  expect(readGift(`#${writeGift({ ...present, words: `${'x'.repeat(WORDS_LENGTH - 2)}👨‍👩‍👧` })}`)!.words).toBe(`${'x'.repeat(WORDS_LENGTH - 2)}👨`);
});

it('the first presents had no jellies and no buoys, and stay as they were', () => {
  for (const [land, i] of [['harbour', 2], ['candy', 6]] as const) {
    const [before, now] = [giftNight(`gift-${i}-1-4711`)!, giftNight(giftCourse(land, 1, 4711))!];
    expect(new Course(before, before.seed).spots).toEqual([]);
    expect(new Course(now, now.seed).spots.length).toBeGreaterThan(0);
    expect(new Course(before, before.seed).targetsUpTo(2000)).toEqual(new Course(now, now.seed).targetsUpTo(2000));
  }
  expect(giftNight('gift-2-1-4711-3')).toBeNull();
});

it('takes no words that hide something, and no more than there is room for', () => {
  const read = readGift(`#${writeGift({ ...present, name: ' a\u202e\n b ', words: 'x'.repeat(500) })}`)!;
  expect(read.name).toBe('a b');
  expect(read.words.length).toBe(WORDS_LENGTH);
});

it('tells a damaged present from another link', () => {
  const link = writeGift(present);
  for (const broken of [link.slice(0, -3), link.replace('4711', '4712'), 'gift=', 'gift=1.x']) {
    expect(readGift(`#${broken}`)).toBeNull();
    expect(isDamagedGift(`#${broken}`)).toBe(true);
  }
  expect(isDamagedGift('#race=1')).toBe(false);
  expect(isDamagedGift(`#${link}`)).toBe(false);
});

it('knows every land and every surprise, and nothing else', () => {
  for (const { id } of GIFT_LANDS) for (let surprise = 0; surprise <= TWISTS.length; surprise++) expect(giftNight(giftCourse(id, surprise, 7))?.name, `${id} ${surprise}`).toBeTruthy();
  for (const course of ['gift-5-0-1', `gift-0-${TWISTS.length + 1}-1`, 'gift-0-0-0', 'gift-0-0-1234567', 'gift--1-0-1', 'gift-0-0-1x', 'hollow']) expect(giftNight(course), course).toBeNull();
  // Links lead by these numbers, so they must never move.
  expect(NIGHTS.map(({ id }) => id)).toEqual(['hollow', 'pines', 'harbour', 'peaks', 'city', 'blizzard', 'candy', 'clouds', 'pole', 'newyear']);
  expect(TWISTS.map(({ name }) => name)).toEqual(['Golden night', 'Comet rain', 'Snowball fight', 'Flying start', 'Strong wind', 'Busy night', 'Hot cocoa for all']);
});

it.each(GIFT_LANDS)('a present over $name can be flown to its end', ({ id }) => {
  for (const [surprise, seed] of [[0, 11], [3, 222], [4, 3333], [6, 44444]] as const) {
    const night = giftNight(giftCourse(id, surprise, seed))!;
    const flight = new Flight(night, night.seed);
    fly(flight, autopilot);
    expect(rate(flight).rating, `${surprise} ${seed}`).toBeGreaterThanOrEqual(2);
    expect(new Course(night, night.seed).targetCount).toBeGreaterThan(15);
  }
});

it('whoever has unwrapped it can send it back as a challenge', () => {
  const night = giftNight(present.course)!;
  const flight = new Flight(night, night.seed);
  const trace = new Trace();
  fly(flight, (now) => {
    trace.follow(now);
    return autopilot(now);
  });
  trace.close(flight);
  const read = readChallenge(`#${writeChallenge({ course: night.id, level: 'classic', team: teamById('reindeer'), name: 'Ben', trace })}`)!;
  expect(read.course).toBe(present.course);
  expect(nightOf(read.course)).toEqual(night);
});
