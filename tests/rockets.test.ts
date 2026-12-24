import { Color } from 'three';
import { expect, it } from 'vitest';
import { Stage } from '../src/render/stage';

/** Sparks of one rocket on its way up, drawn at a frame rate. */
const sparks = (seconds: number, dt: number): number => {
  let count = 0;
  const rocket = { from: { x: 0, y: 7, s: 100 }, to: { x: 6, y: 20, s: 118 }, age: 0, big: false, colors: [new Color('red')] };
  const stage = { rockets: [rocket], sparks: { add: () => count++ }, burst: () => undefined };
  const { playRockets } = Stage.prototype as unknown as { playRockets: (this: typeof stage, flight: { speed: number }, dt: number) => void };
  for (let frame = 0; frame < Math.round(seconds / (dt || 1 / 60)); frame++) playRockets.call(stage, { speed: 26 }, dt);
  return count;
};

it('a rocket has all its colours on every display', () => {
  const colors = [new Color('red'), new Color('gold')];
  for (const rate of [60, 90, 120, 144]) {
    const seen = new Set<Color>();
    const stage = {
      rockets: [{ from: { x: 0, y: 7, s: 100 }, to: { x: 6, y: 20, s: 118 }, age: 0, big: false, colors }],
      sparks: { add: ({ color }: { color: Color }) => seen.add(color) }, burst: () => undefined,
    };
    const { playRockets } = Stage.prototype as unknown as { playRockets: (this: typeof stage, flight: { speed: number }, dt: number) => void };
    for (let frame = 0; frame < rate * 0.3; frame++) playRockets.call(stage, { speed: 26 }, 1 / rate);
    expect(seen.size, `${rate} Hz`).toBe(2);
  }
});

it('a rocket makes no sparks in a pause, where they would pile up into a white flash', () => {
  expect(sparks(15, 0)).toBe(0);
});

it('a rocket is as bright on a fast display as on a slow one', () => {
  const average = (dt: number) => Array.from({ length: 40 }, () => sparks(0.3, dt)).reduce((sum, n) => sum + n) / 40;
  expect(average(1 / 60) / average(1 / 144)).toBeCloseTo(1, 0);
  expect(average(1 / 60)).toBeGreaterThan(25);
});
