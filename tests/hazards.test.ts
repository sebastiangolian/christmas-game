import { expect, it } from 'vitest';
import type { Hazard } from '../src/game/course';
import { distanceTo, GEYSER, geyserHeight, hazardShapes } from '../src/game/hazards';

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
