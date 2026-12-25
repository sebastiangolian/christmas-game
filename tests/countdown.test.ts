import { expect, it } from 'vitest';
import { COUNTDOWN, Course } from '../src/game/course';
import { dailyFlight } from '../src/game/daily';
import { Flight } from '../src/game/flight';
import { daringNight, EARLIER, NIGHTS } from '../src/game/nights';
import { partyNight } from '../src/game/party';
import { autopilot } from '../src/game/pilot';
import { rate } from '../src/game/rating';
import { RULES } from '../src/game/rules';
import { fly } from './helpers';
import { human, SKILLS } from './human';

const night = NIGHTS.find(({ countdown }) => countdown)!;
const strokes = (events: ReturnType<typeof fly>) => events.flatMap((event) => (event.type === 'stroke' ? [event] : []));

it('ten presents strike the last ten seconds of the year', () => {
  const flight = new Flight(night, night.seed);
  const all: { left: number; at: number }[] = [];
  for (let n = 0; n < 60 * 200 && flight.phase === 'flying'; n++) {
    flight.step(autopilot(flight));
    for (const { left } of strokes(flight.drainEvents())) all.push({ left, at: flight.time });
  }
  expect(all.map(({ left }) => left)).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  // One at a time, and about ten seconds in all.
  all.slice(1).forEach(({ at }, i) => expect(at - all[i]!.at).toBeGreaterThan(0.6));
  expect(all[9]!.at - all[0]!.at).toBeGreaterThan(9);
  expect(all[9]!.at - all[0]!.at).toBeLessThan(12.5);
  expect(flight.strokes).toBe(COUNTDOWN.length);
});

it('counts from ten on the last day of every year', () => {
  for (let year = 2026; year < 2050; year++) {
    const { night: today } = dailyFlight(`${year}-12-31`);
    const course = new Course(today, today.seed);
    expect(course.targetsUpTo(today.length).map(({ target }) => course.strokeOf(target!)).filter(Boolean), String(year)).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  }
});

it('pays for all ten strokes only once, on evenings together too', () => {
  for (let seed = 0; seed < 40; seed++) {
    const evening = partyNight(night, seed);
    const course = new Course(evening, seed);
    const last = course.targetCount - 1;
    const events = strokes(fly(new Flight(evening, seed), (now) => ({ ...autopilot(now), throwing: now.aim.target?.id !== last && autopilot(now).throwing })));
    expect(events.map(({ left }) => left), String(seed)).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(events.filter(({ points }) => points), String(seed)).toEqual([]);
  }
});

it('nothing dangerous is on the way, and a second without a present costs only that present', () => {
  const course = new Course(night, night.seed);
  for (let i = Math.floor(course.countFrom / 80); i * 80 < night.length; i++) expect(course.chunk(i).hazards.filter(({ s }) => s > course.countFrom)).toEqual([]);
  const flight = new Flight(night, night.seed);
  const events = strokes(fly(flight, (now) => ({ ...autopilot(now), throwing: now.s < course.countFrom - 60 && autopilot(now).throwing })));
  expect(events.map(({ hit }) => hit)).toEqual(Array(10).fill(false));
  expect(events.every(({ points }) => points === 0)).toBe(true);
  expect(flight.phase).toBe('arrived');
});

it('is within reach of children, and a good flight does not always get all of it', () => {
  const tries = (skill: keyof typeof SKILLS, rules = RULES.classic) => Array.from({ length: 12 }, (_, i) => {
    const flight = new Flight(night, night.seed, rules);
    fly(flight, human(SKILLS[skill], i));
    return flight;
  });
  expect(tries('child', RULES.gentle).filter((flight) => flight.strokes >= 8).length).toBeGreaterThan(10);
  const beginners = tries('beginner');
  expect(beginners.filter((flight) => rate(flight).rating >= 1).length).toBeGreaterThan(10);
  expect(beginners.some(({ strokes: count }) => count < 10)).toBe(true);
});

it('daring flights count too, and a careful pilot has nearly all of it', () => {
  const daring = daringNight(night);
  const flight = new Flight(daring, daring.seed, RULES.daring);
  expect(strokes(fly(flight, autopilot)).map(({ left }) => left)).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  expect(flight.strokes).toBeGreaterThanOrEqual(9);
});

it('the editions before keep their houses', () => {
  for (const old of [...EARLIER.filter(({ id }) => id === night.id).slice(0, 2)]) expect(new Course(old, old.seed).countFrom).toBe(Infinity);
});
