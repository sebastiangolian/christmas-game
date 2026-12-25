import { expect, it } from 'vitest';
import { CHUNK, Course, DARE, DARING } from '../src/game/course';
import { Flight, RULES, type Controls } from '../src/game/flight';
import { daringNight, endlessNight, NIGHTS } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { rate } from '../src/game/rating';
import { fly } from './helpers';

const trailsOf = (course: Course, length: number) => Array.from({ length: Math.ceil(length / CHUNK) }, (_, i) => course.chunk(i).dares).flat();

/** Delivers like the autopilot, but takes every blue trail on the way. */
const bold = (flight: Flight): Controls => {
  const usual = autopilot(flight);
  const near = [0, 1].flatMap((i) => flight.course.chunk(Math.floor(flight.s / CHUNK) + i).dares).find(({ stars }) => stars[4]!.s > flight.s - 1 && stars[0]!.s < flight.s + 22);
  const next = near?.stars.find(({ s }) => s > flight.s + flight.speed * 0.1);
  return next ? { ...usual, goal: { x: next.x - flight.gust / 5.5, y: next.y } } : usual;
};

it('a few trails of blue stars hang on every night after the first', () => {
  expect(trailsOf(new Course(NIGHTS[0], NIGHTS[0].seed), NIGHTS[0].length)).toEqual([]);
  for (const night of NIGHTS.slice(1)) {
    const { length } = trailsOf(new Course(night, night.seed), night.length);
    expect(length, night.id).toBeGreaterThanOrEqual(1);
    expect(length, night.id).toBeLessThanOrEqual(12);
  }
  const endless = endlessNight(3);
  expect(trailsOf(new Course(endless, 3), 8000).length).toBeGreaterThan(8);
});

it.each(NIGHTS.slice(1))('every trail of $name can be caught without a hit, and pays', (night) => {
  const [plain, brave] = [autopilot, bold].map((pilot) => {
    const flight = new Flight(night, night.seed);
    fly(flight, pilot);
    return flight;
  }) as [Flight, Flight];
  const all = trailsOf(brave.course, night.length).length;
  expect(brave.hits, night.id).toBeLessThanOrEqual(plain.hits);
  expect(brave.dares, `${brave.dares} of ${all}`).toBeGreaterThanOrEqual(all - 1);
  // Taking every single one costs a few presents, never the night.
  expect(rate(brave).rating).toBeGreaterThanOrEqual(2);
  // On New Year's Eve the chimneys stand so close that it is about even.
  expect(brave.score).toBeGreaterThan(plain.score * (night.land === 'newyear' ? 0.97 : 1));
  expect(brave.score).toBeLessThan(plain.score * 1.35);
});

it('no danger sways into a trail, on any course', () => {
  const [plain, brave] = [autopilot, bold].map((pilot) =>
    NIGHTS.slice(1).flatMap((night) => [1, 2, 3, 4, 5, 6].map((seed) => {
      const flight = new Flight(night, seed * 7919);
      fly(flight, pilot);
      return Object.entries(flight.mishaps.hits).filter(([kind]) => DARING.has(kind as never)).reduce((sum, [, count]) => sum + count!, 0);
    })).reduce((sum, hits) => sum + hits, 0),
  ) as [number, number];
  expect(brave).toBeLessThanOrEqual(plain + 1);
});

it('nobody is led into danger on a gentle flight or with the last heart', () => {
  const night = NIGHTS[4]!;
  for (const [rules, hearts] of [[RULES.gentle, 5], [RULES.classic, 1]] as const) {
    const flight = new Flight(night, night.seed, rules);
    flight.hearts = hearts;
    expect(flight.showsDares).toBe(false);
    fly(flight, (now) => ((now.safe = 1), bold(now)), 60);
    expect(flight.dares).toBe(0);
  }
  expect(new Flight(daringNight(night), 1, RULES.daring).showsDares).toBe(true);
});

it('a whole trail is worth a step of the multiplier', () => {
  const night = NIGHTS[1]!;
  const flight = new Flight(night, night.seed);
  const [trail] = trailsOf(flight.course, night.length);
  expect(trail!.stars).toHaveLength(DARE.count);
  const events = fly(flight, (now) => {
    now.safe = 1;
    return now.s < trail!.stars[0]!.s - 25 ? { ...autopilot(now), throwing: false } : { ...bold(now), throwing: false };
  }, (trail!.stars[4]!.s + 6) / flight.speed);
  const dare = events.find(({ type }) => type === 'dare');
  expect(dare).toMatchObject({ multiplier: 2, points: DARE.points * 2 });
});
