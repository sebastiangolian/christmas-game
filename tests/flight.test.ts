import { describe, expect, it } from 'vitest';
import { HALF_WIDTH, MAX_Y, MIN_Y } from '../src/game/course';
import { Flight, RULES, STEP } from '../src/game/flight';
import { ENDLESS, NIGHTS, type Night } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { rate } from '../src/game/rating';
import { fly, still } from './helpers';

const calm: Night = { ...NIGHTS[0]!, hazards: { cloud: 1 }, hazardGap: [1e9, 1e9] };

describe('steering', () => {
  it('stays inside the valley', () => {
    const flight = new Flight(calm, 1);
    fly(flight, () => ({ ...still, x: 1, y: 1 }), 3);
    expect(flight.x).toBe(HALF_WIDTH);
    expect(flight.y).toBe(MAX_Y);
    fly(flight, () => ({ ...still, x: -1, y: -1 }), 4);
    expect(flight.x).toBe(-HALF_WIDTH);
    expect(flight.y).toBe(MIN_Y);
  });

  it('flies to a point and settles there', () => {
    const flight = new Flight(calm, 1);
    fly(flight, () => ({ ...still, goal: { x: -9, y: 12 } }), 3);
    expect(flight.x).toBeCloseTo(-9, 1);
    expect(flight.y).toBeCloseTo(12, 1);
  });
});

describe('presents', () => {
  it('land where the ring showed', () => {
    const flight = new Flight(calm, 1);
    const { aim } = flight;
    flight.step({ ...still, throwing: true });
    const present = flight.presents[0]!;
    expect(present.to.s).toBeCloseTo(flight.aim.s, 5);
    expect(Math.abs(present.to.s - aim.s)).toBeLessThan(1);
  });

  it('that miss break the combo', () => {
    const flight = new Flight(calm, 1);
    flight.combo = 4;
    flight.step({ ...still, throwing: true });
    const events = fly(flight, () => still, 3);
    expect(events.map((event) => event.type)).toContain('wasted');
    expect(flight.combo).toBe(0);
    expect(events).toContainEqual({ type: 'multiplier', value: 1 });
  });

  it('are worth more in a row', () => {
    const flight = new Flight(calm, 1);
    const points = fly(flight, autopilot).flatMap((event) =>
      event.type === 'delivered' && !event.target.gold && event.perfect ? [event.points] : [],
    );
    expect(points[0]).toBe(150);
    expect(points.at(-1)).toBe(750);
  });

  it('go to each chimney only once', () => {
    const flight = new Flight(calm, 1);
    fly(flight, (f) => ({ ...autopilot(f), throwing: f.aim.target !== null }));
    expect(flight.delivered).toBe(flight.deliveredIds.size);
    expect(flight.delivered).toBeLessThanOrEqual(flight.course.targetCount);
  });
});

describe('damage', () => {
  const stormy: Night = { ...NIGHTS[0]!, length: 1e5, hazards: { cloud: 1 }, hazardGap: [20, 20] };
  const intoClouds = (flight: Flight) => {
    const next = [0, 1].flatMap((i) => flight.course.chunk(Math.floor(flight.s / 80) + i).hazards).find((h) => h.s > flight.s);
    return { ...still, goal: next ? { x: next.x, y: next.y } : null };
  };

  it('costs one heart at a time and ends the flight at zero', () => {
    const flight = new Flight(stormy, 1);
    const events = fly(flight, intoClouds, 120);
    const hits = events.filter((event) => event.type === 'hit');
    expect(hits.map((event) => event.hearts)).toEqual([2, 1, 0]);
    expect(flight.phase).toBe('lost');
    expect(rate(flight).rating).toBe(0);
  });

  it('does nothing during a comet, clouds burst instead', () => {
    const flight = new Flight(stormy, 1);
    const events = [];
    for (let t = 0; t < 30; t += STEP) {
      flight.comet = 1;
      flight.step(intoClouds(flight));
      events.push(...flight.drainEvents());
    }
    expect(flight.hits).toBe(0);
    expect(events.some((event) => event.type === 'smashed')).toBe(true);
  });
});

describe('snowmen', () => {
  const snowy: Night = { ...NIGHTS[1]!, length: 3000, hazards: { snowman: 1 }, hazardGap: [60, 60], wind: 0 };

  it('bring down a sleigh that does not move, but not one that dodges', () => {
    const lazy = new Flight(snowy, 2);
    fly(lazy, () => still, 60);
    expect(lazy.phase).toBe('lost');
    const careful = new Flight(snowy, 2);
    fly(careful, autopilot);
    expect(careful.phase).toBe('arrived');
  });
});

describe('a careful pilot', () => {
  it.each(NIGHTS)('can earn three stars on $name', (night) => {
    for (const seed of [11, 12, 13, 14, 15, 16]) {
      const flight = new Flight(night, seed);
      fly(flight, autopilot);
      const result = rate(flight);
      expect(flight.phase, `seed ${seed} at ${Math.round(flight.s)} m`).toBe('arrived');
      expect(result.rating, `seed ${seed}: ${result.delivered} of ${result.targets}, ${flight.hits} hits`).toBe(3);
      expect(flight.hits, `seed ${seed}`).toBeLessThanOrEqual(2);
      expect(flight.time).toBeGreaterThan(60);
      expect(flight.time).toBeLessThan(110);
    }
  });

  it('gets far into Endless Night', () => {
    const flight = new Flight(ENDLESS, 5);
    fly(flight, autopilot, 240);
    expect(flight.s).toBeGreaterThan(4000);
    expect(flight.passed).toBeGreaterThan(50);
  });
});

describe('gentle rules', () => {
  it('throw for the player', () => {
    const flight = new Flight(NIGHTS[0]!, 4, RULES.gentle);
    fly(flight, (f) => ({ ...autopilot(f), throwing: false }));
    expect(rate(flight).rating).toBe(3);
    expect(flight.hearts).toBeGreaterThan(3);
  });
});
