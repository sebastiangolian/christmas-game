import { expect, it } from 'vitest';
import { Course, FEAST } from '../src/game/course';
import { Flight, type Controls } from '../src/game/flight';
import { daringNight, NIGHTS } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { rate } from '../src/game/rating';
import { RULES } from '../src/game/rules';
import { fly } from './helpers';

const night = NIGHTS.find(({ id }) => id === 'pole')!;
interface Told {
  flight: Flight;
  events: ReturnType<typeof fly>;
}

/** Throws like the autopilot, but so many presents at a house for three, `pace` seconds apart. */
const tapping = (taps: number, pace: number) => {
  let left = 0;
  let next = 0;
  return (flight: Flight): Controls => {
    const controls = autopilot(flight);
    if (controls.throwing && flight.aim.target?.feast && !flight.isServed(flight.aim.target)) {
      left = taps - 1;
      next = flight.time + pace;
      return controls;
    }
    const again = left > 0 && flight.time >= next;
    if (again) [left, next] = [left - 1, flight.time + pace];
    return { ...controls, throwing: again || (controls.throwing && !flight.isServed(flight.aim.target ?? { id: -1 } as never)) };
  };
};

it('many elves live in some of the houses, with room to the next chimney', () => {
  for (const seed of [night.seed, 1, 2, 3]) {
    const houses = new Course(night, seed).targetsUpTo(night.length);
    const feasts = houses.filter(({ target }) => target!.feast);
    expect(feasts.length, String(seed)).toBeGreaterThan(4);
    houses.forEach(({ target, s }, i) => {
      if (!target!.feast) return;
      expect(target!.gold).toBe(false);
      expect(houses[i + 1]!.s - s).toBeGreaterThan(FEAST.reach + 14);
      expect(houses[i + 1]!.target!.feast).toBeUndefined();
    });
  }
});

it('three quick throws fill a house, and nobody loses anything with a fourth one', () => {
  const flights = ([[1, 0], [3, 0.2], [4, 0.2], [3, 0.3]] as const).map(([taps, pace]) => {
    const flight = new Flight(night, night.seed);
    return { flight, events: fly(flight, tapping(taps, pace)) };
  });
  const [one, three, four, slow] = flights as [Told, Told, Told, Told];
  const all = one.flight.course.targetsUpTo(night.length).filter(({ target }) => target!.feast).length;
  expect([one, three, four].map(({ flight }) => flight.feasts)).toEqual([0, all, all]);
  // During a comet everything goes by too fast for a slow hand.
  expect(slow.flight.feasts).toBeGreaterThanOrEqual(all - 1);
  for (const { flight, events } of flights) {
    // The others are for points only.
    expect(flight.delivered).toBe(one.flight.delivered);
    expect(flight.deliveredIds.size).toBe(flight.course.targetCount);
    expect(rate(flight).rating).toBe(3);
    expect(events.filter(({ type }) => type === 'wasted')).toEqual([]);
  }
  expect(three.flight.score).toBeGreaterThan(one.flight.score * 1.1);
  expect(four.flight.score).toBe(three.flight.score);
  expect(slow.flight.score).toBeGreaterThan(one.flight.score * 1.1);
});

it('waits only a moment for the second one, and then the ring is free for the next chimney', () => {
  const flight = new Flight(night, night.seed);
  fly(flight, (now) => (now.feasts || now.aim.target?.feast ? { ...autopilot(now), throwing: !now.isServed(now.aim.target!) } : autopilot(now)), 60);
  expect(flight.deliveredIds.size).toBeGreaterThan(10);
  const { target } = flight.course.targetsUpTo(night.length).find(({ target }) => target!.feast)!;
  expect(flight.roomFor(target!)).toBe(2);
  expect(flight.isFeasting(target!)).toBe(false);
});

it('Santa throws all three on a gentle flight, and old courses stay as they were', () => {
  const flight = new Flight(night, night.seed, RULES.gentle);
  fly(flight, (now) => ({ ...autopilot(now), throwing: false }));
  expect(flight.feasts).toBeGreaterThan(4);
  const places = (feasts?: number) => new Course({ ...night, feasts }, night.seed).targetsUpTo(night.length).map(({ x, s }) => [x, s]);
  expect(places(night.feasts)).toEqual(places());
  expect(new Course(daringNight(night), 46).targetsUpTo(night.length).filter(({ target }) => target!.feast).length).toBeGreaterThan(5);
});
