import { expect, it } from 'vitest';
import { DAWN } from '../src/game/dawn';
import { Flight } from '../src/game/flight';
import { endlessNight } from '../src/game/nights';
import { alongTrail, autopilot } from '../src/game/pilot';
import { called, DAWN_RANKS, nextRank, rankOf } from '../src/game/ranks';
import { DAWN_RULES } from '../src/game/rules';
import { fly, still } from './helpers';
import { human, SKILLS } from './human';

const race = (i: number): Flight => {
  const night = endlessNight(i * 7 + 1);
  return new Flight(night, night.seed, DAWN_RULES);
};
const median = (fast: (flight: Flight, i: number) => void): number =>
  Array.from({ length: 9 }, (_, i) => {
    const flight = race(i);
    fast(flight, i);
    return flight.s;
  }).sort((a, b) => a - b)[4]!;

it('the night is over when nobody delivers anything', () => {
  const flight = race(1);
  fly(flight, () => still);
  expect(flight.phase).toBe('lost');
  expect(flight.time).toBeLessThanOrEqual(DAWN.start + 0.1);
  expect(flight.time).toBeGreaterThan(DAWN.start - 6 * DAWN.hit);
});

it('presents bring seconds, a hit costs some, and no heart is lost', () => {
  const flight = race(2);
  const events = fly(flight, autopilot, 25);
  const won = events.flatMap((event) => (event.type === 'time' ? [event.seconds] : []));
  expect(won.length).toBeGreaterThan(5);
  expect(flight.dawn!.left).toBeCloseTo(DAWN.start - flight.time + won.reduce((sum, seconds) => sum + seconds, 0), 1);
  // Nobody can save up more than this.
  expect(flight.dawn!.left).toBeLessThanOrEqual(DAWN.most);
  const { left } = flight.dawn!;
  flight.safe = 0;
  flight.comet = 0;
  (flight as unknown as { hit: (at: object, by: string) => void }).hit({ x: 0, y: 14, s: flight.s }, 'cloud');
  expect(flight.dawn!.left).toBeCloseTo(left - DAWN.hit, 5);
  expect(flight.hearts).toBe(DAWN_RULES.hearts);
});

it('a better throw is worth more, and every one is worth less far out', () => {
  const { dawn } = race(3);
  expect(dawn!.worthOf(0, true, false)).toBeGreaterThan(dawn!.worthOf(0, false, false));
  expect(dawn!.worthOf(0, false, true)).toBeGreaterThan(dawn!.worthOf(0, false, false));
  expect(dawn!.worthOf(6000, true, false)).toBeLessThan(dawn!.worthOf(1000, true, false));
});

it('who flies better gets further, and nobody flies forever', () => {
  const [child, beginner, regular] = (['child', 'beginner', 'regular'] as const).map((skill) => median((flight, i) => fly(flight, human(SKILLS[skill], i)))) as [number, number, number];
  const brave = median((flight) => fly(flight, (now) => ({ ...autopilot(now), goal: alongTrail(now) ?? autopilot(now).goal })));
  expect(child).toBeGreaterThan(1500);
  expect(beginner).toBeGreaterThan(child * 1.15);
  expect(regular).toBeGreaterThan(beginner * 1.1);
  expect(brave).toBeGreaterThan(regular * 1.3);
  expect(brave).toBeLessThan(25_000);
});

it('has names of its own', () => {
  expect(rankOf(2500, true)?.name).toBe('Early Bird');
  expect(rankOf(2500)).toBeNull();
  expect(nextRank(2500, true)).toBe(DAWN_RANKS[1]);
  expect([DAWN_RANKS[0]!, DAWN_RANKS[1]!].map(called)).toEqual(['an Early Bird', 'a Dawn Chaser']);
});

it('far out a present alone keeps nobody in the air, so the night ends for everybody', () => {
  const { dawn } = race(3);
  expect(dawn!.worthOf(21000, true, false)).toBeLessThan(dawn!.worthOf(10000, true, false) * 0.65);
  // Takes every trail, and is never tired.
  for (let i = 0; i < 3; i++) {
    const flight = race(i);
    fly(flight, (now) => ({ ...autopilot(now), ...(alongTrail(now) ? { goal: alongTrail(now) } : {}) }), 1500, 1 / 30);
    expect(flight.phase, String(i)).toBe('lost');
    expect(flight.s).toBeLessThan(26000);
  }
});
