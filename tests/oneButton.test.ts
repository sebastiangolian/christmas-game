import { expect, it } from 'vitest';
import { Random } from '../src/core/random';
import { Flight } from '../src/game/flight';
import { NIGHTS, type Night } from '../src/game/nights';
import { steered } from '../src/game/pilot';
import { ONE_BUTTON_RULES } from '../src/game/rules';
import { rate } from '../src/game/rating';

/** Santa steers. The small hand decides only when it presses. */
const fly = (night: Night, press: (flight: Flight) => boolean) => {
  const flight = new Flight(night, night.seed, ONE_BUTTON_RULES);
  const events = [];
  for (let i = 0; i < 60 * 300 && flight.phase === 'flying'; i++) {
    flight.step(steered(flight, press(flight)), 1 / 60);
    events.push(...flight.drainEvents());
  }
  return { flight, events };
};

/** Sees the green ring, and needs a third to two thirds of a second. */
const slow = (seed: number) => {
  const random = Random.for(seed, 1);
  let [seen, at] = [0, 0];
  return ({ aim, time }: Flight): boolean => {
    const id = aim.target?.id ?? (aim.giant ? -1 : aim.crown ? -2 : 0);
    if (id !== seen) [seen, at] = [id, time + random.range(0.33, 0.66)];
    if (!id || time < at) return false;
    at = time + 0.6;
    return true;
  };
};

it.each(NIGHTS)('on $name whoever only presses all the time brings every present', (night) => {
  let n = 0;
  const { flight, events } = fly(night, () => n++ % 14 === 0);
  expect(flight.phase).toBe('arrived');
  expect(rate(flight).share).toBeGreaterThan(0.97);
  // Presents beside a chimney cost nothing and are no mistake.
  expect(events.filter(({ type }) => type === 'wasted').every((event) => 'free' in event && event.free)).toBe(true);
  expect(events.some(({ type }) => type === 'wasted')).toBe(true);
  expect(flight.mishaps.faults).toEqual({});
});

it.each(NIGHTS)('on $name a slow hand finds most chimneys', (night) => {
  for (const seed of [3, 4]) {
    const { flight } = fly(night, slow(seed));
    expect(flight.phase).toBe('arrived');
    expect(rate(flight).share, String(seed)).toBeGreaterThan(0.6);
  }
});

it('nothing is thrown by itself', () => {
  const { flight } = fly(NIGHTS[0]!, () => false);
  expect(flight.phase).toBe('arrived');
  expect(flight.delivered).toBe(0);
});
