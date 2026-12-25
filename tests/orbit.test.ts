import { describe, expect, it } from 'vitest';
import { Orbit } from '../src/ui/orbit';

const surface = (): HTMLElement => Object.assign(new EventTarget(), { setPointerCapture: () => undefined }) as unknown as HTMLElement;
const point = (type: string, pointerId: number, clientX: number, clientY: number) => Object.assign(new Event(type), { pointerId, clientX, clientY });
const settle = (orbit: Orbit) => {
  for (let i = 0; i < 200; i++) orbit.follow(1 / 60);
  return { ...orbit.follow(1 / 60)! };
};

describe('orbit', () => {
  it('does nothing until somebody takes a picture', () => {
    const target = surface();
    const orbit = new Orbit(target);
    expect(orbit.follow(0.1)).toBeNull();
    target.dispatchEvent(point('pointerdown', 1, 0, 0));
    target.dispatchEvent(point('pointermove', 1, 500, 0));
    orbit.start();
    const { turn } = settle(orbit);
    orbit.start();
    expect(settle(orbit).turn).toBeCloseTo(turn);
  });

  it('turns with one finger and comes closer with two', () => {
    const target = surface();
    const orbit = new Orbit(target);
    orbit.start();
    const first = settle(orbit);
    target.dispatchEvent(point('pointerdown', 1, 100, 100));
    target.dispatchEvent(point('pointermove', 1, 200, 100));
    const turned = settle(orbit);
    expect(turned.turn).toBeLessThan(first.turn);
    expect(turned.far).toBeCloseTo(first.far);
    target.dispatchEvent(point('pointerdown', 2, 200, 200));
    target.dispatchEvent(point('pointermove', 2, 200, 250));
    const close = settle(orbit);
    expect(close.far).toBeCloseTo(first.far / 1.5, 1);
    expect(close.turn).toBeCloseTo(turned.turn);
    // One finger is left and turns again.
    target.dispatchEvent(point('pointerup', 1, 200, 100));
    target.dispatchEvent(point('pointermove', 2, 100, 250));
    expect(settle(orbit).turn).toBeGreaterThan(turned.turn);
  });

  it('never goes under the ground, over the top or out of sight', () => {
    const orbit = new Orbit(surface());
    orbit.start();
    for (const [step, key, low, high] of [['up', 'lift', 1, 1.3], ['down', 'lift', -0.2, 0], ['closer', 'far', 6, 7], ['further', 'far', 40, 43]] as const) {
      for (let i = 0; i < 40; i++) orbit.step(step);
      expect(settle(orbit)[key]).toBeGreaterThan(low);
      expect(settle(orbit)[key]).toBeLessThan(high);
    }
  });
});
