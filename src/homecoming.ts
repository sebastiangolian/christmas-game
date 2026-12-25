import { isFull, monthName, monthOf, openCount, opened, starsOn } from './game/calendar';
import { dailyFlight, dayAfter, longestOf, recordDaily, streakOn } from './game/daily';
import type { Flight } from './game/flight';
import type { Level } from './game/rules';
import { keepsakeName, newKeepsakes } from './game/keepsakes';
import { courseId, daringCourse, ENDLESS, NIGHTS, type Night } from './game/nights';
import { called, rankOf } from './game/ranks';
import type { Result } from './game/rating';
import { firstAbove, opponentsOver, type Opponent } from './game/rivals';
import { Trace } from './game/trace';
import { ENDLESS_STARS, grant, newSleighs, newTeams, record, totalCrowns, totalStars, type Progress } from './progress';
import type { Saved } from './store';

/** A flight that is over. */
export interface Landing {
  night: Night;
  /** The day on which it began. */
  day: string;
  /** The flight of a day that was over before it began. */
  late?: boolean;
  level: Level;
  flight: Pick<Flight, 's' | 'phase'>;
  trace: Trace;
  result: Result;
  /** Numbers of the wishes that came true. */
  wishes: readonly number[];
  /** What the player had when it began. */
  before: Progress;
  /** Metres of the longest endless flight before it. */
  record: number;
}

/** One course for good, one for every day, and one of its own for a daring flight. */
export const courseOf = (night: Night, day: string, level: Level): string =>
  night.id === 'daily' ? day : level === 'daring' ? daringCourse(night) : courseId(night);

const listOf = (items: readonly { name: string }[]): string => items.map(({ name }) => name).join(', ').replace(/, ([^,]*)$/, ' and $1');
const namesOf = (what: string, items: readonly { name: string }[]): string[] => (items.length ? [`${what}: ${listOf(items)}.`] : []);

/** Where the longest endless flight is kept: a race against the dawn has a record of its own. */
export const longestKey = (level: Level): 'distance' | 'dawn' => (level === 'daring' ? 'dawn' : 'distance');

/** Writes a flight of the journey down and tells what is new because of it. */
export const keep = (saved: Saved, landing: Landing): { newBest: boolean; news: string[]; behind: string | null } => {
  const { night, level, flight, result, before } = landing;
  const endless = night === ENDLESS;
  const windows = openCount(saved.windows);
  grant(saved.nights, night, landing.wishes);
  // Late flights are over: nobody of the story waits there any more.
  const opponents = level === 'classic' && !endless && !landing.late ? opponentsOver(night) : [];
  const classic = (night.id !== 'daily' ? before[night.id]?.classic : saved.daily?.day === landing.day ? saved.daily.classic : 0) ?? 0;
  // Nobody flies along before the first star of a night, and only a flight that reaches the tree counts for the day.
  const counts = night.id === 'daily' ? flight.phase === 'arrived' : result.rating || before[night.id]?.rating;
  const duel = counts ? raceOf(opponents, classic, result.score, night.id === 'daily' || Boolean(before[night.id]?.rating)) : null;
  const daily = night.id === 'daily' ? keepDaily(saved, landing, opponents.filter(({ points }) => points < result.score).length) : null;
  const best = daily ? { newBest: daily.newBest, opened: null } : record(saved.nights, night, result, level);
  const distance = endless ? Math.floor(flight.s) : 0;
  const race = endless && level === 'daring';
  const longest = longestKey(level);
  saved[longest] = Math.max(saved[longest], distance);
  keepTrace(saved, landing);
  const now = saved.nights;
  const rank = endless ? rankOf(distance, race) : null;
  const newBest = endless ? landing.record > 0 && distance > landing.record : best.newBest;
  const news = [
    ...(rank && rank.metres > landing.record ? [`From now on you are ${called(rank)}!`] : []),
    ...(endless && level === 'classic' && !landing.record && !saved.dawn ? ['On Daring, Endless Night is a race against the dawn.'] : []),
    ...(daily && daily.streak > 1 ? [`${daily.streak} days in a row!`] : []),
    ...(daily?.broken ? [`A new row of days begins. Your longest one: ${daily.broken}.`] : []),
    ...(daily && flight.phase === 'lost' ? [`Only a flight that reaches the tree ${landing.late ? 'opens its window' : 'counts for the day'}.`] : []),
    ...(daily?.month ? [`Every window of ${daily.month} is open!`] : daily?.opened && landing.late ? ['Another window of your calendar is open.'] : []),
    ...(daily?.newBest ? ['Your best flight today!'] : []),
    ...(best.opened ? [`${best.opened.name} is open now.`] : []),
    ...(duel?.won ? [duel.text] : []),
    ...(level === 'daring' && totalStars(now) > totalStars(before) ? [totalStars(now) - totalStars(before) === 1 ? 'Your journey has another star.' : `Your journey has ${totalStars(now) - totalStars(before)} more stars.`] : []),
    ...(now[night.id]?.crown && !before[night.id]?.crown ? [`Crown ${totalCrowns(now)} of ${NIGHTS.length}! It adds a golden ring to your tree.`] : []),
    ...namesOf('New on your tree', newKeepsakes(before, now).filter(({ id }) => !before[id]?.rating).map(({ id }) => ({ name: keepsakeName(id) }))),
    ...(result.allWreaths && !endless && !daily && !before[night.id]?.wreaths ? ['Every wreath of this night is yours!'] : []),
    ...(totalStars(before) < ENDLESS_STARS && totalStars(now) >= ENDLESS_STARS ? ['Endless Night is open now.'] : []),
    ...namesOf('New in the stable', newTeams(before, now)),
    ...namesOf('New in the workshop', newSleighs(before, now, windows, openCount(saved.windows))),
    ...(daily && !landing.late && flight.phase === 'arrived' ? [`Tomorrow: ${dailyFlight(dayAfter(landing.day)).twist.name}.`] : []),
  ];
  // After the first star of a night, unless there is a lot to read already.
  if (level === 'classic' && !duel && now[night.id]?.rating && !before[night.id]?.rating && news.length < 3) news.push(...[invitation(opponents, now[night.id]!.classic)].filter(Boolean));
  // Larger news say it well enough.
  return { newBest, news: news.length || !newBest ? news : [endless ? 'Your longest flight so far!' : 'A new best score!'], behind: duel && !duel.won ? duel.text : null };
};

