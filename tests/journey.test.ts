import { expect, it } from 'vitest';
import { seal } from '../src/game/seal';
import { isDamagedJourney, joined, readJourney, writeJourney, type Luggage } from '../src/journey';
import { load } from '../src/store';

const nothing = (): Luggage => {
  const { nights, sleigh, team, distance, daily, logbook } = load({ getItem: () => null });
  return { nights, sleigh, team, distance, daily, logbook };
};
const phone: Luggage = {
  nights: { hollow: { rating: 3, score: 9000, crown: true, daring: 8000, wishes: [0, 2] }, pines: { rating: 1, score: 4000 } },
  sleigh: 'aurora', team: 'huskies', distance: 5200,
  daily: { day: '2026-12-25', score: 7000, rating: 2, streak: 6 },
  logbook: { flights: 40, presents: 700, metres: 90_000, told: 500 },
};
const laptop: Luggage = {
  nights: { hollow: { rating: 2, score: 9900, wreaths: true, wishes: [1] }, harbour: { rating: 2, score: 5000 } },
  sleigh: 'classic', team: 'reindeer', distance: 6100,
  daily: { day: '2026-12-24', score: 9000, rating: 3, streak: 9 },
  logbook: { flights: 12, presents: 900, metres: 30_000, told: 0 },
};

it('takes everything along in a link', () => {
  const link = writeJourney(phone);
  expect(link).toMatch(/^journey=[\w-]+\.[a-z0-9]+$/);
  expect(readJourney(`#${link}`)).toEqual(phone);
  expect(joined(nothing(), phone)).toEqual(phone);
  expect(readJourney(writeJourney(nothing()))).toEqual(nothing());
});

it('notices a link that was cut off or changed', () => {
  const link = `#${writeJourney(phone)}`;
  for (let end = 0; end < link.length; end++) expect(readJourney(link.slice(0, end))).toBeNull();
  expect(isDamagedJourney(link.slice(0, 60))).toBe(true);
  expect(isDamagedJourney(link)).toBe(false);
  expect(isDamagedJourney('#race=1')).toBe(false);
  expect(isDamagedJourney('')).toBe(false);
});

it.each(['null', '[]', '{}', '[2,{},"classic","reindeer",0,null,null]', '[1,{},7,"reindeer",0,null,null]', 'x'])('ignores a journey that makes no sense: %s', (text) => {
  expect(readJourney(seal('journey=', btoa(text)))).toBeNull();
});

it('believes no number that cannot be', () => {
  const text = '[1,{"hollow":{"rating":9,"score":-5,"daring":"x","wishes":[7,1]},"pines":null},"classic","reindeer",1e999,{"day":"x"},{"presents":"many"}]';
  expect(readJourney(seal('journey=', btoa(text)))).toEqual({
    ...nothing(), nights: { hollow: { rating: 0, score: 0, wishes: [1] }, pines: { rating: 0, score: 0 } },
  });
});

it('keeps the best of both devices', () => {
  const both = joined(laptop, phone);
  expect(both.nights).toEqual({
    hollow: { rating: 3, score: 9900, crown: true, wreaths: true, daring: 8000, wishes: [0, 1, 2] },
    pines: { rating: 1, score: 4000 },
    harbour: { rating: 2, score: 5000 },
  });
  expect(both).toMatchObject({ sleigh: 'classic', team: 'reindeer', distance: 6100, daily: phone.daily, logbook: { flights: 40, presents: 900, metres: 90_000, told: 500 } });
});

it('counts nothing twice when the same link is opened again, and both ways lead to the same journey', () => {
  const both = joined(laptop, phone);
  expect(joined(both, phone)).toEqual(both);
  const other = joined(phone, laptop);
  expect({ ...other, sleigh: '', team: '' }).toEqual({ ...both, sleigh: '', team: '' });
});

it('knows the longer row of the same day', () => {
  const daily = { day: '2026-12-25', score: 8000, rating: 1 as const, streak: 1 };
  expect(joined({ ...laptop, daily }, phone).daily).toEqual({ day: '2026-12-25', score: 8000, rating: 2, streak: 6 });
});
