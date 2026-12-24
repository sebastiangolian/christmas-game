import type { NightRecord, Progress } from './progress';

/** What the game remembers between visits. Works without storage too, for example in a private window. */
export const PICTURES = ['auto', 'low', 'medium', 'high'] as const;
export type Picture = (typeof PICTURES)[number];

export interface Settings {
  music: boolean;
  effects: boolean;
  /** `auto`: as much as the computer can draw smoothly. */
  picture: Picture;
  /** More hearts, and presents are thrown for the player. */
  gentle: boolean;
}

const KEY = 'starlight-sleigh';

export interface Saved {
  settings: Settings;
  nights: Progress;
  /** Id of the sleigh in use. */
  sleigh: string;
  /** Longest Endless Night, metres. */
  distance: number;
}

const fresh = (): Saved => ({ settings: { music: true, effects: true, picture: 'auto', gentle: false }, nights: {}, sleigh: 'classic', distance: 0 });

export const load = (storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): Saved => {
  const saved = fresh();
  try {
    const data = JSON.parse(storage?.getItem(KEY) ?? '{}') as {
      settings?: Record<string, unknown>;
      sleigh?: unknown;
      distance?: unknown;
      nights?: Record<string, Partial<Record<keyof NightRecord, unknown>> | null>;
    } | null;
    for (const key of ['music', 'effects', 'gentle'] as const) {
      const value = data?.settings?.[key];
      if (typeof value === 'boolean') saved.settings[key] = value;
    }
    const picture = PICTURES.find((name) => name === data?.settings?.picture);
    if (picture) saved.settings.picture = picture;
    if (typeof data?.sleigh === 'string') saved.sleigh = data.sleigh;
    if (typeof data?.distance === 'number' && data.distance > 0) saved.distance = Math.floor(data.distance);
    for (const [id, night] of Object.entries(data?.nights ?? {})) {
      const rating = ([1, 2, 3] as const).find((value) => value === night?.rating) ?? 0;
      const score = typeof night?.score === 'number' && night.score > 0 ? Math.floor(night.score) : 0;
      saved.nights[id] = { rating, score, ...(night?.wreaths === true ? { wreaths: true } : {}) };
    }
  } catch {
    // Damaged data: start fresh.
  }
  return saved;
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
