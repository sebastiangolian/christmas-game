/** Everything that all flights together have brought, also those with friends and for fun. */
export interface Logbook {
  flights: number;
  presents: number;
  metres: number;
}

export const EMPTY: Logbook = { flights: 0, presents: 0, metres: 0 };

/** Numbers of presents worth a word. */
const MILESTONES = [100, 250, 500, 1000, 2500, 5000, 10_000, 25_000, 50_000, 100_000];

export const enter = (book: Logbook, { delivered, s }: { delivered: number; s: number }): Logbook => ({
  flights: book.flights + 1, presents: book.presents + delivered, metres: book.metres + Math.max(0, Math.floor(s)),
});

/** The highest milestone between two states of the logbook. */
export const milestone = (before: Logbook, now: Logbook): number | null =>
  MILESTONES.filter((count) => before.presents < count && now.presents >= count).at(-1) ?? null;

export const readLogbook = (data: unknown): Logbook => {
  const book = (data ?? {}) as Partial<Record<keyof Logbook, unknown>>;
  const count = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);
  return { flights: count(book.flights), presents: count(book.presents), metres: count(book.metres) };
};
