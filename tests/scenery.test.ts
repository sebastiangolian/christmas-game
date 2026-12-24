import { describe, expect, it } from 'vitest';
import { CHUNK, Course } from '../src/game/course';
import { HOUSES } from '../src/game/houses';
import { NIGHTS } from '../src/game/nights';
import { decorate, drawnHeight, footOf, GROUND_STEPS, GROUND_X, groundHeight, underFoot } from '../src/render/scenery';

const nights = NIGHTS.filter(({ land }) => land !== 'clouds');

describe.each(nights)('the ground of $name', (night) => {
  it('is drawn through its exact height at every corner', () => {
    for (const x of GROUND_X.slice(0, -1)) for (let i = 0; i < 40; i++) {
      const s = (i * CHUNK) / GROUND_STEPS;
      expect(drawnHeight(x, s, night)).toBeCloseTo(groundHeight(x, s, night), 5);
    }
  });

  it('is even enough under every house', () => {
    const course = new Course(night, night.seed);
    let count = 0;
    for (let index = 0; index < 20; index++) {
      for (const { kind, x, s, scale } of decorate(night, night.seed, course.chunk(index)).houses) {
        count++;
        const { low, high } = underFoot(x, s, footOf(kind) * scale, night);
        expect(high - low, `${kind} at ${x.toFixed(1)}`).toBeLessThan(HOUSES[kind].walls * 0.75);
      }
    }
    // Pines and peaks have no houses on their slopes.
    if (night.land !== 'pines' && night.land !== 'peaks') expect(count).toBeGreaterThan(10);
  });
});
