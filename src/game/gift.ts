import { NAME_LENGTH, tidy } from './link';
import { TWISTS } from './daily';
import { NIGHTS, rhythmFor, type Night } from './nights';
import { seal, unseal } from './seal';

/** A flight that somebody has wrapped for a friend. The link holds all of it, so no server has to know about it. */
export interface Gift {
  /** The id of its night. */
  course: string;
  /** Five hearts, and Santa throws. */
  gentle: boolean;
  /** Empty when nobody has signed. */
  name: string;
  words: string;
}

/** Longest wish on a gift. */
export const WORDS_LENGTH = 90;
const VERSION = '1';
const KEY = 'gift=';

/** Lands that can be given away. The giant has only one night of his own. */
export const GIFT_LANDS: readonly Night[] = NIGHTS.filter(({ giantAt }) => giantAt === undefined);

/** What a gift is called in links: the land, the surprise (0: none) and the seed. Neither may ever change its number. */
export const giftCourse = (land: string, surprise: number, seed: number): string => `gift-${NIGHTS.findIndex(({ id }) => id === land)}-${surprise}-${seed}`;

export const isGift = (course: string): boolean => course.startsWith('gift-');

/** The night of a gift, or nothing when there is no such course. */
export const giftNight = (course: string): Night | null => {
  const [, land, surprise, seed] = /^gift-(\d)-(\d)-([1-9]\d{0,5})$/.exec(course) ?? [];
  const base = NIGHTS[Number(land)];
  const twist = TWISTS[Number(surprise) - 1];
  if (!base || !GIFT_LANDS.includes(base) || (surprise !== '0' && !twist)) return null;
  const { ending: _, edition: __, earlier: ___, ...calm } = base;
  const night: Night = { ...calm, id: course, seed: Number(seed), length: 1800, rhythm: rhythmFor(Number(seed), base.land) };
  return twist ? { ...night, name: `${base.name}, ${twist.name}`, ...twist.change(night) } : night;
};

/** The part of the address behind the `#`. Browsers do not send it to the server. */
export const writeGift = ({ course, gentle, name, words }: Gift): string =>
  seal(KEY, [VERSION, course, gentle ? 1 : 0, ...[tidy(name, NAME_LENGTH), tidy(words, WORDS_LENGTH)].map((text) => encodeURIComponent(text).replace(/\./g, '%2E'))].join('.'));

export const readGift = (hash: string): Gift | null => {
  const link = unseal(KEY, hash);
  if (!link?.whole) return null;
  const [version, course = '', gentle, name = '', words = ''] = link.text.split('.');
  if (version !== VERSION || !giftNight(course)) return null;
  try {
    return { course, gentle: gentle === '1', name: tidy(decodeURIComponent(name), NAME_LENGTH), words: tidy(decodeURIComponent(words), WORDS_LENGTH) };
  } catch {
    return null;
  }
};

/** The address was meant to be a gift, but nobody can read it. */
export const isDamagedGift = (hash: string): boolean => hash.startsWith(`#${KEY}`) && !readGift(hash);
