import { expect, it } from 'vitest';
import { CHUNK, Course, HALF_WIDTH, xOf } from '../src/game/course';
import { Flight } from '../src/game/flight';
import { daringNight, NIGHTS } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { rate } from '../src/game/rating';
import { RULES } from '../src/game/rules';
import { fly } from './helpers';
import { human, SKILLS } from './human';

const night = NIGHTS.find(({ id }) => id === 'clouds')!;
const drifting = (course: Course) => course.targetsUpTo(night.length).map(({ target }) => target!).filter(({ drift }) => drift);

it('some islands drift, but never beside something else that asks for attention', () => {
  for (const seed of [night.seed, 1, 2, 3, 5]) {
    const course = new Course(night, seed);
    const all = drifting(course);
    expect(all.length, String(seed)).toBeGreaterThan(5);
    expect(all.length).toBeLessThan(course.targetCount / 2);
    for (const target of all) {
      const due = target.s - target.drift!.lead;
      // The good line leads to where it will be.
      expect(xOf(target, due)).toBeCloseTo(target.x);
      expect(Math.abs(xOf(target, due - 60) - target.x)).toBeGreaterThan(all.indexOf(target) < 2 ? 1 : 2);
      expect([...course.curtains, ...course.blockers].filter(({ s }) => s > due - 45 && s < due + 20)).toEqual([]);
      for (let s = target.s - 230; s < target.s; s += 5) expect(Math.abs(xOf(target, s))).toBeLessThan(HALF_WIDTH + 1);
    }
  }
});

it('the houses stand where they always stood, and leave the island its room', () => {
  const [before, now] = [{ ...night, drifting: undefined }, night].map((night) => new Course(night, night.seed));
  const places = (course: Course) => course.targetsUpTo(night.length).map(({ target }) => [target!.x, target!.s]);
  expect(places(now!)).toEqual(places(before!));
  for (const { id, s, x } of drifting(now!)) {
    const others = now!.chunk(Math.floor(s / CHUNK)).houses.filter((house) => house.target?.id !== id && Math.abs(house.s - s) < 8);
    for (const other of others) expect(Math.abs(other.x - x)).toBeGreaterThan(9);
  }
});

it('a present follows the island on its way down', () => {
  const flight = new Flight(night, night.seed);
  const events = fly(flight, autopilot);
  expect(flight.deliveredIds.size).toBe(flight.course.targetCount);
  const landed = events.filter((event) => event.type === 'delivered').filter(({ target }) => target.drift);
  expect(landed.length).toBeGreaterThan(5);
  expect(landed.some(({ x, target }) => Math.abs(x - target.x) > 0.5)).toBe(true);
});

it('a beginner follows the lights and keeps three stars, and for small children the islands drift only a little', () => {
  const ratings = Array.from({ length: 6 }, (_, i) => {
    const flight = new Flight(night, night.seed);
    fly(flight, human(SKILLS.beginner, i));
    return rate(flight).rating;
  });
  expect(ratings.filter((rating) => rating === 3).length).toBeGreaterThan(4);
  for (const { x, s, drift } of drifting(new Flight(night, night.seed, RULES.gentle).course)) expect(Math.abs(xOf({ x, s, drift }, s - 90) - x)).toBeLessThan(1.6);
  expect(drifting(new Course(daringNight(night), 59)).length).toBeGreaterThan(5);
});

it('the first one comes after a gap in which the hands have time', () => {
  for (const seed of [night.seed, 1, 2, 3]) {
    const houses = new Course(night, seed).targetsUpTo(night.length);
    const first = houses.findIndex(({ target }) => target!.drift);
    expect(houses[first]!.s - houses[first - 1]!.s, String(seed)).toBeGreaterThanOrEqual(58);
  }
});
