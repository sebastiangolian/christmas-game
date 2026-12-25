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
    expect(orbit.follow(0.1)).toBeNull();
    // A drag from before does not go on in the picture, and one after it changes nothing.
    orbit.start();
    const first = settle(orbit);
    target.dispatchEvent(point('pointermove', 1, 900, 0));
    expect(settle(orbit)).toEqual(first);
    target.dispatchEvent(point('pointerdown', 2, 0, 0));
    orbit.stop();
    const wheel = Object.assign(new Event('wheel', { cancelable: true }), { deltaY: 100, ctrlKey: false });
    target.dispatchEvent(wheel);
    expect(wheel.defaultPrevented).toBe(false);
    expect(orbit.follow(0.1)).toBeNull();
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

  it('follows the sticks and triggers of a gamepad while they are held', () => {
    const orbit = new Orbit(surface());
    orbit.start();
    const first = settle(orbit);
    for (let i = 0; i < 60; i++) orbit.push(1, 0.5, 1, 1 / 60);
    const now = settle(orbit);
    expect(now.turn).toBeGreaterThan(first.turn + 1);
    expect(now.lift).toBeGreaterThan(first.lift + 0.3);
    expect(now.far).toBeLessThan(first.far * 0.6);
  });

  it('takes a pinch on a trackpad for itself', () => {
    const target = surface();
    const orbit = new Orbit(target);
    orbit.start();
    const { far } = settle(orbit);
    const pinch = Object.assign(new Event('wheel', { cancelable: true }), { deltaY: -12, ctrlKey: true });
    target.dispatchEvent(pinch);
    expect(pinch.defaultPrevented).toBe(true);
    const near = settle(orbit).far;
    expect(near).toBeLessThan(far * 0.95);
    // The same in Safari.
    for (const [type, scale] of [['gesturestart', 1], ['gesturechange', 2]] as const) target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { scale }));
    expect(settle(orbit).far).toBeCloseTo(Math.max(6.5, near / 2), 1);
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
