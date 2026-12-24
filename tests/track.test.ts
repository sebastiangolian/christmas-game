import { describe, expect, it } from 'vitest';
import { CHUNK, Course, HALF_WIDTH } from '../src/game/course';
import { HOUSES } from '../src/game/houses';
import { NIGHTS } from '../src/game/nights';
import { decorate, groundHeight } from '../src/render/scenery';
import { hasTrack, trackEnd, trackX, trackY } from '../src/render/track';

describe.each(NIGHTS.filter((night) => hasTrack(night, 100)))('the railway in $name', (night) => {
  it('lies on level ground beside the flight', () => {
    for (let s = 0; s < trackEnd(night) - 1; s += 7) {
      expect(trackX(s)).toBeGreaterThan(HALF_WIDTH + 2);
      for (const side of [-1.5, 0, 1.5]) expect(Math.abs(groundHeight(trackX(s) + side, s, night) - trackY(s))).toBeLessThan(0.4);
    }
  });

  it('has nothing standing on it', () => {
    const course = new Course(night, night.seed);
    for (let index = 0; index * CHUNK < trackEnd(night); index++) {
      const chunk = course.chunk(index);
      const { houses, props } = decorate(night, night.seed, chunk);
      for (const house of [...chunk.houses, ...houses]) {
        expect(Math.abs(house.x - trackX(house.s)) - HOUSES[house.kind].width / 2, `${house.kind} at ${house.s}`).toBeGreaterThan(1.4);
      }
      for (const prop of props) expect(Math.abs(prop.x - trackX(prop.s)), `${prop.kind} at ${prop.s}`).toBeGreaterThan(4);
    }
  });
});
