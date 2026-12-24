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
  saved.settings.music = false;
  saved.settings.picture = 'low';
  save(saved, storage);
  expect(load(storage).settings).toEqual({ music: false, effects: true, picture: 'low' });
});

it.each(['', 'null', '{"settings":3}', '{"settings":{"music":"loud","picture":"huge"}}', '{broken'])('starts fresh from damaged data %j', (value) => {
  expect(load(memory(value))).toEqual(load(memory()));
});

it('survives a full or blocked storage', () => {
  expect(() => save(load(memory()), { setItem: () => { throw new Error('full'); } })).not.toThrow();
});
