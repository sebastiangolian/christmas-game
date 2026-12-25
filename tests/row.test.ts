import { expect, it } from 'vitest';
import { Row } from '../src/game/row';

const start = () => {
  const steps: string[] = [];
  return { steps, row: new Row((value, up) => steps.push(`${up ? '+' : '-'}${value}`)) };
};
const times = (count: number, act: () => void): void => Array.from({ length: count }).forEach(act);

it('every third delivery or close call is a step, up to five', () => {
  const { row, steps } = start();
  times(2, () => row.deliver());
  row.lift();
  expect(row).toMatchObject({ multiplier: 2, count: 2, best: 2 });
  times(30, () => row.deliver());
  expect(row).toMatchObject({ multiplier: 5, count: 32 });
  expect(steps).toEqual(['+2', '+3', '+4', '+5']);
});

it('a miss ends the row and costs one step, a hit costs all', () => {
  const { row, steps } = start();
  times(20, () => row.deliver());
  steps.length = 0;
  row.miss();
  expect(row).toMatchObject({ multiplier: 4, count: 0, best: 20 });
  row.miss();
  expect(row.multiplier).toBe(3);
  row.hit();
  row.miss();
  expect(row).toMatchObject({ multiplier: 1, count: 0, best: 20 });
  expect(steps).toEqual(['-4', '-3', '-1']);
});

it('a jump is exactly one step, wherever the multiplier stands', () => {
  for (const lifts of [0, 1, 2, 3, 5]) {
    const { row, steps } = start();
    times(lifts, () => row.lift());
    const before = row.multiplier;
    steps.length = 0;
    row.jump();
    expect(row.multiplier).toBe(before + 1);
    expect(steps).toHaveLength(1);
  }
  const { row, steps } = start();
  times(12, () => row.lift());
  steps.length = 0;
  row.jump();
  expect(steps).toEqual([]);
});
