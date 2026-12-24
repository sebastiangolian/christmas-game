import { describe, expect, it } from 'vitest';
import { Course } from '../src/game/course';
import { Flight } from '../src/game/flight';
import { ENDLESS, NIGHTS } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { hasTrack } from '../src/game/track';
import { TEAMS } from '../src/game/teams';
import { granted, isSure, progressOf, WISH_COUNT, WISHES, wishesOf } from '../src/game/wishes';
import { currentTeam, newTeams, record, totalWishes, type Progress } from '../src/progress';
import { rate, type Result } from '../src/game/rating';
import { fly } from './helpers';

describe('letters with wishes', () => {
  it('come from every night of the journey, and only from there', () => {
    expect(Object.keys(WISHES).sort()).toEqual(NIGHTS.map(({ id }) => id).sort());
    expect(wishesOf(ENDLESS.id)).toEqual([]);
  });

  it.each(NIGHTS)('ask for things that exist in $name', (night) => {
    const targets = new Course(night, night.seed).targetsUpTo(1e9);
    for (const { measure, goal, text } of wishesOf(night.id)) {
      if (measure === 'golds') expect(goal, text).toBe(targets.filter(({ target }) => target!.gold).length);
      if (measure === 'trains') expect(hasTrack(night, 1), text).toBe(true);
      if (measure === 'row' || measure === 'perfects') expect(goal, text).toBeLessThan(targets.length);
      if (measure !== 'unhurt') expect(text === text.trim() && (goal < 4 || text.includes(String(goal))), text).toBe(true);
    }
  });

  it('a careful pilot grants most of them without looking for them', () => {
    const count = NIGHTS.map((night) => {
      const flight = new Flight(night, night.seed);
      fly(flight, autopilot);
      return granted(night.id, flight).length;
    });
    expect(count.reduce((sum, n) => sum + n)).toBeGreaterThanOrEqual(16);
  });

  it('are not granted by a flight that did not arrive', () => {
    const flight = new Flight(NIGHTS[0]!, NIGHTS[0]!.seed);
    fly(flight, autopilot, 60);
    const [row] = wishesOf('hollow');
    expect(isSure(row!, flight)).toBe(true);
    expect(progressOf(row!, flight)).toBe(row!.goal);
    expect(granted('hollow', flight)).toEqual([]);
  });

  it('a flight without a hit is only sure at the end', () => {
    const wish = wishesOf('pines').find(({ measure }) => measure === 'unhurt')!;
    expect(isSure(wish, new Flight(NIGHTS[1]!, 1))).toBe(false);
  });
});

describe('the stable', () => {
  const result: Result = rate(new Flight(NIGHTS[0]!, 1));

  it('adds up wishes from different flights and opens teams', () => {
    const progress: Progress = {};
    record(progress, NIGHTS[0]!, result, [2]);
    record(progress, NIGHTS[0]!, result, [0, 2]);
    expect(progress.hollow!.wishes).toEqual([0, 2]);
    const before = structuredClone(progress);
    record(progress, NIGHTS[1]!, result, [0, 1, 2]);
    expect(totalWishes(progress)).toBe(5);
    expect(newTeams(before, progress).map(({ id }) => id)).toEqual(['huskies']);
    expect(currentTeam(progress, 'huskies').id).toBe('huskies');
    expect(currentTeam(progress, 'bears').id).toBe('reindeer');
  });

  it('has no team that asks for more wishes than there are', () => {
    for (const { wishes } of TEAMS) expect(wishes).toBeLessThanOrEqual(WISH_COUNT);
  });
});
