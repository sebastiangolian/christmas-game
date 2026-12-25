import { expect, it } from 'vitest';
import { CHUNK, type Course } from '../src/game/course';
import { Flight, type Controls } from '../src/game/flight';
import { NIGHTS } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { rate } from '../src/game/rating';
import { RULES } from '../src/game/rules';
import { granted, wishesOf } from '../src/game/wishes';
import { fly } from './helpers';

const night = NIGHTS.find(({ id }) => id === 'pines')!;
const snowmenOf = (course: Course) => Array.from({ length: Math.ceil(night.length / CHUNK) }, (_, i) => course.chunk(i)).flatMap(({ hazards }) => hazards).filter(({ kind }) => kind === 'snowman');

/** Flies to every snowman when no chimney is due before him. */
const friendly = (flight: Flight): Controls => {
  const controls = autopilot(flight);
  const next = [0, 1].flatMap((i) => flight.course.chunk(Math.floor(flight.s / CHUNK) + i).hazards).find(({ kind, id, s }) => kind === 'snowman' && s > flight.s + 20 && s < flight.s + 75 && !flight.friends.has(id));
  const due = flight.course.targetsUpTo(flight.s + 90).find(({ target }) => target!.s > flight.s + 25 && !flight.isServed(target!));
  const isFree = next && (!due || due.s > next.s + 8);
  return { ...controls, ...(isFree ? { goal: { x: next.x, y: controls.goal!.y } } : {}), throwing: controls.throwing || flight.aim.snowman !== null };
};

it('snowmen catch presents, and no chimney has to wait for it', () => {
  const flight = new Flight(night, night.seed);
  const events = fly(flight, friendly);
  expect(flight.friends.size).toBeGreaterThanOrEqual(3);
  expect(flight.friends.size).toBeLessThanOrEqual(snowmenOf(flight.course).length);
  expect(events.filter(({ type }) => type === 'friend').length).toBe(flight.friends.size);
  expect(events.filter(({ type }) => type === 'wasted')).toEqual([]);
  expect(flight.delivered).toBe(flight.course.targetCount);
  expect(rate(flight).rating).toBe(3);
  // The letter asks for it.
  const wish = wishesOf(night.id).findIndex(({ measure }) => measure === 'friends');
  expect(granted(night.id, flight)).toContain(wish);
});

it('one present is enough for a snowman', () => {
  const flight = new Flight(night, night.seed);
  const [first] = snowmenOf(flight.course);
  flight.s = first!.s - 60;
  const events = fly(flight, () => ({ x: 0, y: 0, goal: { x: first!.x, y: 14 }, throwing: flight.aim.snowman !== null }), 2.5);
  expect(events.filter(({ type }) => type === 'throw').length).toBe(1);
  expect([...flight.friends]).toEqual([first!.id]);
});

it('Santa throws to them on a gentle flight when somebody flies over them', () => {
  const flight = new Flight(night, night.seed, RULES.gentle);
  fly(flight, (now) => ({ ...friendly(now), throwing: false }));
  expect(flight.friends.size).toBeGreaterThanOrEqual(2);
  expect(rate(flight).rating).toBe(3);
});
