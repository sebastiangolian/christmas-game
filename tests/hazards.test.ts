import { expect, it } from 'vitest';
import type { Hazard } from '../src/game/course';
import { Flight } from '../src/game/flight';
import { RULES } from '../src/game/rules';
import { distanceTo, geeseAt, GEYSER, geyserHeight, hazardShapes, JACK, jackHeight, planeAt, thunderAt, THUNDER_PERIOD, ROCKET, rocketAt } from '../src/game/hazards';
import { NIGHTS } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';

const geyser: Hazard = { id: 1, kind: 'geyser', x: 3, y: 0, s: 100, phase: 1 };
const moments = Array.from({ length: 200 }, (_, i) => (i / 200) * GEYSER.period);

it('a geyser rests about half of the time and then nothing is in the way', () => {
  const quiet = moments.filter((time) => hazardShapes(geyser, time).length === 0);
  expect(quiet.length / moments.length).toBeGreaterThan(0.35);
  expect(Math.max(...moments.map((time) => geyserHeight(geyser, time)))).toBeCloseTo(GEYSER.height, 1);
});

it('a geyser at its highest hits a sleigh at every height, but not one that passes beside it', () => {
  const time = moments.find((moment) => geyserHeight(geyser, moment) > GEYSER.height - 0.01)!;
  const [column] = hazardShapes(geyser, time);
  for (const y of [10, 16, 22]) expect(distanceTo(column!, 3, y, 100)).toBeLessThan(0);
  expect(distanceTo(column!, 7, 14, 100)).toBeGreaterThan(2);
});

it('a geyser does not jump between two moments, not even from one burst to the next', () => {
  for (let time = 0; time < GEYSER.period * 2; time += 1 / 60) {
    expect(Math.abs(geyserHeight(geyser, time + 1 / 60) - geyserHeight(geyser, time))).toBeLessThan(1.6);
  }
});

it('lightning is announced before it strikes, and then only the cloud is in the way', () => {
  const thunder: Hazard = { id: 2, kind: 'thunder', x: 0, y: 19, s: 100, phase: 2 };
  for (let time = 0; time < THUNDER_PERIOD * 3; time += 1 / 60) {
    if (!thunderAt(thunder, time).strike) expect(hazardShapes(thunder, time)).toHaveLength(1);
    // Long enough for a move to the side.
    else for (const before of [0.4, 0.7]) expect(thunderAt(thunder, time - before).warn > 0.1 || thunderAt(thunder, time - before).strike).toBe(true);
  }
});

it('geese turn without a jump', () => {
  const geese: Hazard = { id: 3, kind: 'geese', x: 0, y: 14, s: 100, phase: 0 };
  for (let time = 0; time < 12; time += 1 / 60) {
    const [now, next] = [geeseAt(geese, time), geeseAt(geese, time + 1 / 60)];
    now.birds.forEach((bird, i) => expect(Math.abs(bird.x - next.birds[i]!.x)).toBeLessThan(0.25));
  }
});

it('a jack rests in his box for a while and a toy plane never leaves its circle', () => {
  const jack: Hazard = { id: 4, kind: 'jack', x: 0, y: 0, s: 100, phase: 1 };
  const times = Array.from({ length: 200 }, (_, i) => (i / 200) * JACK.period);
  expect(times.filter((time) => hazardShapes(jack, time).length === 0).length / times.length).toBeGreaterThan(0.25);
  for (const time of times) expect(jackHeight(jack, time)).toBeLessThan(JACK.height + 2.3);
  const plane: Hazard = { id: 5, kind: 'plane', x: 2, y: 14, s: 100, phase: 0 };
  for (let time = 0; time < 10; time += 0.1) {
    const { x, s } = planeAt(plane, time);
    expect(Math.hypot(x - 2, s - 100)).toBeCloseTo(4.2, 5);
  }
});

it('a rocket warns for a second before it flies, and its sparks go out', () => {
  const hazard: Hazard = { id: 5, kind: 'rocket', x: 0, y: 0, s: 100, phase: 1 };
  let warned = 0;
  let starts = 0;
  let hot = 0;
  for (let time = 0; time < ROCKET.period * 4; time += 1 / 60) {
    const { warn, height } = rocketAt(hazard, time);
    const dangerous = hazardShapes(hazard, time).length > 0;
    if (warn > 0.05) warned += 1 / 60;
    if (dangerous) {
      hot += 1 / 60;
      if (warned) {
        starts++;
        expect(warned).toBeGreaterThan(1);
      }
      warned = 0;
      expect(warn).toBe(0);
      expect(height).toBeGreaterThan(0);
    }
  }
  expect(starts).toBeGreaterThanOrEqual(3);
  // Most of the time the way is free.
  expect(hot / (ROCKET.period * 4)).toBeLessThan(0.35);
});

it("the rockets of New Year's Eve go up when the sleigh comes by, close but never on the good line", () => {
  const night = NIGHTS.find(({ id }) => id === 'newyear')!;
  const flight = new Flight(night, night.seed, { ...RULES.classic, hearts: 99 });
  const passed = new Map<number, boolean>();
  while (flight.phase === 'flying') {
    flight.step(autopilot(flight));
    for (const hazard of flight.course.chunk(Math.floor(flight.s / 80)).hazards) {
      if (hazard.kind !== 'rocket' || hazard.s > flight.s || passed.has(hazard.id)) continue;
      passed.set(hazard.id, hazardShapes(hazard, flight.time).length > 0);
      expect(Math.abs(hazard.x - flight.course.guide(hazard.s).x)).toBeGreaterThan(3);
    }
  }
  expect(passed.size).toBeGreaterThan(15);
  expect([...passed.values()].filter(Boolean).length).toBeGreaterThan(passed.size / 2);
});
