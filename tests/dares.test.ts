import { expect, it } from 'vitest';
import { CHUNK, Course, DARE, DARING } from '../src/game/course';
import { Flight, type Controls } from '../src/game/flight';
import { RULES } from '../src/game/rules';
import { daringNight, endlessNight, NIGHTS } from '../src/game/nights';
import { distanceTo, hazardShapes } from '../src/game/hazards';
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
  expect(brave.score).toBeGreaterThan(plain.score);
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

it('a danger passed at arm\'s length pays like a present and lifts the multiplier like one', () => {
  const night = NIGHTS[1]!;
  const flight = new Flight(night, night.seed);
  const cloud = { id: 1, kind: 'pine' as const, x: 0, y: 19, s: 60, phase: 0 };
  Object.assign(flight, { x: 4.2, y: 10 });
  // Nothing else is there.
  for (let i = 0; i < 4; i++) Object.assign(flight.course.chunk(i), { hazards: i ? [] : [cloud, { ...cloud, id: 2, s: 74 }], stars: [], dares: [], pickups: [], wreaths: [] });
  const events = fly(flight, () => ({ x: 0, y: 0, goal: { x: 3.6, y: 10 }, throwing: false }), 4.6);
  expect(flight.hits).toBe(0);
  expect(flight.closeCalls).toBe(2);
  expect(flight.score).toBe(200);
  expect(events.some(({ type }) => type === 'multiplier')).toBe(false);
  // The third one of anything makes a step.
  const more = new Flight(night, night.seed);
  Object.assign(more, { x: 3.6, y: 10 });
  for (let i = 0; i < 4; i++) Object.assign(more.course.chunk(i), { hazards: i ? [] : [30, 46, 62].map((s, id) => ({ ...cloud, id, s })), stars: [], dares: [], pickups: [], wreaths: [] });
  fly(more, () => ({ x: 0, y: 0, goal: { x: 3.6, y: 10 }, throwing: false }), 3.6);
  expect(more.closeCalls).toBe(3);
  expect(more.multiplier).toBe(2);
  expect(more.score).toBe(400);
});

it('no trail hangs in another danger, a wreath or a present of the way', () => {
  for (const night of NIGHTS.slice(1)) for (const seed of [night.seed, 11, 12, 13]) {
    const course = new Course(night, seed);
    for (let i = 0; i * CHUNK < night.length; i++) {
      const { dares, hazards: here, pickups, wreaths } = course.chunk(i);
      // Also what stands right behind the end of this part.
      const hazards = [...here, ...course.chunk(i + 1).hazards];
      for (const { stars } of dares) {
        const [middle] = [stars[2]!];
        for (const star of stars) for (const hazard of hazards) for (let time = 0; time < 40; time += 0.9)
          for (const shape of hazardShapes(hazard, time)) expect(distanceTo(shape, star.x, star.y, star.s)).toBeGreaterThan(1.2);
        // One danger is what the trail is about. The next one on this side is far enough.
        expect(hazards.filter(({ x, s }) => Math.abs(s - middle.s) < 25 && Math.abs(x - middle.x) < 5).length).toBeLessThanOrEqual(1);
        expect([...pickups, ...wreaths].every(({ s }) => Math.abs(s - middle.s) > 16)).toBe(true);
      }
    }
  }
});

it('no trail costs a chimney on the other side, least of all a golden one', () => {
  for (const night of NIGHTS.slice(1)) {
    const flight = new Flight(night, night.seed);
    fly(flight, bold);
    // Whoever takes every trail misses a tenth of the presents at most, and nearly never a golden one.
    expect(rate(flight).share, night.id).toBeGreaterThan(0.89);
    const golds = flight.course.targetsUpTo(night.length).filter(({ target }) => target!.gold).length;
    expect(golds - flight.golds, night.id).toBeLessThanOrEqual(1);
  }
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
