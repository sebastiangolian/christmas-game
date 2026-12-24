import { describe, expect, it } from 'vitest';
import { Course } from '../src/game/course';
import { dailyFlight, dayBefore, dayOf, recordDaily, streakOn, TWISTS } from '../src/game/daily';
import { Flight } from '../src/game/flight';
import { autopilot } from '../src/game/pilot';
import { rate } from '../src/game/rating';
import { load, save } from '../src/store';
import { fly } from './helpers';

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

  it('visits every land and every twist in two months', () => {
    const flights = days.map(dailyFlight);
    expect(new Set(flights.map(({ twist }) => twist)).size).toBe(TWISTS.length);
    expect(new Set(flights.map(({ night }) => night.land)).size).toBeGreaterThanOrEqual(8);
  });

  it('can be finished with stars on every day', () => {
    for (const day of days.slice(0, 28)) {
      const { night, twist } = dailyFlight(day);
      const flight = new Flight(night, night.seed);
      fly(flight, autopilot);
      expect(flight.phase, `${day} ${twist.name} in ${night.land}`).toBe('arrived');
      expect(rate(flight).rating, `${day} ${twist.name} in ${night.land}: ${flight.delivered} of ${flight.presentCount}`).toBeGreaterThanOrEqual(2);
    }
  });

  it('has golden chimneys only on a golden night', () => {
    const golden = days.map(dailyFlight).find(({ twist }) => twist.name === 'Golden night')!.night;
    expect(new Course(golden, golden.seed).targetsUpTo(1e9).slice(4).every(({ target }) => target!.gold)).toBe(true);
  });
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
    expect(record).toEqual({ day: '2026-12-24', score: 900, rating: 3, streak: 2 });
    expect(streakOn(record, '2026-12-25')).toBe(2);
    expect(streakOn(record, '2026-12-26')).toBe(0);
    expect(recordDaily(record, '2026-12-26', { score: 1, rating: 1 }).streak).toBe(1);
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
