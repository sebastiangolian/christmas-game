import { describe, expect, it } from 'vitest';
import { approach, clamp, damp, noise1, smoothstep } from '../src/core/math';
import { Random } from '../src/core/random';

describe('Random', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = Random.for(7, 3);
    const b = Random.for(7, 3);
    expect(Array.from({ length: 20 }, () => a.next())).toEqual(Array.from({ length: 20 }, () => b.next()));
  });

  it('gives neighbouring chunks unrelated sequences', () => {
    const firsts = Array.from({ length: 200 }, (_, chunk) => Random.for(1, chunk).next());
    expect(new Set(firsts).size).toBe(200);
    const mean = firsts.reduce((sum, value) => sum + value, 0) / firsts.length;
    expect(mean).toBeGreaterThan(0.4);
    expect(mean).toBeLessThan(0.6);
  });

  it('includes both ends of an integer range', () => {
    const random = new Random(5);
    const seen = new Set(Array.from({ length: 300 }, () => random.int(1, 4)));
    expect([...seen].sort()).toEqual([1, 2, 3, 4]);
  });
});

describe('math', () => {
  it('clamps, steps and approaches', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(smoothstep(0, 1, 0.5)).toBe(0.5);
    expect(approach(0, 10, 3)).toBe(3);
    expect(approach(0, -1, 3)).toBe(-1);
  });

  it('damps by the same amount in one long or two short frames', () => {
    const once = damp(0, 10, 4, 0.2);
    const twice = damp(damp(0, 10, 4, 0.1), 10, 4, 0.1);
    expect(twice).toBeCloseTo(once, 10);
  });

  it('keeps noise smooth and within -1..1', () => {
    for (let x = -20; x < 20; x += 0.1) {
      expect(Math.abs(noise1(x))).toBeLessThanOrEqual(1);
      expect(Math.abs(noise1(x) - noise1(x + 0.01))).toBeLessThan(0.05);
    }
  });
});
