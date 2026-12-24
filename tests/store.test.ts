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
  save(saved, storage);
  expect(load(storage).settings).toEqual({ music: 1, effects: 3, picture: 'low', gentle: false });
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
