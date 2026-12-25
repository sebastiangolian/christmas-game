import { expect, it } from 'vitest';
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

it.each(WITH_STAR)('the last present of $name reaches the star and pays for all the others', (night) => {
  const flight = new Flight(night, night.seed);
  const event = crownOf(fly(flight, autopilot));
  expect(event).toMatchObject({ hit: true, points: CROWN.points * flight.delivered });
  expect(flight.phase).toBe('arrived');
  // A nice ending, but not what decides about a record.
  expect(event!.points).toBeLessThan(flight.score * 0.12);
});

it('the giant and endless nights have an ending of their own', () => {
  expect(new Flight(NIGHTS.find(({ giantAt }) => giantAt)!, 1).crown).toBeNull();
  expect(new Flight(endlessNight(1), 1).crown).toBeNull();
  expect(new Flight(daringNight(NIGHTS[0]), 1, RULES.daring).crown).not.toBeNull();
});

it('a miss, or no throw at all, costs nothing', () => {
  const night = NIGHTS[1]!;
  const plain = new Flight(night, night.seed);
  const [hit] = [crownOf(fly(plain, autopilot))!];
  for (const last of [
    ({ aim, crown, time, x }: Flight) => ({ goal: { x: 9, y: 14 }, throwing: aim.crown === false && Math.abs(x - crown!.x(time + CROWN.flight)) > 4 }),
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
    expect(plain.score - flight.score).toBeGreaterThan(hit.points * 0.9);
  }
});

it('there is one present for the star, however often somebody throws', () => {
  const night = NIGHTS[0];
  const flight = new Flight(night, night.seed);
  let after = 0;
  fly(flight, then(() => ({ throwing: true })));
  const again = new Flight(night, night.seed);
  for (const event of fly(again, then(() => ({ throwing: true })))) if (event.type === 'throw' && event.present.crown !== null) after++;
  expect(after).toBe(1);
  expect(flight.row.count).toBe(flight.delivered);
});

it('small children reach the star, and others most of the time', () => {
  const share = (skill: keyof typeof SKILLS, rules: (typeof RULES)[keyof typeof RULES]): number => {
    let [hits, all] = [0, 0];
    for (const night of WITH_STAR) {
      for (let i = 0; i < 6; i++) {
        const flight = new Flight(night, night.seed + i, { ...rules, hearts: 99 });
        const event = crownOf(fly(flight, human(SKILLS[skill], i)));
        all++;
        if (event?.type === 'crown' && event.hit) hits++;
      }
    }
    return hits / all;
  };
  expect(share('child', RULES.gentle)).toBeGreaterThan(0.9);
  for (const skill of ['beginner', 'regular'] as const) {
    expect(share(skill, RULES.classic), skill).toBeGreaterThan(0.6);
    expect(share(skill, RULES.classic), skill).toBeLessThan(0.97);
  }
});
