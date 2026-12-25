/** Longest name on a postcard, in a challenge or on a gift. */
export const NAME_LENGTH = 28;

/** Words in links come from strangers: one line, without invisible signs, and short. Only what joins two pictures to one stays, as in a family. */
export const tidy = (text: string, length: number): string =>
  [...text.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, (sign, at: number) => (sign === JOINER && isPicture(text, at) ? sign : '')).replace(/\s+/g, ' ').trim()].slice(0, length).join('').replace(/\u200D$/, '');

const JOINER = '\u200D';
const isPicture = (text: string, at: number): boolean =>
  /\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]?$/u.test(text.slice(0, at)) && /^[\p{Extended_Pictographic}\u2640\u2642]/u.test(text.slice(at + 1));
