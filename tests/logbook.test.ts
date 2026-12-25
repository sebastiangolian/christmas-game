import { expect, it } from 'vitest';
import { EMPTY, enter, milestone, readLogbook } from '../src/game/logbook';

it('adds up every flight', () => {
  const one = enter(EMPTY, { delivered: 20, s: 1800.7, friends: new Set([3, 8]) });
  expect(enter(one, { delivered: 5, s: 400, friends: new Set([3]) })).toEqual({ flights: 2, presents: 25, metres: 2200, told: 0, friends: 3 });
  expect(EMPTY.flights).toBe(0);
});

it('has a word for round numbers, once and only for the highest', () => {
  const at = (presents: number, told = 0) => milestone({ ...EMPTY, presents, told });
  expect(at(99)).toBeNull();
  expect(at(100)).toBe(100);
  expect(at(120, 100)).toBeNull();
  // Two at once, for example after an evening with friends.
  expect(at(260)).toBe(250);
  expect(at(260, 250)).toBeNull();
});

it('reads only numbers that make sense', () => {
  expect(readLogbook(undefined)).toEqual(EMPTY);
  expect(readLogbook({ flights: 'x', presents: -3, metres: Infinity })).toEqual(EMPTY);
  expect(readLogbook({ flights: 3, presents: 50.5, metres: 9000, told: 50 })).toEqual({ flights: 3, presents: 50, metres: 9000, told: 50, friends: 0 });
});
