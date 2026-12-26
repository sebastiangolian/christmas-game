import { HASTIEST } from './game/duel';
import { LEVELS, type Level } from './game/rules';
import { opened, readWindows, type Windows } from './game/calendar';
import { isDay } from './game/challenge';
import { NAME_LENGTH } from './game/link';
import { dayBefore, type DailyRecord } from './game/daily';
import { FEWEST_PLAYERS, MOST_PLAYERS, Party, PLAYER_NAME, type Player, type SavedParty } from './game/party';
import { EMPTY, readLogbook, type Logbook } from './game/logbook';
import { Trace } from './game/trace';
import { TRIUMPHS, type NightRecord, type Progress, type Triumph } from './progress';

/** What the game remembers between visits. Works without storage too, for example in a private window. */
export const PICTURES = ['auto', 'low', 'medium', 'high'] as const;
export type Picture = (typeof PICTURES)[number];

/** 0 is silence, 3 is loud. */
export type Volume = 0 | 1 | 2 | 3;

export interface Settings {
  music: Volume;
  effects: Volume;
  /** `auto`: as much as the computer can draw smoothly. */
  picture: Picture;
  /** How hard the flights are. */
  level: Level;
  /** On gentle flights a second player throws, not Santa. */
  pair: boolean;
  /** On gentle flights Santa steers, and any key throws. */
  single: boolean;
}

const KEY = 'starlight-sleigh';

/** Things on the way that the player has understood. */
export interface Known {
  /** Has thrown a present into the train. */
  express: boolean;
  /** Has caught a stolen present. */
  magpie: boolean;
  /** Has caught a whole trail of blue stars. */
  dares: boolean;
  /** Has given the last present to the star of the tree. */
  crown: boolean;
  /** Has read who the pale sleigh is. */
  ghost: boolean;
  /** Flights on which the express was explained. */
  expressTold: number;
  /** Has flown over and under curtains of lanterns. */
  curtains: number;
  /** Islands that drift, and how often that was explained. */
  drifts: number;
  /** How often a house for three presents was explained. */
  feasts: number;
  /** How often somebody was told that snowmen like presents. */
  snowmen: number;
  /** How often a giant jelly was explained. */
  jellies: number;
  /** How often a dark buoy was explained. */
  buoys: number;
  /** Flights on which the blue stars have been explained. */
  daresTold: number;
  /** How often somebody who flies along was introduced. */
  opponents: number;
}

export interface Saved {
  known: Known;
  settings: Settings;
  nights: Progress;
  /** Id of the sleigh in use, and of the team that pulls it. */
  sleigh: string;
  team: string;
  /** Longest Endless Night, metres. */
  distance: number;
  /** The same for a race against the dawn. */
  dawn: number;
  /** The highest valley that two have lit up together. */
  valleys: number;
  daily: DailyRecord | null;
  /** The calendar with the flights of all days. */
  windows: Windows;
  logbook: Logbook;
  /** The best flights to fly against, by the id of the night; the daily flight by its day. */
  traces: Record<string, string>;
  /** Who played together last time. */
  players: Player[];
  /** Courses of an evening, as chosen last time. */
  courses: number;
  /** An evening together that is not over. */
  party: SavedParty | null;
  /** What the ending has told already. */
  told: Triumph[];
  /** Name on the postcards. It never leaves the browser by itself. */
  signature: string;
}

/** The record of the daily flight, or nothing when a part of it makes no sense. */
export const readDaily = (data: unknown): DailyRecord | null => {
  const { day, score, rating, streak, longest, classic, beaten } = (data ?? {}) as Record<string, unknown>;
  const stars = ([0, 1, 2, 3] as const).find((value) => value === rating);
  const count = (value: unknown): value is number => typeof value === 'number' && value >= 0 && Number.isFinite(value);
  if (typeof day !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(day) || !count(score) || !count(streak) || stars === undefined) return null;
  return { day, score, rating: stars, streak, ...(count(longest) ? { longest } : {}), ...(count(classic) && classic ? { classic, beaten: count(beaten) ? Math.min(3, beaten) : 0 } : {}) };
};

export const readAmount = (data: unknown): number => (typeof data === 'number' && data > 0 && Number.isFinite(data) ? Math.floor(data) : 0);

export const readNights = (data: unknown): Progress => {
  const nights: Progress = {};
  if (typeof data !== 'object' || Array.isArray(data)) return nights;
  for (const [id, night] of Object.entries((data ?? {}) as Record<string, Partial<Record<keyof NightRecord, unknown>> | null>)) {
    const rating = ([1, 2, 3] as const).find((value) => value === night?.rating) ?? 0;
    const wishes = Array.isArray(night?.wishes) ? [0, 1, 2].filter((n) => (night.wishes as unknown[]).includes(n)) : [];
    const [classic, daring] = [night?.classic, night?.daring].map(readAmount);
    // No night has more presents than this.
    const [missing, missingCrown] = [night?.missing, night?.missingCrown].map(readAmount).map((count) => (count < 200 ? count : 0));
    nights[id] = { rating, score: readAmount(night?.score), ...(night?.wreaths === true ? { wreaths: true } : {}), ...(night?.crown === true ? { crown: true } : {}), ...(classic ? { classic } : {}), ...(daring ? { daring } : {}), ...(missing ? { missing } : {}), ...(missingCrown ? { missingCrown } : {}), ...(wishes.length ? { wishes } : {}) };
  }
  return nights;
};

