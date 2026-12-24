/** What the game remembers between visits. Works without storage too, for example in a private window. */
export interface Settings {
  music: boolean;
  effects: boolean;
}

const KEY = 'starlight-sleigh';

export interface Saved {
  settings: Settings;
}

const fresh = (): Saved => ({ settings: { music: true, effects: true } });

export const load = (storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): Saved => {
  const saved = fresh();
  try {
    const data = JSON.parse(storage?.getItem(KEY) ?? '{}') as { settings?: Record<string, unknown> } | null;
    for (const key of ['music', 'effects'] as const) {
      const value = data?.settings?.[key];
      if (typeof value === 'boolean') saved.settings[key] = value;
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
