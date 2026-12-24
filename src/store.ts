/** What the game remembers between visits. Works without storage too, for example in a private window. */
export const PICTURES = ['auto', 'low', 'medium', 'high'] as const;
export type Picture = (typeof PICTURES)[number];

export interface Settings {
  music: boolean;
  effects: boolean;
  /** `auto`: as much as the computer can draw smoothly. */
  picture: Picture;
}

const KEY = 'starlight-sleigh';

export interface Saved {
  settings: Settings;
}

const fresh = (): Saved => ({ settings: { music: true, effects: true, picture: 'auto' } });

export const load = (storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): Saved => {
  const saved = fresh();
  try {
    const data = JSON.parse(storage?.getItem(KEY) ?? '{}') as { settings?: Record<string, unknown> } | null;
    for (const key of ['music', 'effects'] as const) {
      const value = data?.settings?.[key];
      if (typeof value === 'boolean') saved.settings[key] = value;
    }
    const picture = PICTURES.find((name) => name === data?.settings?.picture);
    if (picture) saved.settings.picture = picture;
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
