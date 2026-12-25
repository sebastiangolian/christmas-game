import { expect, it } from 'vitest';
import { endlessCourse, isDamaged, metresOf, nightOf, readChallenge, sealed, verdict, writeChallenge, type Challenge } from '../src/game/challenge';
import { Course } from '../src/game/course';
import { LEVELS } from '../src/game/rules';
import { courseId, daringNight, EARLIER, endlessNight, isSameDaring, NIGHTS } from '../src/game/nights';
import { TEAMS } from '../src/game/teams';
import { Trace } from '../src/game/trace';

const trace = new Trace([{ x: 0, y: 16, score: 0 }, { x: 3, y: 12, score: 150 }, { x: 0, y: 16, score: 900 }]);
const challenge = (more: Partial<Challenge> = {}): Challenge => ({ course: 'hollow', level: 'classic', team: TEAMS[0], name: 'Maja', trace, ...more });

it.each([...NIGHTS.map(({ id }) => id), '2026-12-25', endlessCourse({ seed: 123456, changing: true }, 5320)])('sends a flight over %s in a link', (course) => {
  expect(nightOf(course)).toBeTruthy();
  for (const level of LEVELS) {
    const again = readChallenge(`#${writeChallenge(challenge({ course, level, team: TEAMS[2] }))}`)!;
    expect(again).toMatchObject({ course, level, name: 'Maja', team: TEAMS[2] });
    expect(again.trace.total).toBe(900);
  }
});

it.each(['Żółć i Łoś', 'A. B. C.', '100% & <b>"\'', '🎅🏽🦌', ''])('keeps the name %j', (name) => {
  const link = writeChallenge(challenge({ name }));
  expect(link).toMatch(/^[\x21-\x7e]+\.[a-z0-9]+$/);
  expect(readChallenge(link)!.name).toBe(name);
});

it('cuts names that are too long or try to hide something', () => {
  expect(readChallenge(writeChallenge(challenge({ name: `${'x'.repeat(90)}` })))!.name).toHaveLength(28);
  expect(readChallenge(writeChallenge(challenge({ name: '  Ma\n\u202e\u200bja  K ' })))!.name).toBe('Maja K');
});

it.each(['2.hollow.0.reindeer.AAAA.x', '2.moon.0.reindeer.AAAABBBB.x', '2.1950-01-01.0.reindeer.AAAABBBB.x', '2.0000-01-01.0.reindeer.AAAABBBB.x', '9.hollow.0.reindeer.AAAABBBB.x', '2.2026-02-31.0.reindeer.AAAABBBB.x', '2.hollow.0.reindeer.AAAABBBB.%E0%A4%A', '2.hollow.0.reindeer.AAAAAAAA.x', ''])('ignores a challenge that makes no sense: %j', (text) => {
  expect(readChallenge(`#${sealed(text)}`)).toBeNull();
});

it('notices a link that was cut off or changed', () => {
  const link = `#${writeChallenge(challenge())}`;
  expect(readChallenge(link)).not.toBeNull();
  for (let end = 0; end < link.length; end++) expect(readChallenge(link.slice(0, end))).toBeNull();
  expect(readChallenge(link.replace('Maja', 'Maya'))).toBeNull();
  expect(isDamaged(link.slice(0, 40))).toBe(true);
  expect(isDamaged(link)).toBe(false);
  expect(isDamaged('')).toBe(false);
});

it('sends the same endless course, and the metres', () => {
  const course = endlessCourse({ seed: 987654, changing: true }, 12_345);
  // Whoever answers an old link sends the same old course back.
  for (const link of ['endless-5-900', 'endless2-5-900']) expect(endlessCourse(nightOf(link)!, 900)).toBe(link);
  expect(metresOf(course)).toBe(12_345);
  expect(nightOf(course)).toEqual(endlessNight(987654));
  // Links from before the lands had a rhythm lead to an even course.
  const before = nightOf('endless-987654-12345')!;
  expect(before.changing).toBe(false);
  expect(new Course(before, 987654).targetsUpTo(3000)).not.toEqual(new Course(endlessNight(987654), 987654).targetsUpTo(3000));
  for (const id of ['hollow', '2026-12-25']) expect(metresOf(id)).toBeNull();
  for (const odd of ['endless', 'endless-1', 'endless3-1-5', 'endless2-1-0', 'endless-1-0', 'endless-1-1e9', 'endless-x-5', 'endless-1234567-5', 'endless-1-1234567', 'endless--1-5']) expect(nightOf(odd), odd).toBeNull();
  expect(verdict(5000, 'Maja', 4000, 'metres')).toMatchObject({ message: '5,000 metres against 4,000.', won: true });
});

