import { dailyFlight } from './daily';
import type { Level } from './flight';
import { NIGHTS, type Night } from './nights';
import { teamById, type Team } from './teams';
import { Trace } from './trace';

/** Longest name on a postcard or in a challenge. */
export const NAME_LENGTH = 28;

/** A flight that somebody has sent to a friend. The link holds all of it, so no server has to know about it. */
export interface Challenge {
  /** Id of the night, or the day of a daily flight. */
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
const FIRST_DAY = '2026-12-01';

const isDay = (text: string): boolean => {
  const time = /^\d{4}-\d\d-\d\d$/.test(text) ? Date.parse(`${text}T00:00:00Z`) : NaN;
  // Some browsers read the 31st of February as a day in March.
  return Number.isFinite(time) && text >= FIRST_DAY && new Date(time).toISOString().startsWith(text);
};

/** The night of a course, or nothing when there is no such course. */
export const nightOf = (course: string): Night | null => (isDay(course) ? dailyFlight(course).night : (NIGHTS.find(({ id }) => id === course) ?? null));

/** Messengers cut long links and people edit them. This tells a whole one from a damaged one; it is no secret. */
const checksum = (text: string): string => {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(36);
};

/** The part of the address behind the `#`. Browsers do not send it to the server. */
export const writeChallenge = ({ course, level, team, name, trace }: Challenge): string =>
  sealed([VERSION, course, LEVEL_SIGNS.indexOf(level), team.id, trace.toString(), encodeURIComponent(tidy(name)).replace(/\./g, '%2E')].join('.'));

export const sealed = (text: string): string => `${KEY}${text}.${checksum(text)}`;

/** Names come from strangers: one line, without invisible signs, and short. */
const tidy = (name: string): string => [...name.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_LENGTH).join('');

export const readChallenge = (hash: string): Challenge | null => {
  const text = hash.replace(/^#/, '');
  if (!text.startsWith(KEY)) return null;
  const [whole = '', given] = text.slice(KEY.length).split(/\.(?=[^.]*$)/);
  // The first links, sent on Christmas morning, had no checksum.
  const first = whole.startsWith('1.') && given === 'go';
  if (!first && checksum(whole) !== given) return null;
  const [version, course = '', sign, team = '', marks, name = ''] = whole.split('.');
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
export const verdict = (score: number, name: string, theirs: number): { headline: string; message: string; won: boolean } => ({
  headline: score > theirs ? `You beat ${name}!` : score === theirs ? 'A draw!' : `${name[0]!.toUpperCase()}${name.slice(1)} stays ahead`,
  message: score === theirs ? `Both of you have ${number.format(score)} points.` : `${number.format(score)} points against ${number.format(theirs)}.`,
  won: score > theirs,
});

/** The address was meant to be a challenge, but nobody can read it. */
export const isDamaged = (hash: string): boolean => hash.startsWith(`#${KEY}`) && !readChallenge(hash);
