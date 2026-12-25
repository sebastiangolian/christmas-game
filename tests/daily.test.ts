import { describe, expect, it } from 'vitest';
import { Course } from '../src/game/course';
import { dailyFlight, dayBefore, dayOf, isNewYear, recordDaily, seasonOf, streakOn, TWISTS } from '../src/game/daily';
import { Flight } from '../src/game/flight';
import { RULES } from '../src/game/rules';
import { autopilot } from '../src/game/pilot';
import { rate } from '../src/game/rating';
import { load, save } from '../src/store';
import { fly } from './helpers';
import { human, SKILLS } from './human';

const days = Array.from({ length: 63 }, (_, i) => dayOf(new Date(2026, 11, 1 + i)));

describe("today's flight", () => {
  it('is the same all day and different from the days around it', () => {
    expect(dailyFlight('2026-12-24').night).toEqual(dailyFlight('2026-12-24').night);
    days.slice(1).forEach((day, i) => {
      const [before, now] = [dailyFlight(days[i]!), dailyFlight(day)];
      expect(now.night.land, day).not.toBe(before.night.land);
      expect(now.twist, day).not.toBe(before.twist);
      expect(now.night.seed, day).not.toBe(before.night.seed);
    });
  });

  it('lets off fireworks on the last day of the year, and only then', () => {
    const festive = Array.from({ length: 400 }, (_, i) => dayOf(new Date(2026, 11, 1 + i))).filter((day) => dailyFlight(day).night.land === 'newyear');
    expect(festive).toEqual(['2026-12-31', '2027-12-31']);
    expect(dailyFlight('2026-12-31').night.ending).toBeUndefined();
  });

  it('visits every land and every twist in two months', () => {
    const flights = days.map(dailyFlight);
    expect(new Set(flights.map(({ twist }) => twist)).size).toBe(TWISTS.length);
    expect(new Set(flights.map(({ night }) => night.land)).size).toBeGreaterThanOrEqual(8);
  });

  // A whole year. Month by month, because a busy computer needs its time for so many flights.
  it.each(Array.from({ length: 12 }, (_, month) => month))('can be finished with stars on every day, month %i', (month) => {
    for (let i = 0; i < 31; i++) {
      const day = dayOf(new Date(2026, 11 + month, 1 + i));
      const { night, twist } = dailyFlight(day);
      // The autopilot is no master of snowballs; then a person has to show that it can be done.
      const done = [autopilot, human(SKILLS.regular, 1), human(SKILLS.regular, 2)].some((player) => {
        const flight = new Flight(night, night.seed);
        fly(flight, player);
        return flight.phase === 'arrived' && rate(flight).rating >= 2;
      });
      expect(done, `${day} ${twist.name} in ${night.land}`).toBe(true);
    }
  });

  it.each(TWISTS)('can be won by a child on a gentle flight: $name', (twist) => {
    const nights = Array.from({ length: 168 }, (_, i) => dailyFlight(dayOf(new Date(2026, 11, 24 + i)))).filter((flight) => flight.twist === twist);
    const lost = nights.filter(({ night }, i) => {
      const flight = new Flight(night, night.seed, RULES.gentle);
      fly(flight, human(SKILLS.child, i));
      return flight.phase === 'lost';
    });
    expect(lost.length / nights.length, twist.name).toBeLessThanOrEqual(0.25);
  });

  it('has only golden chimneys on a golden night', () => {
    const golden = days.map(dailyFlight).find(({ twist }) => twist.name === 'Golden night')!.night;
    expect(new Course(golden, golden.seed).targetsUpTo(1e9).every(({ target }) => target!.gold)).toBe(true);
  });
});

