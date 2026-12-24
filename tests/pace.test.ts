import { expect, it } from 'vitest';
import { Pace } from '../src/pace';

const run = (pace: Pace, ms: number, frames: number) => Array.from({ length: frames }, () => pace.frame(ms)).filter(Boolean);

it('keeps the picture on a fast computer', () => {
  expect(run(new Pace('high'), 16.7, 1000)).toEqual([]);
});

it('goes down step by step on a slow one and stops at the lowest', () => {
  expect(run(new Pace('high'), 40, 1000)).toEqual(['medium', 'low']);
});

it('forgives single long frames and pauses', () => {
  const pace = new Pace('high');
  for (let i = 0; i < 1000; i++) expect(pace.frame(i % 40 === 0 ? 120 : i % 333 === 0 ? 5000 : 16.7)).toBeNull();
});
