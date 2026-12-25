import { expect, it } from 'vitest';
import { Flight } from '../src/game/flight';
import { RULES } from '../src/game/rules';
import { NIGHTS, type Night } from '../src/game/nights';
import { Errands } from '../src/game/pilot';
import { rate } from '../src/game/rating';
import { fly } from './helpers';

/** A child who taps the chimneys in view, sees them `far` ahead and overlooks some. */
const tapped = (night: Night, seed: number, far: number, overlooks: number): Flight => {
  const flight = new Flight(night, night.seed, RULES.gentle);
  const errands = new Errands(flight);
  let state = seed * 7919;
  const random = () => (state = (state * 48271) % 2147483647) / 2147483647;
  const seen = new Set<number>();
  fly(flight, (now) => {
    for (const { target } of now.course.targetsUpTo(now.s + far)) {
      if (seen.has(target!.id) || target!.s < now.s + 12 || target!.s > now.s + far) continue;
      seen.add(target!.id);
      if (random() >= overlooks) errands.visit(target!);
    }
    return { x: 0, y: 0, goal: errands.goal(), throwing: false };
  });
  return flight;
};

it.each(NIGHTS)('a child who only taps comes home from $name', (night) => {
  for (const seed of [1, 2, 3]) {
    const quick = tapped(night, seed, 140, 0.05);
    expect(quick.phase).toBe('arrived');
    expect(rate(quick).rating).toBeGreaterThanOrEqual(2);
    const slow = tapped(night, seed, 70, 0.3);
    expect(slow.phase).toBe('arrived');
    expect(rate(slow).rating, `${slow.delivered} of ${slow.presentCount}`).toBeGreaterThanOrEqual(1);
  }
});

it('the last present of a child who only taps reaches the star', () => {
  for (const night of NIGHTS.filter(({ giantAt }) => !giantAt)) expect(tapped(night, 1, 120, 0).crown!.state, night.id).toBe('hit');
});

it('flies nowhere until somebody asks, and leaves out what nobody has tapped', () => {
  const night = NIGHTS[0]!;
  const flight = new Flight(night, night.seed, RULES.gentle);
  const errands = new Errands(flight);
  expect(errands.goal()).toBeNull();
  errands.go(9);
  expect(errands.goal()!.x).toBeCloseTo(9, 0);
  const [, second, , fourth] = flight.course.targetsUpTo(600);
  errands.visit(fourth!.target!);
  errands.visit(second!.target!);
  expect(errands.goal()!.x).toBeCloseTo(second!.target!.x, 0);
  fly(flight, () => ({ x: 0, y: 0, goal: errands.goal(), throwing: false }), 45);
  expect([...flight.deliveredIds].filter((id) => id < 4)).toContain(second!.target!.id);
  expect(flight.deliveredIds.has(fourth!.target!.id)).toBe(true);
});
