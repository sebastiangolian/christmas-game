import { expect, it } from 'vitest';
import { Flight } from '../src/game/flight';
import { RULES } from '../src/game/rules';
import { NIGHTS } from '../src/game/nights';
import { Party, partyNights } from '../src/game/party';
import { autopilot } from '../src/game/pilot';
import { rate } from '../src/game/rating';
import { Trace } from '../src/game/trace';
import { load, save } from '../src/store';
import { fly } from './helpers';

const points = (score: number) => new Trace([{ x: 0, y: 14, score: 0 }, { x: 0, y: 14, score }]);
const players = ['Ola', 'Tomek', 'Zuza'].map((name) => ({ name, gentle: false }));

it('gives everybody every course and counts the points', () => {
  const party = new Party(players, partyNights(NIGHTS, 2, 5));
  const turns: string[] = [];
  for (const score of [300, 500, 100, 400, 50, 450]) {
    turns.push(`${party.night.name} ${players[party.turn]!.name}`);
    party.land(points(score));
  }
  expect(new Set(turns).size).toBe(6);
  expect(party.over).toBe(true);
  expect(party.standings).toEqual([{ player: 0, place: 1, points: 700 }, { player: 1, place: 2, points: 550 }, { player: 2, place: 2, points: 550 }]);
  expect(party.winners).toEqual([0]);
});

it('flies against the leader of this course', () => {
  const party = new Party(players, partyNights(NIGHTS, 3, 5));
  expect(party.leader).toBeNull();
  party.land(points(300));
  expect(party.leader!.player).toBe(0);
  party.land(points(200));
  expect(party.leader!.player).toBe(0);
  party.land(points(900));
  // The next course has no leader yet.
  expect(party.leader).toBeNull();
  expect(party.last).toEqual({ player: 2, points: 900 });
});

it('two winners share the evening', () => {
  const party = new Party(players.slice(0, 2), partyNights(NIGHTS, 1, 5));
  party.land(points(300));
  party.land(points(300));
  expect(party.winners).toEqual([0, 1]);
});

it('finds courses for new players too, and never the same land twice', () => {
  for (let seed = 1; seed < 200; seed++) {
    const nights = partyNights([NIGHTS[0]!], 3, seed);
    expect(nights.map(({ name }) => name)).toEqual(['Snowy Hollow', 'Whispering Pines', 'Frozen Harbour']);
    expect(new Set(partyNights(NIGHTS, 3, seed).map(({ land }) => land)).size).toBe(3);
    expect(partyNights(NIGHTS, 3, seed).some(({ giantAt, ending }) => giantAt || ending)).toBe(false);
  }
});

it.each([1, 2, 3, 4, 5, 6])('every new course can be flown to the end, %i', (seed) => {
  for (const night of partyNights(NIGHTS, 3, seed * 77)) {
    const flight = new Flight(night, night.seed, RULES.classic);
    fly(flight, autopilot);
    expect(rate(flight).rating, `${night.name} ${night.seed}`).toBe(3);
  }
});

it('remembers who played', () => {
  const storage = { value: '{"players":[{"name":"Ola","gentle":true},{"name":7},null]}', getItem() { return this.value; }, setItem(_: string, next: string) { this.value = next; } };
  const saved = load(storage);
  expect(saved.players).toEqual([{ name: 'Ola', gentle: true }, { name: '', gentle: false }, { name: '', gentle: false }]);
  save(saved, storage);
  expect(load(storage).players).toEqual(saved.players);
  storage.value = '{"players":[{"name":"Ola"}]}';
  expect(load(storage).players).toEqual([]);
});

it('goes on after a break, and forgets an evening that makes no sense', () => {
  const party = new Party(players, partyNights(NIGHTS, 2, 5));
  expect(Party.read(party.toSaved())).toBeNull();
  party.land(points(300));
  party.land(points(500));
  const again = Party.read(JSON.parse(JSON.stringify(party.toSaved())))!;
  expect(again).toMatchObject({ turn: 2, round: 0 });
  expect(again.nights).toEqual(party.nights);
  expect(again.standings).toEqual(party.standings);
  expect(again.leader!.player).toBe(1);
  expect(again.leader!.trace.total).toBe(500);
  const good = party.toSaved();
  for (const bad of [null, 7, {}, { ...good, players: [] }, { ...good, courses: [['moon', 3]] }, { ...good, courses: [['city', 'x']] }, { ...good, points: ['a'] }, { ...good, points: Array(6).fill(1) }]) expect(Party.read(bad)).toBeNull();
});

it('an evening from before courses had a rhythm ends on the same houses', () => {
  const night = (courses: unknown) => Party.read({ players: [{ name: 'A' }, { name: 'B' }], courses, points: [100], leader: null })!.nights[0]!;
  const seeds = Array.from({ length: 12 }, (_, i) => i + 1);
  expect(seeds.every((seed) => night([['city', seed]]).rhythm === undefined)).toBe(true);
  expect(seeds.some((seed) => night([['city', seed, 1]]).rhythm)).toBe(true);
});

it('nobody has won while somebody has not flown yet', () => {
  const party = new Party(players, partyNights(NIGHTS, 1, 5));
  party.land(points(1370));
  party.stop();
  expect(party.over).toBe(true);
  expect(party.isFair).toBe(false);
  expect(party.winners).toEqual([]);
  // Everybody is still there.
  expect(party.standings).toHaveLength(players.length);
  for (let i = 1; i < players.length; i++) party.land(points(i));
  expect(party.winners).toEqual([0]);
});

it('takes over other names and gentle flights in the middle of an evening', () => {
  const party = new Party(players, partyNights(NIGHTS, 1, 5));
  party.land(points(10));
  party.rename([{ name: 'Mama', gentle: true }]);
  expect(party.players).toEqual([{ name: 'Mama', gentle: true }, ...players.slice(1)]);
  expect(Party.read(JSON.parse(JSON.stringify(party.toSaved())))!.players[0]).toEqual({ name: 'Mama', gentle: true });
});

it('nobody wins an evening by having flown one course more', () => {
  const party = new Party(players.slice(0, 2), partyNights(NIGHTS, 2, 5));
  for (const score of [300, 500, 250]) party.land(points(score));
  expect(party.standings[0]).toMatchObject({ player: 0, points: 550 });
  party.stop();
  expect(party.cut).toBe(true);
  expect(party.standings).toEqual([{ player: 1, place: 1, points: 500 }, { player: 0, place: 2, points: 300 }]);
});
