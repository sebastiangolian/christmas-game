import { expect, it } from 'vitest';
import { BUOY, CHUNK, Course, JELLY } from '../src/game/course';
import { Flight, type Controls } from '../src/game/flight';
import { distanceTo, hazardShapes } from '../src/game/hazards';
import { HOUSES } from '../src/game/houses';
import { daringNight, NIGHTS } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { rate } from '../src/game/rating';
import { fly } from './helpers';

const night = NIGHTS.find(({ id }) => id === 'harbour')!;
/** Comes down to every buoy and flies like the autopilot everywhere else. */
const keeper = (flight: Flight): Controls => {
  const controls = autopilot(flight);
  const buoy = flight.course.spots.find(({ id, s }) => !flight.lit.has(id) && s > flight.s - 2 && s < flight.s + 18);
  return buoy ? { ...controls, goal: { x: buoy.x, y: 10.5 } } : controls;
};

it('buoys stand where nothing else is in the way', () => {
  for (const [which, seed] of [[night, night.seed], [night, 1], [night, 2], [night, 3], [night, 4], [daringNight(night), night.daringly!.seed]] as const) {
    const course = new Course(which, seed!);
    const parts = Array.from({ length: Math.ceil(night.length / CHUNK) }, (_, i) => course.chunk(i));
    expect(course.spots.length, `${seed}`).toBeGreaterThan(3);
    expect(parts.flatMap(({ spots }) => spots)).toEqual(course.spots);
    for (const { x, s } of course.spots) {
      for (const hazard of parts.flatMap(({ hazards }) => hazards).filter((hazard) => hazard.s > s - 12 && hazard.s < s + 16)) {
        for (let time = 0; time < 20; time += 0.7) for (const shape of hazardShapes(hazard, time)) for (const y of [10.5, 14]) expect(distanceTo(shape, x, y, hazard.s), `${seed} ${s} ${hazard.kind}`).toBeGreaterThan(1.6);
      }
      for (const house of parts.flatMap(({ houses }) => houses).filter((house) => Math.abs(house.s - s) < 8)) expect(Math.abs(house.x - x), `${seed} ${s}`).toBeGreaterThan(HOUSES[house.kind].width / 2 + 2.6);
    }
  }
});

it('whoever comes down to them lights them all, sees further every time and misses no chimney', () => {
  const flight = new Flight(night, night.seed);
  const clear: number[] = [];
  const events = fly(flight, (now) => {
    if (now.air !== clear.at(-1)) clear.push(now.air);
    return keeper(now);
  });
  expect(clear.map((air) => Math.round(air * 10))).toEqual([-10, -6, -2, 2, 6, 10]);
  const lit = events.flatMap((event) => (event.type === 'lit' ? [event] : []));
  expect(lit.map(({ count, all }) => [count, all])).toEqual([1, 2, 3, 4, 5].map((count) => [count, 5]));
  expect(lit.at(-1)!.points).toBeGreaterThan(BUOY.all);
  expect(flight.deliveredIds.size).toBeGreaterThanOrEqual(flight.course.targetCount - 1);
  expect(rate(flight).rating).toBe(3);
});

it('stays dark under somebody who flies over it or beside it', () => {
  const [buoy] = new Course(night, night.seed).spots;
  for (const [x, y] of [[buoy!.x, 15], [buoy!.x + JELLY.reach + 1, 10]] as const) {
    const flight = new Flight(night, night.seed);
    Object.assign(flight, { s: buoy!.s - 20, x, y });
    fly(flight, () => ({ x: 0, y: 0, goal: { x, y }, throwing: false }), 1.5);
    expect(flight.lit.size).toBe(0);
    expect(flight.air).toBe(-1);
  }
});

it('other nights have no fog to lift', () => {
  expect(new Flight(NIGHTS[0]!, 1).air).toBe(0);
  expect(new Flight(NIGHTS.find(({ id }) => id === 'candy')!, 5).air).toBe(0);
});
