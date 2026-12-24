import { expect, it } from 'vitest';
import type { Hazard } from '../src/game/course';
import { distanceTo, geeseAt, GEYSER, geyserHeight, hazardShapes, JACK, jackHeight, planeAt, thunderAt, THUNDER_PERIOD } from '../src/game/hazards';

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
