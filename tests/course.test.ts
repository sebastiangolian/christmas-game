import { describe, expect, it } from 'vitest';
import { CHUNK, Course, HALF_WIDTH, MAX_Y, MIN_Y, ROW, type Chunk } from '../src/game/course';
import { HOUSES } from '../src/game/houses';
import { daringNight, difficulty, ENDLESS, endlessNight, LAND_LENGTH, landAt, madeOf, NIGHTS, ramp } from '../src/game/nights';
import { groundHeight } from '../src/render/scenery';

const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
const chunksOf = (course: Course, length = course.night.length): Chunk[] =>
  Array.from({ length: Math.ceil(length / CHUNK) }, (_, index) => course.chunk(index));

describe.each([...NIGHTS, ENDLESS])('course of $name', (night) => {
  const length = Number.isFinite(night.length) ? night.length : 8000;

  it('is the same for the same seed, in any order of building', () => {
    const a = new Course(night, 42);
    const b = new Course(night, 42);
    const forwards = chunksOf(a, 1200);
    const backwards = Array.from({ length: 15 }, (_, i) => b.chunk(14 - i)).reverse();
    expect(backwards).toEqual(forwards);
  });

  it('keeps every marked chimney reachable and visible', () => {
    for (const seed of seeds) {
      const targets = new Course(night, seed).targetsUpTo(length).filter((house) => house.s < length);
      expect(targets.length).toBeGreaterThan(15);
      targets.forEach((house, i) => {
        expect(Math.abs(house.target!.x)).toBeLessThan(HALF_WIDTH);
        expect(house.target!.y).toBeLessThan(MIN_Y + 3);
        const previous = targets[i - 1];
        if (previous) {
          expect(house.s - previous.s).toBeGreaterThanOrEqual(2 * ROW);
          expect(Math.abs(house.x - previous.x)).toBeLessThanOrEqual(
            Math.max(8.5, ((house.s - previous.s) / night.speed[0]) * 12),
          );
        }
      });
    }
  });

  it('has no houses inside each other', () => {
    for (const seed of seeds) {
      for (const { houses } of chunksOf(new Course(night, seed), length)) {
        for (const a of houses) {
          for (const b of houses) {
            if (a === b || a.s !== b.s) continue;
            const room = Math.abs(a.x - b.x) - (HOUSES[a.kind].width + HOUSES[b.kind].width) / 2;
            expect(room, `${a.kind} and ${b.kind} at ${a.s}`).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it('puts stars and pick-ups where the sleigh can fly', () => {
    for (const chunk of chunksOf(new Course(night, 9), length)) {
      for (const thing of [...chunk.stars, ...chunk.pickups]) {
        expect(Math.abs(thing.x)).toBeLessThanOrEqual(HALF_WIDTH);
        expect(thing.y).toBeGreaterThanOrEqual(MIN_Y);
        expect(thing.y).toBeLessThanOrEqual(MAX_Y);
      }
    }
  });
});

it.each(NIGHTS.filter(({ rhythm }) => rhythm))('$name has volleys and squares to breathe', (night) => {
  // The countdown has a way of its own.
  const course = new Course(night, night.seed);
  const houses = course.targetsUpTo(night.length).filter(({ s }) => s < course.countFrom);
  const seconds = houses.slice(1).map(({ s }, i) => (s - houses[i]!.s) / ramp(night.speed, difficulty(night, s)));
  const even = new Course({ ...night, rhythm: undefined }, night.seed).targetCount;
  expect(Math.abs(course.targetCount - even)).toBeLessThan(4);
  // Long enough to breathe, too short to be bored.
  expect(Math.max(...seconds)).toBeLessThan(5);
  const beats = seconds.map((_, i) => night.rhythm![i % night.rhythm!.length]!);
  const mean = (of: number[]) => of.reduce((sum, value) => sum + value, 0) / of.length;
  expect(mean(seconds.filter((_, i) => beats[i]! > 1.4))).toBeGreaterThan(1.7 * mean(seconds.filter((_, i) => beats[i]! < 0.8)));
  // A volley is nearly in line: no steering from side to side.
  houses.slice(1).forEach(({ x }, i) => beats[i]! < 0.8 && expect(Math.abs(x - houses[i]!.x)).toBeLessThanOrEqual(3));
});

it('every land of Endless Night keeps its rhythm, and pines and peaks stay even', () => {
  const variation = new Map<string, number[]>();
  for (const seed of [0, 1, 2, 3, 4, 5, 6]) {
    const night = endlessNight(seed);
    const houses = new Course(night, seed).targetsUpTo(8000);
    houses.slice(1).forEach(({ s }, i) => {
      const { land, mix } = landAt(night, houses[i]!.s);
      const usual = ramp(night.gap, difficulty(night, houses[i]!.s));
      if (!mix) variation.set(land, [...(variation.get(land) ?? []), (s - houses[i]!.s) / usual]);
      // Never longer than somebody can wait for the next one.
      expect((s - houses[i]!.s) / ramp(night.speed, difficulty(night, s))).toBeLessThan(6.5);
    });
  }
  const spread = (land: string) => { const gaps = variation.get(land)!; return Math.max(...gaps) - Math.min(...gaps); };
  for (const land of ['hollow', 'harbour', 'city', 'candy', 'pole']) expect(spread(land), land).toBeGreaterThan(0.9);
  for (const land of ['pines', 'peaks']) expect(spread(land), land).toBeLessThan(0.7);
});

it('gives ids that do not repeat', () => {
  const chunks = chunksOf(new Course(ENDLESS, 3), 8000);
  for (const kind of ['stars', 'hazards', 'pickups'] as const) {
    const ids = chunks.flatMap((chunk) => chunk[kind].map((thing) => thing.id));
    expect(new Set(ids).size).toBe(ids.length);
  }
});

it('turns one land into the next on an endless flight', () => {
  expect(landAt(ENDLESS, 100)).toMatchObject({ land: 'hollow', mix: 0 });
  expect(landAt(ENDLESS, LAND_LENGTH - 1).mix).toBeGreaterThan(0.95);
  expect(landAt(ENDLESS, LAND_LENGTH)).toMatchObject({ land: 'pines', mix: 0 });
  expect(landAt(NIGHTS[2]!, 5000)).toEqual({ land: 'harbour', next: 'harbour', mix: 0 });
  // No step in the ground where they meet.
  for (let s = LAND_LENGTH - 200; s < LAND_LENGTH + 200; s++) {
    for (const x of [0, 25, 60, 100]) expect(Math.abs(groundHeight(x, s, ENDLESS) - groundHeight(x, s + 1, ENDLESS))).toBeLessThan(1.4);
  }
});

it('every land of Endless Night has its own houses and obstacles', () => {
  const course = new Course(ENDLESS, 5);
  const lands = ENDLESS.lands!;
  for (let index = 0; index < (LAND_LENGTH / CHUNK) * lands.length; index++) {
    const start = index * CHUNK;
    const { houses, hazards } = madeOf(ENDLESS, start);
    expect(houses).toBe(NIGHTS.find(({ land }) => land === landAt(ENDLESS, start).land)!.houses);
    const chunk = course.chunk(index);
    for (const house of chunk.houses) expect(Object.keys(houses), `${house.s}`).toContain(house.kind);
    for (const hazard of chunk.hazards) expect(Object.keys(hazards), `${hazard.s}`).toContain(hazard.kind);
  }
});

it('Endless Night begins in every one of its lands and visits all of them', () => {
  const starts = new Set<string>();
  for (let seed = 0; seed < 7; seed++) {
    const night = endlessNight(seed);
    starts.add(landAt(night, 100).land);
    expect(new Set(night.lands)).toEqual(new Set(ENDLESS.lands));
    // Something to do from the beginning, and nothing dangerous in the first moments.
    const chunks = chunksOf(new Course(night, seed + 20), 800);
    const hazards = chunks.flatMap((chunk) => chunk.hazards);
    expect(hazards.length).toBeGreaterThan(5);
    expect(Math.min(...hazards.map(({ s }) => s))).toBeGreaterThan(75);
  }
  expect(starts.size).toBe(7);
});

it('leaves room between two ice arches, however the parts are made', () => {
  for (const night of [...NIGHTS, ENDLESS]) {
    const length = Number.isFinite(night.length) ? night.length : 12_000;
    for (const seed of [night.seed, ...seeds]) {
      const arches = chunksOf(new Course(night, seed), length).flatMap(({ hazards }) => hazards).filter(({ kind }) => kind === 'arch').map(({ s }) => s).sort((a, b) => a - b);
      arches.slice(1).forEach((s, i) => expect(s - arches[i]!, `${night.id} ${seed} at ${s}`).toBeGreaterThanOrEqual(48));
    }
  }
  const peaks = NIGHTS.find(({ id }) => id === 'peaks')!;
  // Still the land of arches.
  expect(chunksOf(new Course(peaks, peaks.seed)).flatMap(({ hazards }) => hazards).filter(({ kind }) => kind === 'arch').length).toBeGreaterThan(6);
});

it('hangs a cup of cocoa before the giant', () => {
  const night = NIGHTS.find(({ giantAt }) => giantAt)!;
  const cocoaOf = (course: Course) => chunksOf(course).flatMap(({ pickups }) => pickups).filter(({ kind, s }) => kind === 'cocoa' && s > night.giantAt! - 60 && s < night.giantAt!);
  const course = new Course(night, night.seed);
  const [cup, ...more] = cocoaOf(course);
  expect(more).toEqual([]);
  expect(cup!.x).toBeCloseTo(course.guide(cup!.s).x);
  // Who dares gets no comfort.
  expect(cocoaOf(new Course(daringNight(night), daringNight(night).seed))).toEqual([]);
});