it('flights get a rhythm from a day on, and those before stay as they were', () => {
  const days = Array.from({ length: 80 }, (_, i) => dayOf(new Date(2026, 11, 1 + i)));
  const flights = days.map((day) => ({ day, ...dailyFlight(day) }));
  for (const { day, night } of flights) if (day < '2026-12-27') expect(night.rhythm, day).toBeUndefined();
  const later = flights.filter(({ day }) => day >= '2026-12-27');
  expect(later.filter(({ night }) => night.rhythm).length).toBeGreaterThan(later.length / 3);
  // Whoever flies straight on in a volley could not get out of the way there.
  for (const { night, twist } of later) if (twist.name === 'Snowball fight' || ['peaks', 'pines'].includes(night.land)) expect(night.rhythm).toBeUndefined();
});

it('knows what time of the year it is', () => {
  const said = (day: string) => seasonOf(`2026-${day}`);
  expect(said('12-01')).toBe('23 nights until Christmas Eve');
  expect(said('12-23')).toBe('1 night until Christmas Eve');
  for (const day of ['12-24', '12-25', '12-26']) expect(said(day)).toBe('Christmas Eve, one hour before dawn');
  expect(said('12-27')).toContain('before New Year');
  expect(said('12-31')).toContain('midnight');
  expect(said('01-06')).toContain('new year');
  for (const day of ['01-07', '07-15', '11-30']) expect(said(day)).toBe('Somewhere it is always Christmas Eve');
  expect(['2026-12-28', '2026-12-29', '2027-01-14', '2027-01-15'].map(isNewYear)).toEqual([false, true, true, false]);
});

describe('days in a row', () => {
  it('knows the day before, also in a new month and a new year', () => {
    expect(dayBefore('2027-01-01')).toBe('2026-12-31');
    expect(dayBefore('2028-03-01')).toBe('2028-02-29');
    expect(dayOf(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('counts up from day to day, once a day, and starts again after a break', () => {
    let record = recordDaily(null, '2026-12-23', { score: 500, rating: 1 });
    expect(record.streak).toBe(1);
    record = recordDaily(record, '2026-12-24', { score: 900, rating: 3 });
    record = recordDaily(record, '2026-12-24', { score: 300, rating: 2 });
    expect(record).toEqual({ day: '2026-12-24', score: 900, rating: 3, streak: 2, longest: 2 });
    expect(streakOn(record, '2026-12-25')).toBe(2);
    expect(streakOn(record, '2026-12-26')).toBe(0);
    // The longest row stays in memory.
    expect(recordDaily(record, '2026-12-26', { score: 1, rating: 1 })).toMatchObject({ streak: 1, longest: 2 });
  });

  it('survives a clock that goes back, such as on a journey to the west', () => {
    const record = { day: '2026-12-25', score: 900, rating: 3 as const, streak: 2 };
    expect(recordDaily(record, '2026-12-24', { score: 100, rating: 0 })).toEqual(record);
    expect(streakOn(record, '2026-12-24')).toBe(2);
    expect(recordDaily(record, '2026-12-26', { score: 100, rating: 1 }).streak).toBe(3);
    // A clock that was years ahead must not stop the daily flights for years.
    expect(recordDaily({ ...record, day: '2031-01-01' }, '2026-12-24', { score: 100, rating: 1 })).toEqual({ day: '2026-12-24', score: 100, rating: 1, streak: 1, longest: 2 });
  });

  it('is remembered, and nonsense is not', () => {
    const memory = { value: null as string | null, getItem() { return this.value; }, setItem(_: string, next: string) { this.value = next; } };
    const daily = { day: '2026-12-24', score: 900, rating: 3 as const, streak: 2 };
    save({ ...load(memory), daily }, memory);
    expect(load(memory).daily).toEqual(daily);
    for (const bad of ['7', '{"day":"soon","score":1,"rating":1,"streak":1}', '{"day":"2026-12-24","score":"x","rating":1,"streak":1}', '{"day":"2026-12-24","score":1,"rating":9,"streak":1}']) {
      expect(load({ getItem: () => `{"daily":${bad}}` }).daily, bad).toBeNull();
    }
  });
});
