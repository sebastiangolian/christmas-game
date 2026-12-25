import { expect, it } from 'vitest';
import { adviceFor, noMishaps, richerWith, type Mishaps } from '../src/game/advice';
import { Flight } from '../src/game/flight';
import { RULES } from '../src/game/rules';
import { NIGHTS } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { fly } from './helpers';
import { human, SKILLS } from './human';

const said = (mishaps: Partial<Mishaps>, lost = false, autoThrow = false) => adviceFor({ ...noMishaps(), ...mishaps }, lost, autoThrow);

it('names the mistake that stands out, and only that', () => {
  expect(said({ faults: { early: 8, late: 3, left: 1 } })).toContain('too early');
  expect(said({ faults: { early: 5, late: 5 } })).toBeNull();
  expect(said({ faults: { late: 3 } })).toBeNull();
  expect(said({ faults: { early: 2 }, skipped: 9 })).toContain('9 chimneys got no throw');
  expect(said({ hits: { snowball: 2, cloud: 1 } }, true)).toContain('Snowballs');
  expect(said({ hits: { snowball: 1, cloud: 1, arch: 1 } }, true)).toBeNull();
  // Whoever has come home does not need to hear about hits.
  expect(said({ hits: { snowball: 2 } })).toBeNull();
});

it('never blames somebody for a throw that Santa makes', () => {
  expect(said({ faults: { early: 9 } }, false, true)).toBeNull();
  expect(said({ skipped: 6 }, false, true)).toContain('Santa throws');
});

it('is counted during the flight', () => {
  const night = NIGHTS[3]!;
  const good = new Flight(NIGHTS[0]!, NIGHTS[0]!.seed);
  fly(good, autopilot);
  expect(good.mishaps).toEqual(noMishaps());
  const idle = new Flight(night, night.seed);
  fly(idle, (now) => ((now.safe = 1), { ...autopilot(now), throwing: false }));
  expect(idle.mishaps.skipped).toBe(idle.presentCount);
  for (let seed = 1; seed <= 6; seed++) {
    const flight = new Flight(night, night.seed, RULES.classic);
    let [wasted, hits] = [0, 0];
    for (const { type, ...event } of fly(flight, human(SKILLS.child, seed))) {
      if (type === 'wasted' && 'fault' in event && event.fault) wasted++;
      if (type === 'hit') hits++;
    }
    const sum = (counts: object) => Object.values(counts).reduce((all: number, count: number) => all + count, 0);
    expect(sum(flight.mishaps.faults)).toBe(wasted);
    expect(sum(flight.mishaps.hits)).toBe(hits);
    expect(hits).toBe(flight.hits);
  }
});

it('does not say that nobody threw at a chimney when the throw came far too early', () => {
  const night = NIGHTS[0]!;
  const flight = new Flight(night, night.seed);
  const thrown = new Set<number>();
  // Once for every chimney, about a second before the right moment.
  fly(flight, (now) => {
    now.safe = 1;
    const next = now.course.targetsUpTo(now.s + 60).find(({ target }) => target!.s > now.s && !thrown.has(target!.id))?.target;
    const throwing = !!next && next.s - now.s < 52;
    if (throwing) thrown.add(next.id);
    return { ...autopilot(now), throwing };
  });
  expect(adviceFor(flight.mishaps, false, false)).toContain('too early');
  expect(flight.mishaps.skipped).toBeLessThan(3);
});

it('tells somebody with every star where more points are', () => {
  const richer = (hits: Mishaps['hits'], trails: number, perfects = 30) => richerWith({ ...noMishaps(), hits }, trails, perfects, 40);
  expect(richer({ cloud: 1 }, 3)).toMatch(/^The hit took the whole multiplier/);
  expect(richer({ cloud: 1, balloon: 1 }, 3)).toMatch(/^Every hit takes/);
  expect(richer({}, 1)).toMatch(/^A trail of blue stars was left/);
  expect(richer({}, 3)).toMatch(/^3 trails of blue stars were left/);
  expect(richer({}, 0, 12)).toContain('the middle of the ring');
  expect(richer({}, 0, 39)).toBeNull();
});
