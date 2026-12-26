import { expect, it } from 'vitest';
import { CHUNK, Course, HALF_WIDTH, isMiddle } from '../src/game/course';
import { Duel, DUEL_LANDS, duelNight, HASTIEST, Mirrored, mirrored } from '../src/game/duel';
import type { Controls } from '../src/game/flight';
import { autopilot } from '../src/game/pilot';
import { human, SKILLS } from './human';

const racers = [{ name: 'Zosia', gentle: false }, { name: 'Ben', gentle: false }] as const;
/** A pilot flies on the right half. For the first player his wishes are turned, as they would come from the keys. */
const seen = (controls: Controls): Controls => ({ ...controls, x: -controls.x, goal: controls.goal && { x: -controls.goal.x, y: controls.goal.y } });
const run = (duel: Duel, pilots = [autopilot, autopilot]) => {
  const events = [];
  for (let i = 0; i < 60 * 150 && !duel.isOver; i++) {
    duel.step([seen(pilots[0]!(duel.flights[0])), pilots[1]!(duel.flights[1])], 1 / 60);
    events.push(...duel.drainEvents());
  }
  return events;
};

it.each(DUEL_LANDS)('on $name both have the same half of the valley, and the middle belongs to nobody', ({ land }) => {
  for (const seed of [1, 22, 333]) {
    const night = duelNight(land, seed);
    const course = new Course(night, seed);
    const houses = course.targetsUpTo(night.length);
    expect(houses.length, `${seed}`).toBeGreaterThan(20);
    for (const { target, x } of houses) {
      if (isMiddle(target!.id)) expect(target!.x).toBeCloseTo(0);
      else expect(x).toBeGreaterThan(5);
      expect(target!.gold).toBe(isMiddle(target!.id));
    }
    const parts = Array.from({ length: Math.ceil(night.length / CHUNK) }, (_, i) => course.chunk(i));
    for (const hazard of parts.flatMap(({ hazards }) => hazards)) {
      expect(hazard.x, `${seed} ${hazard.kind}`).toBeGreaterThan(4);
      expect(hazard.x).toBeLessThanOrEqual(HALF_WIDTH);
    }
    expect(parts.flatMap(({ dares }) => dares)).toEqual([]);
    // The picture shows both halves, and every house in the middle once.
    const all = new Mirrored(night, seed).chunk(5).houses;
    const half = course.chunk(5).houses;
    expect(all.length).toBe(half.length * 2 - half.filter(({ target }) => target && isMiddle(target.id)).length);
  }
});

it.each(DUEL_LANDS)('two good pilots fly side by side over $name to the tree', ({ land }) => {
  const duel = new Duel(duelNight(land, 7), racers);
  const events = run(duel);
  const [left, right] = duel.flights;
  expect([left.phase, right.phase]).toEqual(['arrived', 'arrived']);
  expect(left.s).toBeCloseTo(right.s, 0);
  const middles = left.course.targetsUpTo(3000).filter(({ target }) => isMiddle(target!.id)).length;
  expect(duel.middles.size).toBe(middles);
  // Everything else both have got, and one of them every golden one.
  expect(left.delivered + right.delivered).toBeGreaterThan((left.course.targetCount - middles) * 2 + middles - 4);
  expect(left.golds + right.golds).toBe(middles);
  expect(events.filter(({ player }) => player === 0).length).toBeGreaterThan(20);
});

it('the one who is there first gets the golden chimney, and the other one has missed nothing', () => {
  const duel = new Duel(duelNight('hollow', 3), racers);
  run(duel, [(flight) => ({ ...autopilot(flight), throwing: autopilot(flight).throwing && !isMiddle(flight.aim.target?.id ?? 0) }), autopilot]);
  const [left, right] = duel.flights;
  expect([...duel.middles.values()].every((who) => who === 1)).toBe(true);
  expect(left.golds).toBe(0);
  expect(left.mishaps.skipped).toBe(0);
  expect(right.score).toBeGreaterThan(left.score);
  expect(duel.winner).toBe(1);
});

it('whoever throws at the golden chimney a moment too late loses nothing', () => {
  const duel = new Duel(duelNight('hollow', 3), racers);
  const idle: Controls = { x: 0, y: 0, goal: null, throwing: false };
  // The first player follows the same way, but throws only when the other one already has it.
  let late = 0;
  for (let i = 0; i < 60 * 150 && !duel.isOver; i++) {
    const [left, right] = duel.flights;
    const own = autopilot(left);
    const middle = isMiddle(left.aim.target?.id ?? 0);
    const before = duel.middles.size;
    duel.step([seen({ ...own, throwing: own.throwing && !middle }), autopilot(right)], 1 / 60);
    if (duel.middles.size === before) continue;
    const [presents, { multiplier }] = [left.presents.length, left];
    for (let k = 0; k < 12; k++) duel.step([k === 11 ? { ...idle, throwing: true } : idle, idle], 1 / 60);
    expect(left.presents.length).toBeLessThanOrEqual(presents);
    expect(left.multiplier).toBe(multiplier);
    late++;
  }
  expect(late).toBeGreaterThan(3);
  expect(duel.drainEvents().filter(({ player, event }) => player === 0 && event.type === 'wasted')).toEqual([]);
});

