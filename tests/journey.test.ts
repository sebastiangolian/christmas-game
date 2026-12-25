import { expect, it } from 'vitest';
import { NIGHTS } from '../src/game/nights';
import { seal } from '../src/game/seal';
import { isDamagedJourney, joined, readJourney, writeJourney, type Luggage } from '../src/journey';
import { load } from '../src/store';

const TODAY = '2026-12-25';

const nothing = (): Luggage => {
  const { nights, sleigh, team, distance, dawn, daily, windows, logbook } = load({ getItem: () => null });
  return { nights, sleigh, team, distance, dawn, daily, windows, logbook };
};
const phone: Luggage = {
  nights: { hollow: { rating: 3, score: 9000, classic: 7000, crown: true, daring: 8000, wishes: [0, 2] }, pines: { rating: 1, score: 4000 } },
  sleigh: 'aurora', team: 'huskies', distance: 5200, dawn: 3100,
  daily: { day: '2026-12-25', score: 7000, rating: 2, streak: 6 },
  windows: { '2026-12': '...................002012' },
  logbook: { flights: 40, presents: 700, metres: 90_000, told: 500, friends: 4 },
};
const laptop: Luggage = {
  nights: { hollow: { rating: 2, score: 9900, classic: 6000, wreaths: true, wishes: [1] }, harbour: { rating: 2, score: 5000 } },
  sleigh: 'classic', team: 'reindeer', distance: 6100, dawn: 900,
  daily: { day: '2026-12-18', score: 9000, rating: 3, streak: 9 },
  windows: { '2026-12': '.........1111111113.1' },
  logbook: { flights: 12, presents: 900, metres: 30_000, told: 0, friends: 4 },
};

it('takes everything along in a link', () => {
  const link = writeJourney(phone, TODAY);
  expect(link).toMatch(/^journey=[\w-]+\.[a-z0-9]+$/);
  expect(readJourney(`#${link}`, TODAY)).toEqual(phone);
  expect(joined(nothing(), phone)).toEqual(phone);
  expect(readJourney(writeJourney(nothing(), TODAY), TODAY)).toEqual(nothing());
});

it('notices a link that was cut off or changed', () => {
  const link = `#${writeJourney(phone, TODAY)}`;
  for (let end = 0; end < link.length; end++) expect(readJourney(link.slice(0, end), TODAY)).toBeNull();
  expect(isDamagedJourney(link.slice(0, 60), TODAY)).toBe(true);
  expect(isDamagedJourney(link, TODAY)).toBe(false);
  expect(isDamagedJourney('#race=1', TODAY)).toBe(false);
  expect(isDamagedJourney('', TODAY)).toBe(false);
});

it.each(['null', '[]', '{}', '[2,{},"classic","reindeer",0,null,null]', '[1,{},7,"reindeer",0,null,null]', 'x'])('ignores a journey that makes no sense: %s', (text) => {
  expect(readJourney(seal('journey=', btoa(text)), TODAY)).toBeNull();
});

