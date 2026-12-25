import { expect, it } from 'vitest';
import { CHUNK, Course, JELLY } from '../src/game/course';
import { Flight, type Controls } from '../src/game/flight';
import { distanceTo, hazardShapes } from '../src/game/hazards';
import { HOUSES } from '../src/game/houses';
import { daringNight, NIGHTS } from '../src/game/nights';
import { partyNight } from '../src/game/party';
import { autopilot } from '../src/game/pilot';
import { rate } from '../src/game/rating';
import { fly } from './helpers';

const night = NIGHTS.find(({ id }) => id === 'candy')!;
const chunks = (course: Course) => Array.from({ length: Math.ceil(night.length / CHUNK) }, (_, i) => course.chunk(i));
/** Dives onto every jelly and flies like the autopilot everywhere else. */
const diver = (flight: Flight): Controls => {
  const controls = autopilot(flight);
  const jelly = flight.course.spots.find(({ id, s }) => !flight.bounced.has(id) && s > flight.s - 2 && s < flight.s + flight.speed * 0.85);
  return jelly ? { ...controls, goal: { x: jelly.x, y: 10 } } : controls;
};

it('giant jellies stand where nothing else is in the way, down to them and up again', () => {
  let all = 0;
  for (const [which, seed] of [[night, night.seed], [night, 1], [night, 2], [night, 3], [night, 4], [daringNight(night), 1]] as const) {
    const course = new Course(which, seed);
    const parts = chunks(course);
    all += course.spots.length;
    expect(parts.flatMap(({ spots }) => spots)).toEqual(course.spots);
    for (const { x, s } of course.spots) {
      for (const hazard of parts.flatMap(({ hazards }) => hazards).filter((hazard) => hazard.s > s - 10 && hazard.s < s + 26)) {
        for (let time = 0; time < 20; time += 0.7) for (const shape of hazardShapes(hazard, time)) for (const y of [10.5, 14, 19]) expect(distanceTo(shape, x, y, hazard.s), `${seed} ${s} ${hazard.kind}`).toBeGreaterThan(1.6);
      }
      // Nothing rises or stands in front of whoever comes down to it.
      for (const hazard of parts.flatMap(({ hazards }) => hazards).filter((hazard) => hazard.s > s - 32 && hazard.s <= s - 10)) expect(Math.abs(hazard.x - x), `${seed} ${s} ${hazard.kind}`).toBeGreaterThan(6.9);
      for (const house of parts.flatMap(({ houses }) => houses).filter((house) => Math.abs(house.s - s) < 8)) expect(Math.abs(house.x - x), `${seed} ${s}`).toBeGreaterThan(HOUSES[house.kind].width / 2 + 4);
      // It throws nobody over a wreath.
      expect(parts.flatMap(({ wreaths }) => wreaths).filter((wreath) => wreath.s > s - 16 && wreath.s < s + 42)).toEqual([]);
    }
  }
  expect(all).toBeGreaterThan(15);
});

it('nearly every course over Candy Canyon has some', () => {
  const none = Array.from({ length: 40 }, (_, i) => partyNight(night, i + 1)).filter((course) => !new Course(course, course.seed).spots.length);
  expect(none.length).toBeLessThan(3);
});

it('whoever dives onto one flies up to its stars and misses no chimney', () => {
  const flight = new Flight(night, night.seed);
  const highest: number[] = [];
  let before = 0;
  const events = fly(flight, (now) => {
    if (now.bounced.size > before) highest.push(0);
    before = now.bounced.size;
    const last = [...now.bounced.values()].at(-1);
    if (last !== undefined && now.time - last < 1) highest[highest.length - 1] = Math.max(highest.at(-1)!, now.y);
    return diver(now);
  });
  expect(flight.bounced.size).toBe(flight.course.spots.length);
  expect(events.filter(({ type }) => type === 'bounce').length).toBe(flight.bounced.size);
  for (const y of highest) expect(y).toBeGreaterThan(17);
  expect(flight.deliveredIds.size).toBeGreaterThanOrEqual(flight.course.targetCount - 1);
  expect(rate(flight).rating).toBe(3);
});

it('throws nobody up who flies over it or beside it', () => {
  const [jelly] = new Course(night, night.seed).spots;
  for (const [x, y] of [[jelly!.x, 15], [jelly!.x + JELLY.reach + 1, 10]] as const) {
    const flight = new Flight(night, night.seed);
    Object.assign(flight, { s: jelly!.s - 20, x, y });
    fly(flight, () => ({ x: 0, y: 0, goal: { x, y }, throwing: false }), 1.5);
    expect(flight.bounced.size).toBe(0);
  }
});