it('at the start each sees the ring below the own sleigh', () => {
  const duel = new Duel(duelNight('hollow', 3), racers);
  expect(duel.flights.map(({ aim }) => aim.x)).toEqual([6, 6]);
});

it('a hit costs points but ends nothing, and nobody falls behind', () => {
  const duel = new Duel(duelNight('candy', 5), [{ name: 'A', gentle: false }, { name: 'B', gentle: true }]);
  run(duel, [human(SKILLS.child, 3), () => ({ x: 0, y: 0, goal: null, throwing: false })]);
  expect(duel.flights.map(({ phase }) => phase)).toEqual(['arrived', 'arrived']);
  expect(Math.abs(duel.flights[0].s - duel.flights[1].s)).toBeLessThan(1);
});

it('the first player sees everything in a mirror', () => {
  expect(mirrored({ type: 'wasted', x: 3, fault: 'left' })).toEqual({ type: 'wasted', x: -3, fault: 'right' });
  expect(mirrored({ type: 'x', x: 3, target: { x: -2, y: 1 }, list: [1] })).toEqual({ type: 'x', x: -3, target: { x: 2, y: 1 }, list: [1] });
  const duel = new Duel(duelNight('hollow', 3), racers);
  const before = duel.placeOf(0).x;
  for (let i = 0; i < 40; i++) duel.step([{ x: -1, y: 0, goal: null, throwing: false }, { x: -1, y: 0, goal: null, throwing: false }], 1 / 60);
  expect(duel.placeOf(0).x).toBeLessThan(before);
  expect(duel.placeOf(1).x).toBeLessThan(6);
  // Nobody crosses the middle.
  for (let i = 0; i < 200; i++) duel.step([{ x: 1, y: 0, goal: null, throwing: false }, { x: -1, y: 0, goal: null, throwing: false }], 1 / 60);
  expect(duel.placeOf(0).x).toBeLessThan(-1);
  expect(duel.placeOf(1).x).toBeGreaterThan(1);
});

it('a golden chimney is worth double for whoever is behind, and nobody runs away with a multiplier', () => {
  const duel = new Duel(duelNight('hollow', 3), racers);
  const [left, right] = duel.flights;
  const idle: Controls = { x: 0, y: 0, goal: null, throwing: false };
  duel.step([idle, idle], 1 / 60);
  expect([left.goldWorth, right.goldWorth]).toEqual([3, 3]);
  Object.assign(left, { score: 1000 });
  Object.assign(right, { score: 950 });
  duel.step([idle, idle], 1 / 60);
  expect([left.goldWorth, right.goldWorth]).toEqual([3, 3]);
  Object.assign(right, { score: 800 });
  duel.step([idle, idle], 1 / 60);
  expect([left.goldWorth, right.goldWorth]).toEqual([3, 6]);
  run(duel);
  expect(Math.max(left.multiplier, right.multiplier)).toBe(2);
});

it('with unequal hands the race stays open for longer than half of the way, and the better one still wins more often', () => {
  let [close, better] = [0, 0];
  const lands = DUEL_LANDS.slice(0, 5);
  for (const { land } of lands) for (const seed of [7919, 15838, 23757]) {
    const duel = new Duel(duelNight(land, seed), racers);
    run(duel, [human(SKILLS.regular, seed), human(SKILLS.child, seed + 1)]);
    const [left, right] = duel.flights.map(({ score }) => score) as [number, number];
    close += Math.min(left, right) / Math.max(left, right);
    if (left > right) better++;
  }
  expect(close / (lands.length * 3)).toBeGreaterThan(0.78);
  expect(better).toBeGreaterThan(lands.length * 1.5);
});

it('for one goal a golden chimney needs both, and every other one counts for the valley', () => {
  const duel = new Duel(duelNight('hollow', 3), racers, 'together');
  run(duel);
  const { pair, middles, shared, flights } = duel;
  expect(pair.golds).toBeGreaterThan(3);
  expect(pair.targets).toBe((flights[1].course.targetCount - pair.golds) * 2 + pair.golds);
  expect(shared.size).toBeGreaterThan(pair.golds - 2);
  expect([...shared].every((id) => middles.has(id))).toBe(true);
  expect(pair.delivered).toBe(flights[0].delivered + flights[1].delivered - flights[0].golds - flights[1].golds + shared.size);
  expect(pair.rating).toBe(3);
  // With one who sleeps no golden one counts, and half of the others.
  const lonely = new Duel(duelNight('hollow', 3), racers, 'together');
  run(lonely, [() => ({ x: 0, y: 0, goal: null, throwing: false }), autopilot]);
  expect(lonely.pair.shared).toBe(0);
  expect(lonely.pair.rating).toBe(0);
  expect(lonely.pair.share).toBeGreaterThan(0.4);
});

it('every step of the way together is faster, and the last one can still be flown', () => {
  const speeds = [0, 5, HASTIEST].map((haste) => duelNight('pines', 3, haste).speed[1]);
  expect(speeds).toEqual([...speeds].sort((a, b) => a - b));
  for (const { land } of DUEL_LANDS) {
    const duel = new Duel(duelNight(land, 5, HASTIEST), racers, 'together');
    run(duel);
    expect(duel.pair.rating, land).toBeGreaterThan(1);
  }
});
