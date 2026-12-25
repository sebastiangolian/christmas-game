import { expect, it } from 'vitest';
import { CHUNK, Course } from '../src/game/course';
import { CROWN } from '../src/game/crown';
import type { FlightEvent } from '../src/game/events';
import { Flight, type Controls } from '../src/game/flight';
import { RULES } from '../src/game/rules';
import { daringNight, endlessNight, NIGHTS } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { rate } from '../src/game/rating';
import { fly } from './helpers';
import { human, SKILLS } from './human';

const WITH_STAR = NIGHTS.filter(({ giantAt }) => !giantAt);
const crownOf = (events: FlightEvent[]) => events.find((event) => event.type === 'crown');

/** The autopilot until the star comes, and then whatever the test wants. */
const then = (last: (flight: Flight) => Partial<Controls>) => (flight: Flight): Controls =>
  flight.crown!.state === 'coming' ? autopilot(flight) : { ...autopilot(flight), ...last(flight) };

it.each(WITH_STAR)('the last present of $name reaches the star and pays like a golden chimney', (night) => {
  const flight = new Flight(night, night.seed);
  const event = crownOf(fly(flight, autopilot));
  expect(event).toMatchObject({ hit: true, points: CROWN.points * flight.multiplier });
  expect(flight.phase).toBe('arrived');
  // A nice ending, but not what decides about a record.
  expect(event!.points).toBeLessThan(flight.score * 0.06);
});

it('nothing dangerous stands on the way to the star', () => {
  for (const night of [...WITH_STAR, ...WITH_STAR.map(daringNight)]) for (const seed of [night.seed, 4, 9]) {
    const course = new Course(night, seed);
    const last = course.targetsUpTo(night.length).at(-1)!.s;
    for (let i = Math.floor(last / CHUNK); i * CHUNK < night.length; i++) expect(course.chunk(i).hazards.filter(({ s }) => s > last), `${night.name} ${seed}`).toEqual([]);
  }
});

it('the giant and endless nights have an ending of their own', () => {
  expect(new Flight(NIGHTS.find(({ giantAt }) => giantAt)!, 1).crown).toBeNull();
  expect(new Flight(endlessNight(1), 1).crown).toBeNull();
  expect(new Flight(daringNight(NIGHTS[0]), 1, RULES.daring).crown).not.toBeNull();
});

it('a miss, or no throw at all, costs nothing', () => {
  const night = NIGHTS[1]!;
  const plain = new Flight(night, night.seed);
  fly(plain, autopilot);
  for (const last of [
    ({ aim, crown, time, x }: Flight) => ({ goal: { x: 9, y: 14 }, throwing: aim.crown === false && Math.abs(x - crown!.x(time)) > 5 }),
    () => ({ throwing: false }),
  ]) {
    const flight = new Flight(night, night.seed);
    const events = fly(flight, then(last));
    expect(flight.phase).toBe('arrived');
    expect(flight.crown!.state).toBe('missed');
    expect(crownOf(events)?.points ?? 0).toBe(0);
    expect(rate(flight)).toEqual({ ...rate(plain), score: flight.score });
    expect(flight.row.count).toBe(plain.row.count);
    expect(events.some(({ type }) => type === 'wasted')).toBe(false);
    expect(flight.score).toBeLessThan(plain.score);
  }
});

it('whoever has the star in the ring hits it, wherever it swings', () => {
  const night = NIGHTS[0];
  for (const off of [-2.4, 0, 2.4]) for (const wait of [0, 0.5, 1, 1.5]) {
    const flight = new Flight(night, night.seed);
    let [since, thrown] = [0, false];
    const events = fly(flight, then((now) => {
      since ||= now.time;
      // Right there, whether the star comes or goes.
      now.x = now.crown!.x(now.time) + off;
      const throwing: boolean = !thrown && now.time - since > wait;
      thrown ||= throwing;
      return { goal: { x: now.x, y: 14 }, throwing };
    }));
    expect(crownOf(events), `${off} ${wait}`).toMatchObject({ hit: true });
  }
});

it('after a miss there is another present, but the star is reached only once', () => {
  const night = NIGHTS[0];
  const flight = new Flight(night, night.seed);
  let first = true;
  const events = fly(flight, then((now) => {
    if (!first) return {};
    if (now.crown!.state === 'thrown') first = false;
    return { goal: { x: 11, y: 14 }, throwing: now.aim.crown === false && Math.abs(now.x - now.crown!.x(now.time)) > 4 };
  }));
  expect(events.flatMap((event) => (event.type === 'crown' ? [event.hit] : []))).toEqual([false, true]);
  const eager = fly(new Flight(night, night.seed), then(() => ({ throwing: true })));
  expect(eager.filter((event) => event.type === 'crown' && event.hit)).toHaveLength(1);
});

it('small children reach the star, and others most of the time', () => {
  const share = (skill: keyof typeof SKILLS, rules: (typeof RULES)[keyof typeof RULES]): number => {
    let [hits, all] = [0, 0];
    for (const night of WITH_STAR) {
      for (let i = 0; i < 6; i++) {
        const flight = new Flight(night, night.seed + i, { ...rules, hearts: 99 });
        const events = fly(flight, human(SKILLS[skill], i));
        all++;
        if (events.some((event) => event.type === 'crown' && event.hit)) hits++;
      }
    }
    return hits / all;
  };
  expect(share('child', RULES.gentle)).toBeGreaterThan(0.9);
  for (const skill of ['beginner', 'regular'] as const) expect(share(skill, RULES.classic), skill).toBeGreaterThan(0.8);
  expect(share('regular', RULES.daring), 'daring').toBeGreaterThan(0.6);
});
