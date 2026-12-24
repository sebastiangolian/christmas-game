import { describe, expect, it } from 'vitest';
import { CHUNK, Course } from '../src/game/course';
import { distanceTo, hazardShapes } from '../src/game/hazards';
import { Flight } from '../src/game/flight';
import { ENDLESS, NIGHTS } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { hasTrack } from '../src/game/track';
import { TEAMS } from '../src/game/teams';
import { granted, isSure, progressOf, WISH_COUNT, WISHES, wishesOf } from '../src/game/wishes';
import { currentTeam, grant, newTeams, record, totalWishes, type Progress } from '../src/progress';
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

  it.each(NIGHTS.filter(({ id }) => wishesOf(id).some(({ measure }) => measure === 'trains')))('the express of $name can be filled as often as the letter asks', (night) => {
    const flight = new Flight(night, night.seed);
    const wish = wishesOf(night.id).find(({ measure }) => measure === 'trains')!;
    fly(flight, (now) => {
      const { express } = now;
      const pilot = autopilot(now);
      // Leaves the good line while open cars are close in front.
      const waiting = express!.loaded.size < 3 && express!.s - now.s < 85 && express!.s - now.s > 0;
      if (!waiting) return pilot;
      // The place at the edge with the most room; back to the line when there is none.
      const near = [0, 1].flatMap((i) => now.course.chunk(Math.floor(now.s / CHUNK) + i).hazards).filter(({ s }) => s > now.s - 3 && s < now.s + now.speed * 1.2);
      const room = (x: number) => Math.min(9, ...near.flatMap((hazard) => hazardShapes(hazard, now.time + 0.4).map((shape) => distanceTo(shape, x, now.y, hazard.s))));
      const x = [12, 13, 14, 15, 16].reduce((best, next) => (room(next) > room(best) ? next : best));
      return room(x) < 2 ? pilot : { ...pilot, goal: { x, y: pilot.goal!.y }, throwing: pilot.throwing || now.aim.wagon !== null };
    });
    expect(flight.phase).toBe('arrived');
    expect(progressOf(wish, flight)).toBe(wish.goal);
  });

  it('that came true on the way stay true, whatever happens then', () => {
    const night = NIGHTS[1]!;
    const flight = new Flight(night, night.seed);
    fly(flight, autopilot, 60);
    const row = wishesOf(night.id).findIndex(({ measure }) => measure === 'row');
    const unhurt = wishesOf(night.id).findIndex(({ measure }) => measure === 'unhurt');
    expect(flight.phase).toBe('flying');
    expect(granted(night.id, flight)).toContain(row);
    expect(progressOf(wishesOf(night.id)[row]!, flight)).toBe(wishesOf(night.id)[row]!.goal);
    // Without a hit so far is not home without a hit.
    expect(flight.hits).toBe(0);
    expect(granted(night.id, flight)).not.toContain(unhurt);
    flight.phase = 'lost';
    expect(granted(night.id, flight)).toContain(row);
    expect(granted(night.id, flight)).not.toContain(unhurt);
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
    grant(progress, NIGHTS[0]!, [2]);
    record(progress, NIGHTS[0]!, result);
    grant(progress, NIGHTS[0]!, [0, 2]);
    expect(progress.hollow!.wishes).toEqual([0, 2]);
    const before = structuredClone(progress);
    grant(progress, NIGHTS[1]!, [0, 1, 2]);
    expect(totalWishes(progress)).toBe(5);
    expect(newTeams(before, progress).map(({ id }) => id)).toEqual(['huskies']);
    expect(currentTeam(progress, 'huskies').id).toBe('huskies');
    expect(currentTeam(progress, 'bears').id).toBe('reindeer');
  });

  it('has no team that asks for more wishes than there are', () => {
    for (const { wishes } of TEAMS) expect(wishes).toBeLessThanOrEqual(WISH_COUNT);
  });
});
