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

it('notices a computer that needs half a second for a frame', () => {
  expect(run(new Pace('high'), 450, 30)).toEqual(['medium', 'low']);
});

it('gives the nice picture back when 30 frames per second are a limit of the phone', () => {
  const pace = new Pace('high');
  expect(run(pace, 33.3, 2000)).toEqual(['medium', 'low', 'high']);
  // If the nice picture is then too much after all, it stays simple.
  expect(run(pace, 48, 2000)).toEqual(['medium', 'low']);
  expect(run(pace, 33.3, 2000)).toEqual([]);
});

it('stays simple on a computer that is only just fast enough for it', () => {
  const pace = new Pace('high');
  const heard = Array.from({ length: 2000 }, () => pace.frame({ high: 60, medium: 40, low: 26, minimal: 16 }[pace.quality])).filter(Boolean);
  expect(heard).toEqual(['medium', 'low']);
});
