import { expect, it } from 'vitest';
import { dailyFlight } from '../src/game/daily';
import { CHUNK, Course } from '../src/game/course';
import type { Trace } from '../src/game/trace';
import { NIGHTS } from '../src/game/nights';
import { flightOf, nextOpponent, opponentsOf, opponentsOver } from '../src/game/rivals';

it.each(NIGHTS)('three opponents fly over $name, each better than the one before, as well as it is written', (night) => {
  const opponents = opponentsOf(night.id);
  expect(opponents.map(({ name }) => name)).toEqual(['Elf Pim', 'Mrs. Claus', 'the North Wind']);
  // When a course changes, these are the numbers for the ladder. A few stars more or less are no reason to change it: whoever was beaten would come back.
  const flown = opponents.map((opponent) => flightOf(night, opponent).total);
  flown.forEach((total, i) => expect(Math.abs(total / opponents[i]!.points - 1), `${flown}`).toBeLessThan(0.005));
  const [first, second, third] = opponents.map(({ points }) => points) as [number, number, number];
  expect(first * 1.1).toBeLessThan(second);
  expect(second * 1.2).toBeLessThan(third);
});

it('the next one is the first above the own best score', () => {
  const [first, second, third] = opponentsOf('hollow');
  expect(nextOpponent('hollow', 0)).toEqual(first);
  expect(nextOpponent('hollow', first!.points)).toEqual(first);
  expect(nextOpponent('hollow', first!.points + 5)).toEqual(second);
  expect(nextOpponent('hollow', third!.points + 5)).toBeNull();
  expect(nextOpponent('daily', 0)).toBeNull();
});

it('fly beside the good line and not on it, and the best one follows the blue stars', () => {
  for (const night of NIGHTS.slice(1)) {
    const course = new Course(night, night.seed);
    const [first, second, best] = opponentsOf(night.id).map((opponent) => flightOf(night, opponent)) as [Trace, Trace, Trace];
    const places = Array.from({ length: 70 }, (_, i) => 200 + i * 20);
    for (const trace of [first, second]) expect(places.filter((s) => trace.at(s)!.y - course.guide(s).y > 2.5).length, night.id).toBeGreaterThan(35);
    const trails = Array.from({ length: Math.ceil(night.length / CHUNK) }, (_, i) => course.chunk(i)).flatMap(({ dares }) => dares);
    const caught = trails.filter(({ stars }) => Math.hypot(best.at(stars[2]!.s)!.x - stars[2]!.x, best.at(stars[2]!.s)!.y - stars[2]!.y) < 2.5);
    expect(caught.length, night.id).toBeGreaterThanOrEqual(trails.length - 1);
  }
});

it('they fly over today too, each better than the one before', () => {
  for (let i = 0; i < 20; i++) {
    const day = new Date(Date.UTC(2026, 11, 25 + i * 3)).toISOString().slice(0, 10);
    const [first, second, third] = opponentsOver(dailyFlight(day).night).map(({ points }) => points) as [number, number, number];
    expect(second, day).toBeGreaterThan(first);
    expect(third, day).toBeGreaterThan(second);
    expect(opponentsOver(dailyFlight(day).night)[0]!.points).toBe(first);
  }
});

it('on a day when somebody has bad luck, the one with the most points still comes last', () => {
  for (const day of ['2027-05-07', '2027-05-23', '2027-06-13', '2027-07-11']) {
    const all = opponentsOver(dailyFlight(day).night).map(({ points }) => points);
    expect(all, day).toEqual([...all].sort((a, b) => a - b));
  }
});
