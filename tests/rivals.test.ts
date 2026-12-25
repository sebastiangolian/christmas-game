import { expect, it } from 'vitest';
import { NIGHTS } from '../src/game/nights';
import { flightOf, nextOpponent, opponentsOf } from '../src/game/rivals';

it.each(NIGHTS)('three opponents fly over $name, each better than the one before, as well as it is written', (night) => {
  const opponents = opponentsOf(night.id);
  expect(opponents.map(({ name }) => name)).toEqual(['Elf Pim', 'Mrs. Claus', 'the North Wind']);
  // When a course changes, these are the numbers for the ladder.
  expect(opponents.map((opponent) => flightOf(night, opponent).total)).toEqual(opponents.map(({ points }) => points));
  const [first, second, third] = opponents.map(({ points }) => points) as [number, number, number];
  expect(first * 1.1).toBeLessThan(second);
  expect(second * 1.2).toBeLessThan(third);
});

it('the next one is the first above the own best score', () => {
  const [first, second, third] = opponentsOf('hollow');
  expect(nextOpponent('hollow', 0)).toEqual(first);
  expect(nextOpponent('hollow', first!.points)).toEqual(first);
  expect(nextOpponent('hollow', first!.points + 5)).toEqual(second);
  expect(nextOpponent('hollow', third!.points + 5)).toBeNull();
  expect(nextOpponent('daily', 0)).toBeNull();
});
