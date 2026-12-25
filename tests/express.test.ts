import { describe, expect, it } from 'vitest';
import { EXPRESS_X, WAGONS } from '../src/game/express';
import { Flight, type Controls } from '../src/game/flight';
import { RULES } from '../src/game/rules';
import { ENDLESS, NIGHTS, type Night } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { rate } from '../src/game/rating';
import { hasTrack } from '../src/game/track';
import { fly } from './helpers';
import { human, SKILLS } from './human';

const calm: Night = { ...NIGHTS[0]!, hazards: { cloud: 1 }, hazardGap: [1e9, 1e9] };
/** Stays at the right edge and throws whenever an open car is under the ring. */
const conductor = (y: number) => (flight: Flight): Controls => ({ x: 0, y: 0, goal: { x: 15, y }, throwing: flight.aim.wagon !== null });

describe('the Christmas express', () => {
  it.each([10, 15, 21])('can be filled in one meeting at a height of %i metres', (y) => {
    const flight = new Flight(calm, 1);
    const events = fly(flight, conductor(y), 26);
    expect(events.filter(({ type }) => type === 'loaded').length).toBeGreaterThanOrEqual(WAGONS.length);
    expect(events.filter(({ type }) => type === 'express').length).toBeGreaterThanOrEqual(1);
    // Every present that was meant for a car has reached it.
    expect(events.some(({ type }) => type === 'wasted')).toBe(false);
  });

  it('is a choice: about as many points as the chimneys, but fewer stars', () => {
    for (const night of NIGHTS.filter((item) => hasTrack(item, 1))) {
      const [plain, train] = [false, true].map((wantsTrain) => {
        const all = [1, 2, 3, 4, 5, 6].map((seed) => {
          const flight = new Flight(night, night.seed);
          const pilot = human(SKILLS.regular, seed);
          fly(flight, (now) => {
            const { express } = now;
            const isNear = express!.car(WAGONS[0]).s > now.s + 18 && express!.car(WAGONS[2]).s < now.s + 42;
            const usual = pilot(now);
            return wantsTrain && isNear && hasTrack(night, now.s + 60) && express!.loaded.size + express!.promised.size < WAGONS.length ? conductor(14)(now) : usual;
          });
          return rate(flight);
        });
        return { score: all.reduce((sum, { score }) => sum + score, 0), stars: all.reduce((sum, { rating }) => sum + rating, 0) };
      }) as [{ score: number; stars: number }, { score: number; stars: number }];
      expect(train.score / plain.score, night.id).toBeGreaterThan(0.8);
      expect(train.score / plain.score, night.id).toBeLessThan(1.35);
      expect(train.stars, night.id).toBeLessThan(plain.stars);
    }
  });

  it('is a bonus: presents for it do not count as presents of the night', () => {
    const [plain, extra] = [new Flight(calm, 1), new Flight(calm, 1)];
    fly(plain, autopilot);
    // Leaves the good line for the train once.
    fly(extra, (flight) => (flight.s > 120 && flight.loaded < 3 ? conductor(14)(flight) : autopilot(flight)));
    expect(extra.loaded).toBeGreaterThanOrEqual(3);
    expect(extra.presentCount).toBe(plain.presentCount);
    expect(rate(extra).delivered).toBeLessThanOrEqual(extra.presentCount);
  });

  it('is out of reach from the middle of the valley', () => {
    const flight = new Flight(calm, 1);
    for (let t = 0; t < 30; t += 1 / 60) {
      flight.step({ x: 0, y: 0, goal: { x: EXPRESS_X - 1.5, y: 14 }, throwing: false }, 1 / 60);
      expect(flight.aim.wagon).toBeNull();
    }
  });

  it('gets presents from Santa himself on a gentle flight', () => {
    const flight = new Flight(calm, 1, RULES.gentle);
    fly(flight, (now) => ({ ...conductor(14)(now), throwing: false }), 26);
    expect(flight.loaded).toBeGreaterThanOrEqual(3);
  });

  it('comes back empty, and only where there are rails', () => {
    const flight = new Flight(calm, 1);
    fly(flight, conductor(14), 26);
    // By now it has been overtaken, and waits further on with empty cars.
    expect(flight.express!.trip).toBe(1);
    expect(flight.express!.loaded.size).toBe(0);
    fly(flight, conductor(14), 36);
    expect(flight.loaded).toBeGreaterThan(WAGONS.length);
    expect(new Flight(NIGHTS.find(({ id }) => id === 'harbour')!, 1).express).toBeNull();
    expect(new Flight(ENDLESS, 1).express).toBeNull();
  });
});

it('a full train is worth more to somebody with a high multiplier', () => {
  const worth = (row: number) => {
    const flight = new Flight(calm, 1);
    for (let i = 0; i < row; i++) flight.row.lift();
    const event = fly(flight, conductor(14), 26).find(({ type }) => type === 'express');
    return event?.type === 'express' ? event.points : 0;
  };
  expect(worth(0)).toBeGreaterThan(0);
  expect(worth(15)).toBeGreaterThan(worth(0) * 1.4);
});