/** A link with any content, as a stranger could write it. */
const forged = (...content: unknown[]): string => seal('journey=', btoa(JSON.stringify([1, ...content])).replace(/\+/g, '-').replace(/\//g, '_'));
const daily = (day: string, streak: number, score = 5000) => ({ day, score, rating: 1 as const, streak });

it('believes no number that cannot be', () => {
  const nights = { hollow: { rating: 9, score: -5, daring: 'x', wishes: [7, 1] }, pines: null, harbour: { rating: 3, score: 1e300, classic: 1e300, daring: 1e300 } };
  const logbook = { flights: 1e300, presents: 1e300, metres: 1e300, told: 1e300 };
  expect(readJourney(forged(nights, 'classic', 'reindeer', 1e300, daily(TODAY, 5, 1e300), logbook), TODAY)).toEqual({
    ...nothing(), nights: { hollow: { rating: 0, score: 0, wishes: [1] }, pines: { rating: 0, score: 0 }, harbour: { rating: 3, score: 0 } },
  });
});

it('takes only nights, sleighs and teams that the game has', () => {
  const night = { rating: 3, score: 9 };
  const odd = JSON.parse(`{"hollow":${JSON.stringify(night)},"\\u00f3":${JSON.stringify(night)},"moon":{},"constructor":{},"__proto__":{"rating":3}}`) as object;
  const read = readJourney(forged(odd, '\u00f3', 'constructor', 0, null, null), TODAY)!;
  expect(read).toEqual({ ...nothing(), nights: { hollow: night } });
  // What came in can go out again, also when storage holds something odd.
  expect(readJourney(writeJourney({ ...read, sleigh: '\u2603', nights: { ...read.nights, '\u0142': { rating: 1, score: 1 } } }, TODAY), TODAY)).toEqual(read);
  for (const nights of ['x'.repeat(50), [night], 7]) expect(readJourney(forged(nights, 'classic', 'reindeer', 0, null, null), TODAY)).toEqual(nothing());
});

it('refuses a link longer than any journey, and has room for a complete one', () => {
  expect(readJourney(forged({ note: 'x'.repeat(9000) }, 'classic', 'reindeer', 0, null, null), TODAY)).toBeNull();
  const nights = Object.fromEntries(NIGHTS.map(({ id }) => [id, { rating: 3 as const, score: 123_456, classic: 123_456, daring: 123_456, wreaths: true, crown: true, wishes: [0, 1, 2] }]));
  const link = writeJourney({ ...phone, nights }, TODAY);
  // Some messengers cut whatever is longer than 2000 letters, and the address comes in front of it.
  expect(link.length).toBeLessThan(1850);
  expect(readJourney(link, TODAY)?.nights).toEqual(nights);
});

it.each([['9999-99-99', 1], ['2026-02-31', 1], ['2027-01-20', 1], ['2026-12-27', 1], [TODAY, 26], [TODAY, 0], [TODAY, 1.5], ['2026-11-30', 1]])('knows that a row up to %s of %d days cannot be', (day, streak) => {
  expect(readJourney(forged({}, 'classic', 'reindeer', 0, daily(day, streak), null), TODAY)!.daily).toBeNull();
});

it.each([
  ['touch', daily('2026-12-24', 9), daily(TODAY, 1), 10],
  ['overlap', daily('2026-12-23', 5), daily(TODAY, 4), 7],
  ['lie inside each other', daily('2026-12-23', 2), daily(TODAY, 9), 9],
  ['end on the same day', daily(TODAY, 3), daily(TODAY, 6), 6],
  ['have a gap', daily('2026-12-22', 9), daily(TODAY, 2), 2],
  ['reach tomorrow, in another part of the world', daily(TODAY, 3), daily('2026-12-26', 1), 4],
])('joins two rows of days that %s', (_, one, other, streak) => {
  const both = joined({ ...laptop, daily: one }, { ...phone, daily: other });
  expect(both.daily).toMatchObject({ day: other.day, streak });
  expect(joined({ ...phone, daily: other }, { ...laptop, daily: one }).daily).toEqual(both.daily);
  expect(joined(both, { ...phone, daily: other }).daily).toEqual(both.daily);
});

it('keeps the best of both devices', () => {
  const both = joined(laptop, phone);
  expect(both.nights).toEqual({
    hollow: { rating: 3, score: 9900, classic: 7000, crown: true, wreaths: true, daring: 8000, wishes: [0, 1, 2] },
    pines: { rating: 1, score: 4000 },
    harbour: { rating: 2, score: 5000 },
  });
  expect(both).toMatchObject({ sleigh: 'classic', team: 'reindeer', distance: 6100, dawn: 3100, daily: phone.daily, logbook: { flights: 40, presents: 900, metres: 90_000, told: 500, friends: 4 } });
});

it('counts nothing twice when the same link is opened again, and both ways lead to the same journey', () => {
  const both = joined(laptop, phone);
  expect(joined(both, phone)).toEqual(both);
  const other = joined(phone, laptop);
  expect({ ...other, sleigh: '', team: '' }).toEqual({ ...both, sleigh: '', team: '' });
});

it('knows the best of the same day', () => {
  expect(joined({ ...laptop, daily: daily(TODAY, 1, 8000) }, phone).daily).toEqual({ day: '2026-12-25', score: 8000, rating: 2, streak: 6, longest: 6 });
  expect(joined({ ...laptop, daily: { ...daily(TODAY, 1, 8000), longest: 9 } }, phone).daily?.longest).toBe(9);
});

it('joins the calendars window by window', () => {
  expect(joined(phone, laptop).windows).toEqual({ '2026-12': '.........1111111113012012' });
  // A link from before the calendar knows the days in a row.
  expect(readJourney(forged({}, 'classic', 'reindeer', 0, daily(TODAY, 3), null), TODAY)?.windows).toEqual({ '2026-12': `${'.'.repeat(22)}001` });
  expect(readJourney(forged({}, 'classic', 'reindeer', 0, null, null), TODAY)?.windows).toEqual({});
  // Neither days before the game nor days to come. Another device may be a day ahead.
  const odd = { '2026-11': '333', '2026-12': '3'.repeat(31), '2027-01': '3', '2026-13': '3', moon: '3', '2026-10': 7 };
  expect(readJourney(forged({}, 'classic', 'reindeer', 0, null, null, odd), TODAY)?.windows).toEqual({ '2026-12': '3'.repeat(26) });
});