it('still leads to the houses of the day when a link was sent', () => {
  for (const night of NIGHTS.filter(({ edition }) => edition)) {
    const [before, now] = [nightOf(night.id)!, nightOf(courseId(night))!];
    // Every edition in between is still there.
    for (let edition = 2; edition < night.edition!; edition++) expect(nightOf(`${night.id}-${edition}`), `${night.id}-${edition}`).toMatchObject({ edition, id: night.id, seed: night.seed });
    expect(now).toBe(night);
    expect(before.rhythm).toBeUndefined();
    expect(before.seed).toBe(night.seed);
    // Daring flights have courses of their own, and those have not moved. Some of their islands drift now.
    const places = (course: Course) => course.targetsUpTo(2000).filter(({ s }) => s < 2000).map(({ kind, x, s }) => ({ kind, x, s }));
    expect(places(new Course(daringNight(before), 7))).toEqual(places(new Course(daringNight(now), 7)));
    const what = (course: Course) => ({ houses: course.targetsUpTo(2000), curtains: course.curtains, blockers: course.blockers });
    expect(what(new Course(before, night.seed))).not.toEqual(what(new Course(now, night.seed)));
  }
  // The first three chimneys of Candy Canyon on Christmas Day.
  expect(new Course(nightOf('candy')!, 5).targetsUpTo(300).slice(0, 3).map(({ s }) => s)).toEqual([136, 184, 232]);
});

it('a link from before the jellies and the buoys leads to the same houses, dangers and stars as then', () => {
  for (const id of ['harbour-2', 'candy-4']) {
    const [before, now] = [nightOf(id)!, NIGHTS.find((night) => id.startsWith(night.id))!];
    const [old, course] = [before, now].map((night) => new Course(night, night.seed)) as [Course, Course];
    expect(old.targetsUpTo(3000)).toEqual(course.targetsUpTo(3000));
    expect(old.blockers).toEqual(course.blockers);
    expect(old.spots).toEqual([]);
    expect(course.spots.length).toBeGreaterThan(2);
    expect(old.content.hazards).toEqual(course.content.hazards);
    expect(old.content.stars.length, id).toBe(id === 'harbour-2' ? 308 : 355);
  }
});

it('names the winner', () => {
  expect(verdict(1200, 'Maja', 900)).toEqual({ headline: 'You beat Maja!', message: '1,200 points against 900.', won: true });
  expect(verdict(500, 'Maja', 900).headline).toBe('Maja stays ahead');
  expect(verdict(900, 'Maja', 900)).toMatchObject({ headline: 'A draw!', won: false });
});

it('still reads the first links, which had no checksum', () => {
  expect(readChallenge('#race=1.pines.1.bears.AAAABBBB.Ola.go')).toMatchObject({ course: 'pines', level: 'gentle', name: 'Ola' });
  expect(readChallenge('#race=1.pines.1.bears.AAAABB')).toBeNull();
});

it('a daring flight from an old link counts only where it asks for the same as today', () => {
  const same = (id: string) => isSameDaring(daringNight(nightOf(id)!), daringNight(NIGHTS.find((night) => id.startsWith(night.id))!));
  // Without the curtains, the countdown, the drifting islands, the elves who want three, the jellies or the buoys.
  for (const id of ['city', 'clouds', 'clouds-2', 'newyear', 'newyear-2', 'pole-3', 'candy', 'candy-3', 'candy-4', 'harbour', 'harbour-2']) expect(same(id), id).toBe(false);
  for (const id of ['newyear-3', ...NIGHTS.map(courseId)]) expect(same(id), id).toBe(true);
  expect(EARLIER.length).toBeGreaterThan(5);
});
