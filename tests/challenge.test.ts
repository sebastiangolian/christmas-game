import { expect, it } from 'vitest';
import { nightOf, readChallenge, verdict, writeChallenge, type Challenge } from '../src/game/challenge';
import { NIGHTS } from '../src/game/nights';
import { TEAMS } from '../src/game/teams';
import { Trace } from '../src/game/trace';

const trace = new Trace([{ x: 0, y: 16, score: 0 }, { x: 3, y: 12, score: 150 }, { x: 0, y: 16, score: 900 }]);
const challenge = (more: Partial<Challenge> = {}): Challenge => ({ course: 'hollow', gentle: false, team: TEAMS[0], name: 'Maja', trace, ...more });

it.each([...NIGHTS.map(({ id }) => id), '2026-12-25'])('sends a flight over %s in a link', (course) => {
  const again = readChallenge(`#${writeChallenge(challenge({ course, gentle: true, team: TEAMS[2] }))}`)!;
  expect(again).toMatchObject({ course, gentle: true, name: 'Maja', team: TEAMS[2] });
  expect(again.trace.total).toBe(900);
  expect(nightOf(course)).toBeTruthy();
});

it.each(['Żółć i Łoś', 'A. B. C.', '100% & <b>"\'', '🎅🏽🦌', ''])('keeps the name %j', (name) => {
  const link = writeChallenge(challenge({ name }));
  expect(link).toMatch(/^[\x21-\x7e]+go$/);
  expect(readChallenge(link)!.name).toBe(name);
});

it('cuts names that are too long or try to hide something', () => {
  expect(readChallenge(writeChallenge(challenge({ name: `${'x'.repeat(90)}` })))!.name).toHaveLength(28);
  expect(readChallenge(writeChallenge(challenge({ name: '  Ma\n\u202e\u200bja  K ' })))!.name).toBe('Maja K');
});

it.each(['', '#', '#race=', '#race=1.hollow.0.reindeer.AAAA', '#race=1.moon.0.reindeer.AAAABBBB.x.go', '#race=1.1950-01-01.0.reindeer.AAAABBBB.x.go', '#race=1.0000-01-01.0.reindeer.AAAABBBB.x.go', '#race=2.hollow.0.reindeer.AAAABBBB.x.go', '#race=1.2026-02-31.0.reindeer.AAAABBBB.x.go', '#race=1.hollow.0.reindeer.AAAABBBB.%E0%A4%A.go', '#race=1.hollow.0.reindeer.AAAAAAAA.x.go'])('ignores the damaged link %j', (hash) => {
  expect(readChallenge(hash)).toBeNull();
});

it('names the winner', () => {
  expect(verdict(1200, 'Maja', 900)).toEqual({ headline: 'You beat Maja!', message: '1,200 points against 900.', won: true });
  expect(verdict(500, 'Maja', 900).headline).toBe('Maja stays ahead');
  expect(verdict(900, 'Maja', 900)).toMatchObject({ headline: 'A draw!', won: false });
});
