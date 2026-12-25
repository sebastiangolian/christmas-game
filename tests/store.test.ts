import { expect, it } from 'vitest';
import { load, save } from '../src/store';

const memory = (value: string | null = null) => ({
  value,
  getItem() { return this.value; },
  setItem(_key: string, next: string) { this.value = next; },
});

it('remembers settings', () => {
  const storage = memory();
  const saved = load(storage);
  saved.settings.music = 1;
  saved.settings.picture = 'low';
  saved.settings.pair = true;
  save(saved, storage);
  expect(load(storage).settings).toEqual({ music: 1, effects: 3, picture: 'low', level: 'classic', pair: true, single: false });
});

it('keeps a gentle flight that was switched on before there were three levels', () => {
  expect(load(memory('{"settings":{"gentle":true}}')).settings.level).toBe('gentle');
  expect(load(memory('{"settings":{"gentle":false}}')).settings.level).toBe('classic');
  expect(load(memory('{"settings":{"gentle":true,"level":"daring"}}')).settings.level).toBe('daring');
  expect(load(memory('{"settings":{"level":"impossible"}}')).settings.level).toBe('classic');
});

it.each(['', 'null', '{"settings":3}', '{"settings":{"music":"loud","picture":"huge"}}', '{broken'])('starts fresh from damaged data %j', (value) => {
  expect(load(memory(value))).toEqual(load(memory()));
});

it('survives a full or blocked storage', () => {
  expect(() => save(load(memory()), { setItem: () => { throw new Error('full'); } })).not.toThrow();
});

it('remembers results and repairs impossible ones', () => {
  const nights = '{"nights":{"hollow":{"rating":2,"score":1200,"wreaths":true},"pines":{"rating":9,"score":-4},"peaks":null}}';
  expect(load(memory(nights)).nights).toEqual({
    hollow: { rating: 2, score: 1200, wreaths: true }, pines: { rating: 0, score: 0 }, peaks: { rating: 0, score: 0 },
  });
});

it('remembers the sleigh and the longest endless night', () => {
  const storage = memory();
  save({ ...load(storage), sleigh: 'ice', distance: 4321 }, storage);
  expect(load(storage)).toMatchObject({ sleigh: 'ice', distance: 4321 });
  expect(load(memory('{"sleigh":7,"distance":"far"}'))).toMatchObject({ sleigh: 'classic', distance: 0 });
});

it('understands the sound switches of the first version', () => {
  const { settings } = load({ getItem: () => '{"settings":{"music":false,"effects":true}}' });
  expect(settings).toMatchObject({ music: 0, effects: 3 });
});

it('remembers granted wishes and the team, and drops impossible ones', () => {
  const storage = memory('{"team":"huskies","nights":{"hollow":{"rating":1,"score":5,"wishes":[2,0,7,"1"]},"pines":{"rating":1,"score":5,"wishes":"all"}}}');
  const saved = load(storage);
  expect(saved.team).toBe('huskies');
  expect(saved.nights).toEqual({ hollow: { rating: 1, score: 5, wishes: [0, 2] }, pines: { rating: 1, score: 5 } });
});
