/** Longest name on a postcard, in a challenge or on a gift. */
export const NAME_LENGTH = 28;

/** Words in links come from strangers: one line, without invisible signs, and short. */
export const tidy = (text: string, length: number): string => [...text.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, length).join('');
