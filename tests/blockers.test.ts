import { expect, it } from 'vitest';
import { nightOf } from '../src/game/challenge';
import { CHUNK, Course, HALF_WIDTH } from '../src/game/course';
import { dailyFlight } from '../src/game/daily';
import { Flight } from '../src/game/flight';
import { distanceTo, hazardShapes } from '../src/game/hazards';
import { daringNight, NIGHTS, type Night } from '../src/game/nights';
import { partyNight } from '../src/game/party';
import { autopilot } from '../src/game/pilot';
import { rate } from '../src/game/rating';
import { RULES } from '../src/game/rules';
import { fly } from './helpers';
import { human, SKILLS } from './human';

const WITH = NIGHTS.filter(({ blockers }) => blockers);
const blocking = (course: Course, { length }: Night) => Array.from({ length: Math.ceil(length / CHUNK) }, (_, i) => course.chunk(i)).flatMap(({ hazards }) => hazards.filter(({ blocks }) => blocks));

it.each(WITH)('something stands in the middle of the way over $name, and the stars lead around it', (night) => {
  let some = 0;
  for (const seed of [night.seed, 1, 2, 3, 5, 6, 7]) {
    const course = new Course(night, seed);
    const all = blocking(course, night);
    some += all.length;
    expect(all.map(({ s }) => s)).toEqual(course.blockers.map(({ s }) => s));
    for (const hazard of all) {
      const { x, y } = course.guide(hazard.s);
      expect(Math.abs(x)).toBeLessThan(HALF_WIDTH);
      for (let time = 0; time < 30; time += 0.7) for (const shape of hazardShapes(hazard, time)) expect(distanceTo(shape, x, y, hazard.s), `${seed} ${hazard.s}`).toBeGreaterThan(1.6);
      // One question at a time.
      const others = [-1, 0, 1].flatMap((i) => course.chunk(Math.floor(hazard.s / CHUNK) + i).hazards).filter((other) => other !== hazard);
      expect(others.filter(({ s }) => Math.abs(s - hazard.s) < 30)).toEqual([]);
    }
  }
  expect(some).toBeGreaterThan(7);
});

it('whoever looks only at the chimneys does not come through, and everybody else does', () => {
  const lost = (skill: keyof typeof SKILLS, lapse?: number) => WITH.filter(({ giantAt }) => !giantAt).map((night) => Array.from({ length: 6 }, (_, i) => {
    const flight = new Flight(night, night.seed);
    fly(flight, human({ ...SKILLS[skill], ...(lapse ? { lapse } : {}) }, i));
    return rate(flight).rating;
  }).filter((rating) => rating < 1).length);
  // Candy Canyon has quick volleys instead, so one of the nights may forgive it.
  expect(lost('regular', 1).filter((count) => count > 4).length).toBeGreaterThanOrEqual(WITH.length - 2);
  expect(lost('regular').every((count) => count < 2)).toBe(true);
});

it('costs a careful pilot no present', () => {
  for (const night of WITH) {
    const flight = new Flight(night, night.seed);
    fly(flight, autopilot);
    expect(flight.deliveredIds.size, night.id).toBe(flight.course.targetCount);
  }
});

it('small children fly straight through, and courses that somebody knows already stay as they were', () => {
  const night = NIGHTS.find(({ id }) => id === 'pole')!;
  const flight = new Flight(night, night.seed, RULES.gentle);
  const places = flight.course.blockers.map(({ s }) => s);
  for (const { s, x } of flight.course.blockers) {
    flight.s = s - 6;
    flight.x = x;
    const events = fly(flight, () => ({ x: 0, y: 0, goal: { x, y: 14 }, throwing: false }), 0.5);
    expect(events.filter(({ type }) => type === 'hit')).toEqual([]);
  }
  expect(places.length).toBeGreaterThan(2);
  expect(new Course(daringNight(night), 5).blockers).toEqual([]);
  expect(new Course(nightOf('pole-3')!, night.seed).blockers).toEqual([]);
  expect(nightOf('pole-4')).toBe(night);
  expect(new Course(partyNight(night, 4, 3), 4).blockers).toEqual([]);
  expect([1, 2, 3, 4].some((seed) => new Course(partyNight(night, seed), seed).blockers.length)).toBe(true);
  for (const day of ['2026-12-01', '2026-12-25', '2026-12-26']) expect(dailyFlight(day).night.blockers, day).toBeUndefined();
});