const fresh = (): Saved => ({ known: { express: false, magpie: false, dares: false, crown: false, ghost: false, curtains: 0, drifts: 0, feasts: 0, snowmen: 0, jellies: 0, buoys: 0, daresTold: 0, expressTold: 0, opponents: 0 }, settings: { music: 3, effects: 3, picture: 'auto', level: 'classic', pair: false, single: false }, nights: {}, sleigh: 'classic', team: 'reindeer', distance: 0, dawn: 0, valleys: 0, daily: null, windows: {}, logbook: EMPTY, traces: {}, players: [], courses: 1, party: null, told: [], signature: '' });

export const load = (storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): Saved => {
  const saved = fresh();
  try {
    const data = JSON.parse(storage?.getItem(KEY) ?? '{}') as {
      settings?: Record<string, unknown>;
      known?: Record<string, unknown> | null;
      sleigh?: unknown;
      team?: unknown;
      distance?: unknown;
      dawn?: unknown;
      valleys?: unknown;
      daily?: unknown;
      windows?: unknown;
      logbook?: unknown;
      players?: unknown;
      courses?: unknown;
      party?: unknown;
      traces?: Record<string, unknown> | null;
      signature?: unknown;
      told?: unknown;
      nights?: unknown;
    } | null;
    for (const key of ['music', 'effects'] as const) {
      const value = data?.settings?.[key];
      // The first version only knew on and off.
      const volume = typeof value === 'boolean' ? (value ? 3 : 0) : ([0, 1, 2, 3] as const).find((level) => level === value);
      if (volume !== undefined) saved.settings[key] = volume;
    }
    // Before there were three levels, a gentle flight was switched on and off.
    saved.settings.level = LEVELS.find((level) => level === data?.settings?.level) ?? (data?.settings?.gentle === true ? 'gentle' : 'classic');
    saved.settings.pair = data?.settings?.pair === true;
    saved.settings.single = data?.settings?.single === true && !saved.settings.pair;
    const picture = PICTURES.find((name) => name === data?.settings?.picture);
    if (picture) saved.settings.picture = picture;
    if (typeof data?.sleigh === 'string') saved.sleigh = data.sleigh;
    if (typeof data?.team === 'string') saved.team = data.team;
    saved.distance = readAmount(data?.distance);
    saved.dawn = readAmount(data?.dawn);
    saved.valleys = Math.min(HASTIEST + 1, readAmount(data?.valleys));
    saved.known = { express: data?.known?.express === true, magpie: data?.known?.magpie === true, dares: data?.known?.dares === true, crown: data?.known?.crown === true, ghost: data?.known?.ghost === true, curtains: readAmount(data?.known?.curtains), drifts: readAmount(data?.known?.drifts), feasts: readAmount(data?.known?.feasts), snowmen: readAmount(data?.known?.snowmen), jellies: readAmount(data?.known?.jellies), buoys: readAmount(data?.known?.buoys), daresTold: readAmount(data?.known?.daresTold), expressTold: readAmount(data?.known?.expressTold), opponents: readAmount(data?.known?.opponents) };
    saved.daily = readDaily(data?.daily);
    saved.windows = data?.windows === undefined ? firstWindows(saved.daily) : readWindows(data.windows);
    saved.logbook = readLogbook(data?.logbook);
    for (const [id, trace] of Object.entries(data?.traces ?? {})) if (Trace.read(trace)) saved.traces[id] = trace as string;
    if (Array.isArray(data?.players)) {
      const players = (data.players as (Partial<Record<keyof Player, unknown>> | null)[]).slice(0, MOST_PLAYERS).map((player) => ({ name: typeof player?.name === 'string' ? player.name.slice(0, PLAYER_NAME) : '', gentle: player?.gentle === true }));
      if (players.length >= FEWEST_PLAYERS) saved.players = players;
    }
    saved.courses = ([1, 2, 3] as const).find((count) => count === data?.courses) ?? 1;
    saved.party = Party.read(data?.party)?.toSaved() ?? null;
    if (Array.isArray(data?.told)) saved.told = TRIUMPHS.filter((key) => (data.told as unknown[]).includes(key));
    if (typeof data?.signature === 'string') saved.signature = data.signature.slice(0, NAME_LENGTH);
    saved.nights = readNights(data?.nights);
    separate(saved);
  } catch {
    // Damaged data: start fresh.
  }
  return saved;
};

/** Before there was a calendar, only the last day and the days in a row were kept. */
export const firstWindows = (daily: DailyRecord | null): Windows => {
  let windows: Windows = {};
  if (!daily) return windows;
  let { day } = daily;
  for (let i = 0; i < daily.streak && isDay(day); i++, day = dayBefore(day)) windows = opened(windows, day, i ? 0 : daily.rating);
  return windows;
};

/** For a while a daring score was kept as the best one of the usual course. The flights themselves tell which is which. */
const separate = ({ nights, traces }: Saved): void => {
  for (const [id, night] of Object.entries(nights)) {
    const best = Trace.read(traces[`${id}!`])?.total;
    if (best === undefined || night.daring !== undefined) continue;
    night.daring = best;
    if (night.score === best) night.score = Trace.read(traces[id])?.total ?? 0;
  }
};

/** Tells when another tab or the installed app has saved something newer. */
export const onSavedElsewhere = (adopt: (saved: Saved) => void): void => {
  window.addEventListener('storage', ({ key, newValue }) => key === KEY && newValue !== null && adopt(load()));
  // A page that slept in the history has heard nothing.
  window.addEventListener('pageshow', ({ persisted }) => persisted && adopt(load()));
};

export const save = (saved: Saved, storage: Pick<Storage, 'setItem'> | undefined = safeStorage()): void => {
  try {
    storage?.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Storage is full or blocked; the game goes on without it.
  }
};

function safeStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
