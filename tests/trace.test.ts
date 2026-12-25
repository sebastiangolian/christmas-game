import { expect, it } from 'vitest';
import { Flight } from '../src/game/flight';
import { NIGHTS } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { MARK, Trace } from '../src/game/trace';
import { load, save } from '../src/store';

const flown = (night = NIGHTS[0]!) => {
  const flight = new Flight(night, night.seed);
  const trace = new Trace();
  const places: { s: number; x: number; y: number }[] = [];
  while (flight.phase === 'flying') {
    flight.step(autopilot(flight));
    trace.follow(flight);
    places.push({ s: flight.s, x: flight.x, y: flight.y });
  }
  trace.close(flight);
  return { flight, trace, places };
};

it.each(NIGHTS)('keeps a whole flight over $name and its points', (night) => {
  const { flight, trace } = flown(night);
  const again = Trace.read(trace.toString())!;
  expect(again.total).toBe(flight.score);
  expect(again.marks).toHaveLength(trace.marks.length);
  expect(trace.toString().length).toBeLessThan(900);
});

it('flies where the sleigh was', () => {
  const { trace, places } = flown();
  const again = Trace.read(trace.toString())!;
  const off = places.filter(({ s }) => again.at(s)).map(({ s, x, y }) => Math.hypot(again.at(s)!.x - x, again.at(s)!.y - y));
  expect(off.length).toBeGreaterThan(places.length * 0.95);
  // The path has quick turns between two marks; the ghost may cut a corner, never leave the street.
  expect(Math.max(...off)).toBeLessThan(2.6);
  expect(off.reduce((sum, value) => sum + value) / off.length).toBeLessThan(0.5);
});

it('compares points at the same place and ends with the flight', () => {
  const trace = new Trace([{ x: 0, y: 14, score: 0 }, { x: 4, y: 14, score: 100 }, { x: 4, y: 14, score: 250 }]);
  expect([0, MARK * 1.5, MARK * 9].map((s) => trace.scoreAt(s))).toEqual([0, 100, 250]);
  expect(trace.at(MARK * 1.5)).not.toBeNull();
  expect(trace.at(MARK * 2)).toBeNull();
});

it.each([null, 3, '', 'AAAA', 'AAAAA', 'AAAA AAA', 'A'.repeat(4000)])('refuses a damaged flight %j', (text) => {
  expect(Trace.read(text)).toBeNull();
});

it('is remembered, but only when it makes sense', () => {
  const storage = { value: '{"traces":{"hollow":"AAAABBBB","pines":"!","city":7}}', getItem() { return this.value; }, setItem(_: string, next: string) { this.value = next; } };
  const saved = load(storage);
  expect(saved.traces).toEqual({ hollow: 'AAAABBBB' });
  save(saved, storage);
  expect(load(storage).traces).toEqual({ hollow: 'AAAABBBB' });
});

it('takes a daring score apart from the usual one where an older version has mixed them', () => {
  const [night] = NIGHTS as [(typeof NIGHTS)[number]];
  const usual = flown().trace;
  const other = flown({ ...night, seed: 56 }).trace;
  const storage = (nights: object, traces: object) => ({ getItem: () => JSON.stringify({ nights, traces }) });
  const traces = { hollow: usual.toString(), 'hollow!': other.toString() };
  expect(load(storage({ hollow: { rating: 3, score: other.total } }, traces)).nights.hollow).toEqual({ rating: 3, score: usual.total, daring: other.total });
  // A better usual flight stays, and nothing happens twice.
  expect(load(storage({ hollow: { rating: 3, score: 99_999 } }, traces)).nights.hollow).toEqual({ rating: 3, score: 99_999, daring: other.total });
  expect(load(storage({ hollow: { rating: 3, score: 5, daring: 7 } }, traces)).nights.hollow).toEqual({ rating: 3, score: 5, daring: 7 });
});