const points = new Intl.NumberFormat('en-US');

/** Whom the flight has beaten and who comes next, or how much was missing. */
const raceOf = (opponents: readonly Opponent[], best: number, score: number, together: boolean): { won: boolean; text: string } | null => {
  const rival = firstAbove(opponents, best);
  if (!rival) return null;
  const beaten = opponents.filter(({ points }) => points >= rival.points && points < score);
  if (beaten.length) return { won: true, text: `You have beaten ${listOf(beaten)}! ${invitation(opponents, score) || 'Nobody is better than you here.'}` };
  if (together && score === rival.points) return { won: false, text: `${points.format(score)} points: exactly as many as ${rival.name}!` };
  return together ? { won: false, text: `${sentence(rival.name)}: ${points.format(rival.points)}. You were ${points.format(rival.points - score)} behind.` } : null;
};

/** Who flies along on the next flight. */
const invitation = (opponents: readonly Opponent[], best?: number): string => {
  const next = firstAbove(opponents, best);
  return next ? `${sentence(next.name)} flies beside you next time: ${points.format(next.points)} points.` : '';
};

const sentence = (text: string): string => `${text[0]!.toUpperCase()}${text.slice(1)}`;

/** What a flight has done to the calendar and the days in a row. */
interface DayNews {
  newBest: boolean;
  streak: number;
  /** Days of the longest row when a day was missed since the last flight, otherwise 0. */
  broken: number;
  /** Its window was closed before. */
  opened: boolean;
  /** Name of the month when this was its last closed window. */
  month: string;
}

/** Only flights that reach the tree count for the day. One that comes late opens the window, but no row grows in the past. */
const keepDaily = (saved: Saved, { day, late, level, flight, result: { score, rating } }: Landing, beaten: number): DayNews => {
  const before = saved.daily;
  if (flight.phase !== 'arrived') return { newBest: false, streak: 0, broken: 0, opened: false, month: '' };
  const isNew = starsOn(saved.windows, day) === null;
  saved.windows = opened(saved.windows, day, rating);
  const news = { newBest: false, streak: 0, broken: 0, opened: isNew, month: isNew && isFull(saved.windows, monthOf(day)) ? monthName(monthOf(day)) : '' };
  if (late) return news;
  saved.daily = recordDaily(before, day, { score, rating, ...(level === 'classic' ? { classic: score, beaten } : {}) });
  // Only the first flight of a day makes the row longer, and none does after a journey back to yesterday.
  const counted = before?.day !== day && saved.daily.day === day;
  const longest = longestOf(before);
  return { ...news, broken: counted && longest > 1 && !streakOn(before, day) ? longest : 0, newBest: before?.day === day && score > before.score, streak: counted ? saved.daily.streak : 0 };
};

/** Keeps the best flight on a course, to fly against it. */
const keepTrace = ({ traces }: Saved, { night, day, late, level, trace }: Landing): void => {
  // Only today's flight is kept.
  if (late) return;
  const course = courseOf(night, day, level);
  if (night === ENDLESS || trace.total <= (Trace.read(traces[course])?.total ?? -1)) return;
  traces[course] = trace.toString();
  // Yesterday's best one is of no use any more.
  for (const id of Object.keys(traces)) if (/^\d/.test(id) && id !== day) delete traces[id];
};
