import { describe, expect, it } from 'vitest';
import { CHUNK, Course } from '../src/game/course';
import { HOUSES } from '../src/game/houses';
import { ENDLESS, landAt, NIGHTS, type Land, type Night } from '../src/game/nights';
import { hasTrack, trackX } from '../src/game/track';
import type { Model } from '../src/render/builder';
import { LANDS, type PropKind } from '../src/render/lands';
import { buildProp } from '../src/render/models/props';
import { decorate, drawnHeight, footOf, GROUND_STEPS, GROUND_X, groundHeight, underFoot } from '../src/render/scenery';
import { footOfModel, standOn } from '../src/render/world';

const nights = NIGHTS.filter(({ land }) => land !== 'clouds');

const model = new Map<string, Model>();
const footFor = (land: Land, kind: PropKind, variant: number) => {
  const key = `${land} ${kind} ${variant}`;
  if (!model.has(key)) model.set(key, buildProp(kind, variant, LANDS[land]));
  return footOfModel(model.get(key)!);
};

/** Every decoration of a night, or of the first kilometres of Endless Night. */
const standing = (night: Night) => {
  const course = new Course(night, night.seed);
  const parts = Number.isFinite(night.length) ? Math.floor(night.length / CHUNK) : 100;
  return Array.from({ length: parts }, (_, index) => {
    const { land } = landAt(night, index * CHUNK);
    if (land === 'clouds') return [];
    return decorate(night, night.seed, course.chunk(index)).props.map((prop) => {
      const foot = footFor(land, prop.kind, prop.variant);
      return { ...prop, land, foot, y: standOn(prop.kind, prop.x, prop.s, prop.scale, foot, night) };
    });
  }).flat();
};

describe.each([...nights, ENDLESS])('the decorations of $name', (night) => {
  const props = standing(night);

  it('are on the ground on every side', () => {
    for (const { kind, x, s, scale, foot, y } of props) {
      if (y !== null && kind !== 'rock') expect(y - foot.depth * scale, `${kind} at ${x.toFixed(1)}`).toBeLessThanOrEqual(underFoot(x, s, foot.radius * scale, night).low + 1e-6);
    }
  });

  it('are not left out in great numbers', () => {
    for (const land of new Set(props.map((prop) => prop.land))) for (const kind of new Set(props.map((prop) => prop.kind))) {
      const all = props.filter((prop) => prop.kind === kind && prop.land === land);
      const missing = all.filter(({ y }) => y === null).length;
      if (all.length > 8) expect(missing / all.length, `${kind} in ${land}, ${missing} of ${all.length}`).toBeLessThan(0.45);
    }
  });
});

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

it.each(nights)('nothing long stands in a house or on the rails of $name', (night) => {
  const course = new Course(night, night.seed);
  for (let index = 0; index * CHUNK < night.length; index++) {
    const { props, houses } = decorate(night, night.seed, course.chunk(index));
    for (const { kind, x, s } of props.filter((prop) => prop.kind === 'ship' || prop.kind === 'deer')) {
      const room = kind === 'ship' ? 10 : 6.5;
      for (const house of houses) expect(Math.hypot(house.x - x, house.s - s), `${kind} at ${s.toFixed()}`).toBeGreaterThan(room);
      if (hasTrack(night, s)) expect(Math.abs(x - trackX(s)), `${kind} at ${s.toFixed()}`).toBeGreaterThan(room);
    }
  }
});
