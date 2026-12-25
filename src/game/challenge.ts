import { dailyFlight } from './daily';
import type { Level } from './rules';
import { courseId, EARLIER, endlessNight, NIGHTS, type Night } from './nights';
import { seal, unseal } from './seal';
import { teamById, type Team } from './teams';
import { Trace } from './trace';

/** Longest name on a postcard or in a challenge. */
export const NAME_LENGTH = 28;

/** A flight that somebody has sent to a friend. The link holds all of it, so no server has to know about it. */
export interface Challenge {
  /** Id of the night, the day of a daily flight, or what `endlessCourse` writes. */
  course: string;
  /** Both fly by the same rules. */
  level: Level;
  team: Team;
  /** Empty when the friend has not signed. */
  name: string;
  trace: Trace;
}

const VERSION = '2';
const LEVEL_SIGNS: readonly Level[] = ['classic', 'gentle', 'daring'];
const KEY = 'race=';

/** No flight is older than the game. */
export const FIRST_DAY = '2026-12-01';

export const isDay = (text: string): boolean => {
  const time = /^\d{4}-\d\d-\d\d$/.test(text) ? Date.parse(`${text}T00:00:00Z`) : NaN;
  // Some browsers read the 31st of February as a day in March.
  return Number.isFinite(time) && text >= FIRST_DAY && new Date(time).toISOString().startsWith(text);
};

/** An endless flight: its seed, and the metres that somebody has flown. The first ones, without the 2, were even all the way. */
export const endlessCourse = ({ seed, changing }: Pick<Night, 'seed' | 'changing'>, metres: number): string => `endless${changing ? '2' : ''}-${seed}-${metres}`;

/** The metres to beat, or null on a night that ends. Nobody flies a thousand kilometres. */
export const metresOf = (course: string): number | null => {
  const [, metres] = /^endless2?-\d{1,6}-([1-9]\d{0,5})$/.exec(course) ?? [];
  return metres === undefined ? null : Number(metres);
};

/** The night of a course, or nothing when there is no such course. */
export const nightOf = (course: string): Night | null => {
  if (metresOf(course) !== null) return { ...endlessNight(Number(course.split('-')[1])), changing: course.startsWith('endless2') };
  return isDay(course) ? dailyFlight(course).night : ([...NIGHTS, ...EARLIER].find((night) => courseId(night) === course) ?? null);
};

/** The part of the address behind the `#`. Browsers do not send it to the server. */
export const writeChallenge = ({ course, level, team, name, trace }: Challenge): string =>
  sealed([VERSION, course, LEVEL_SIGNS.indexOf(level), team.id, trace.toString(), encodeURIComponent(tidy(name)).replace(/\./g, '%2E')].join('.'));

export const sealed = (text: string): string => seal(KEY, text);

/** Names come from strangers: one line, without invisible signs, and short. */
const tidy = (name: string): string => [...name.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_LENGTH).join('');

export const readChallenge = (hash: string): Challenge | null => {
  const link = unseal(KEY, hash);
  if (!link) return null;
  // The first links, sent on Christmas morning, had no checksum.
  const first = link.text.startsWith('1.') && link.given === 'go';
  if (!first && !link.whole) return null;
  const [version, course = '', sign, team = '', marks, name = ''] = link.text.split('.');
  const trace = Trace.read(marks);
  const level = LEVEL_SIGNS[Number(sign)];
  if ((version !== VERSION && !first) || !level || !trace || !trace.total || !nightOf(course)) return null;
  try {
    return { course, level, team: teamById(team), name: tidy(decodeURIComponent(name)), trace };
  } catch {
    return null; // Half of a letter at the end of a link that was cut off.
  }
};

const number = new Intl.NumberFormat('en-US');

/** Who won, in the words of the player who has just landed. */
export const verdict = (score: number, name: string, theirs: number, unit: 'points' | 'metres' = 'points'): { headline: string; message: string; won: boolean } => ({
  headline: score > theirs ? `You beat ${name}!` : score === theirs ? 'A draw!' : `${name[0]!.toUpperCase()}${name.slice(1)} stays ahead`,
  message: score === theirs ? `Both of you have ${number.format(score)} ${unit}.` : `${number.format(score)} ${unit} against ${number.format(theirs)}.`,
  won: score > theirs,
});

/** The address was meant to be a challenge, but nobody can read it. */
export const isDamaged = (hash: string): boolean => hash.startsWith(`#${KEY}`) && !readChallenge(hash);
