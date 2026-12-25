import { describe, expect, it } from 'vitest';
import { CHUNK, Course } from '../src/game/course';
import { distanceTo, hazardShapes } from '../src/game/hazards';
import { Flight } from '../src/game/flight';
import { ENDLESS, NIGHTS } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { hasTrack } from '../src/game/track';
import { TEAMS } from '../src/game/teams';
import { granted, isLost, isSure, progressOf, WISH_COUNT, WISHES, wishesOf } from '../src/game/wishes';
import { currentTeam, grant, newTeams, record, totalWishes, type Progress } from '../src/progress';
import { rate, type Result } from '../src/game/rating';
import { fly } from './helpers';
import { human, SKILLS } from './human';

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

  it.each(['city', 'clouds', 'newyear'])('that ask for a brush with danger can come true in %s', (id) => {
    const night = NIGHTS.find((item) => item.id === id)!;
    const wish = wishesOf(id).find(({ measure }) => measure === 'close' || measure === 'thunder' || measure === 'rockets')!;
    const kinds = wish.measure === 'thunder' ? ['thunder'] : wish.measure === 'rockets' ? ['rocket'] : ['tower', 'balloon', 'cloud'];
    const flight = new Flight(night, night.seed);
    // Flies past as closely as it can without a hit.
    fly(flight, (now) => {
      const pilot = autopilot(now);
      const next = [0, 1].flatMap((i) => now.course.chunk(Math.floor(now.s / CHUNK) + i).hazards).find(({ s, kind }) => kinds.includes(kind) && s > now.s - 3 && s < now.s + now.speed * 1.4);
      if (!next) return pilot;
      const away = (x: number) => Math.min(...hazardShapes(next, now.time + (next.s - now.s) / now.speed).map((shape) => distanceTo(shape, x, now.y, next.s)));
      const x = Array.from({ length: 61 }, (_, i) => i / 2 - 15).reduce((best, at) => (Math.abs(away(at) - 1.9) < Math.abs(away(best) - 1.9) ? at : best));
      return { ...pilot, goal: { x, y: pilot.goal!.y } };
    });
    expect(progressOf(wish, flight), JSON.stringify(flight.closeTo)).toBe(wish.goal);
  });

  it('the presents of the magpie can be caught as often as a letter asks', () => {
    for (const night of NIGHTS) for (const wish of wishesOf(night.id).filter(({ measure }) => measure === 'saved')) {
      const flight = new Flight(night, night.seed);
      fly(flight, (now) => {
        const pilot = autopilot(now);
        const next = now.theft?.loot.find(({ id, s }) => s > now.s && !now.caughtLoot.has(id));
        return next && next.s < now.s + 40 ? { ...pilot, goal: next } : pilot;
      });
      expect(progressOf(wish, flight)).toBe(wish.goal);
    }
  });

  it.each([['harbour', 'buoys'], ['candy', 'jellies']])('what stands low on the way in %s can be reached as often as a letter asks', (id, measure) => {
    const night = NIGHTS.find((item) => item.id === id)!;
    const wish = wishesOf(id).find((item) => item.measure === measure)!;
    const flight = new Flight(night, night.seed);
    fly(flight, (now) => {
      const next = now.course.spots.find((spot) => !now.lit.has(spot.id) && !now.bounced.has(spot.id) && spot.s > now.s - 2 && spot.s < now.s + 18);
      return next ? { ...autopilot(now), goal: { x: next.x, y: 10.5 } } : autopilot(now);
    });
    expect(isSure(wish, flight)).toBe(true);
    // Whoever has let too many pass is told at once.
    const high = new Flight(night, night.seed);
    const passed = high.course.spots[high.course.spots.length - wish.goal]!;
    const idle = (now: Flight) => ((now.safe = 1), { ...autopilot(now), goal: { x: autopilot(now).goal!.x, y: 17 } });
    while (high.s < passed.s) fly(high, idle, 0.2);
    expect(isLost(wish, high)).toBe(false);
    while (high.s < passed.s + 12) fly(high, idle, 0.2);
    expect(isLost(wish, high)).toBe(true);
  });

  it('for the elves can come true, and beginners reach the islands that drift', () => {
    const [pole, clouds] = ['pole', 'clouds'].map((id) => NIGHTS.find((item) => item.id === id)!);
    const generous = new Flight(pole!, pole!.seed);
    fly(generous, (now) => ({ ...autopilot(now), throwing: autopilot(now).throwing || (now.aim.target !== null && now.isFeasting(now.aim.target)) }));
    expect(granted('pole', generous)).toContain(wishesOf('pole').findIndex(({ measure }) => measure === 'feasts'));
    const beginner = new Flight(clouds!, clouds!.seed);
    fly(beginner, human(SKILLS.beginner, 1));
    expect(granted('clouds', beginner)).toContain(wishesOf('clouds').findIndex(({ measure }) => measure === 'drifts'));
  });

  it('are given up only when nothing ahead can change it', () => {
    for (const night of NIGHTS) for (const [skill, seed] of [[SKILLS.child, 1], [SKILLS.beginner, 2], [SKILLS.regular, 3], [SKILLS.regular, 4]] as const) {
      const flight = new Flight(night, night.seed);
      const pilot = human(skill, seed);
      const lost = new Set<number>();
      fly(flight, (now) => {
        wishesOf(night.id).forEach((wish, i) => isLost(wish, now) && lost.add(i));
        return pilot(now);
      });
      const all = granted(night.id, flight);
      for (const i of all) expect(lost.has(i), `${night.id} ${i}`).toBe(false);
      // At the latest at the end everybody knows.
      if (flight.phase === 'arrived') wishesOf(night.id).forEach((wish, i) => expect(isLost(wish, flight), `${night.id} ${i} at home`).toBe(!all.includes(i)));
    }
    // A chimney that is behind makes "all golden ones" impossible at once.
    const night = NIGHTS.find(({ id }) => id === 'candy')!;
    const wish = wishesOf('candy').find(({ measure }) => measure === 'golds')!;
    const flight = new Flight(night, night.seed);
    const first = flight.course.targetsUpTo(Infinity).find(({ target }) => target!.gold)!.target!;
    fly(flight, (now) => ((now.safe = 1), { ...autopilot(now), throwing: false }), 5);
    expect(isLost(wish, flight)).toBe(false);
    while (flight.s < first.s + 1) fly(flight, (now) => ((now.safe = 1), { ...autopilot(now), throwing: false }), 0.5);
    expect(isLost(wish, flight)).toBe(true);
  });

  it('for the train are given up when it does not come again', () => {
    for (const night of NIGHTS) for (const wish of wishesOf(night.id).filter(({ measure }) => measure === 'trains')) {
      // Passes the time until late in the night, then fills as many trains as there are.
      for (const from of [0, 0.3, 0.5, 0.6, 0.7, 0.8, 0.9]) {
        const flight = new Flight(night, night.seed);
        let lost = false;
        fly(flight, (now) => {
          now.safe = 1;
          lost ||= isLost(wish, now);
          return now.progress < from ? { ...autopilot(now), throwing: false } : { x: 0, y: 0, goal: { x: 15, y: 15 }, throwing: now.aim.wagon !== null };
        });
        const done = progressOf(wish, flight) === wish.goal;
        expect(lost, `${night.id} from ${from}: ${flight.fullTrains}`).toBe(!done);
        if (!from) expect(done).toBe(true);
      }
    }
  });

  it('for the magpie are given up when she is gone', () => {
    const night = NIGHTS.find(({ id }) => id === 'city')!;
    const wish = wishesOf('city').find(({ measure }) => measure === 'saved')!;
    const flight = new Flight(night, night.seed);
    const { from, to } = flight.theft!;
    const idle = (now: Flight) => ((now.safe = 1), (now.x = now.x < 0 ? -15 : 15), { ...autopilot(now), throwing: false });
    while (flight.s < from + 5) fly(flight, idle, 0.5);
    expect(isLost(wish, flight)).toBe(false);
    while (flight.s < to + 1) fly(flight, idle, 0.5);
    expect(isLost(wish, flight)).toBe(progressOf(wish, flight) < wish.goal);
    expect(flight.caughtLoot.size).toBeLessThan(wish.goal);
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
