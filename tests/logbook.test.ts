import { expect, it } from 'vitest';
import { EMPTY, enter, milestone, readLogbook } from '../src/game/logbook';

it('adds up every flight', () => {
  const one = enter(EMPTY, { delivered: 20, s: 1800.7 });
  expect(enter(one, { delivered: 5, s: 400 })).toEqual({ flights: 2, presents: 25, metres: 2200 });
  expect(EMPTY.flights).toBe(0);
});

it('has a word for round numbers, once and only for the highest', () => {
  const at = (presents: number) => ({ ...EMPTY, presents });
  expect(milestone(at(90), at(99))).toBeNull();
  expect(milestone(at(90), at(100))).toBe(100);
  expect(milestone(at(100), at(120))).toBeNull();
  expect(milestone(at(90), at(260))).toBe(250);
});

it('reads only numbers that make sense', () => {
  expect(readLogbook(undefined)).toEqual(EMPTY);
  expect(readLogbook({ flights: 'x', presents: -3, metres: Infinity })).toEqual(EMPTY);
  expect(readLogbook({ flights: 3, presents: 50.5, metres: 9000 })).toEqual({ flights: 3, presents: 50, metres: 9000 });
});
