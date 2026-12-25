import { TWISTS } from '../../game/daily';
import { GIFT_LANDS, WORDS_LENGTH, type Gift } from '../../game/gift';
import { NAME_LENGTH } from '../../game/link';
import type { Night } from '../../game/nights';
import { isOpen, type Progress } from '../../progress';
import { icons } from '../icons';
import { escape } from '../text';

/** What somebody has chosen for a friend so far. */
export interface Parcel {
  land: string;
  /** 0: no surprise, otherwise its number in `TWISTS`, from 1. */
  surprise: number;
  gentle: boolean;
  words: string;
  /** Picks the course. The same for every choice, so what was tried is what is sent. */
  seed: number;
}

/** Lands that this player has reached: nobody gives away what they have not seen. */
export const landsFor = (progress: Progress): readonly Night[] => GIFT_LANDS.filter((night) => isOpen(progress, night));

const choice = (what: string, id: string | number, pressed: boolean, content: string): string =>
  `<button type="button" data-wrap="${what}" data-id="${id}" aria-pressed="${pressed}">${content}</button>`;

export const wrap = (progress: Progress, { land, surprise, gentle, words }: Parcel, from: string): string => `
  <section class="panel gather wrap" aria-labelledby="panel-title">
    <header>
      <button type="button" class="round" data-action="title" aria-label="Back to the title">${icons.back}</button>
      <h2 id="panel-title">Give a flight</h2>
    </header>
    <p>Choose a flight and write a few words. Your friend gets a link, unwraps it and flies.</p>
    <h3 id="wrap-land">Where to?</h3>
    <div class="wraps lands" role="group" aria-labelledby="wrap-land">${landsFor(progress).map(({ id, name, land: picture }) => choice('land', id, id === land, `<img src="./lands/${picture}.jpg" alt="" width="48" height="48" />${name}`)).join('')}</div>
    <h3 id="wrap-surprise">With a surprise?</h3>
    <div class="wraps" role="group" aria-labelledby="wrap-surprise">${['No surprise', ...TWISTS.map(({ name }) => name)].map((name, i) => choice('surprise', i, i === surprise, name)).join('')}</div>
    <div class="card-choices">
      ${choice('gentle', '', gentle, `${icons.gentle} For a small child`)}
      <label>From <input type="text" maxlength="${NAME_LENGTH}" autocomplete="off" value="${escape(from)}" placeholder="Your name" /></label>
      <label class="words">Words <input type="text" data-words maxlength="${WORDS_LENGTH}" autocomplete="off" value="${escape(words)}" placeholder="Merry Christmas!" /></label>
    </div>
    <p class="link" aria-live="polite"></p>
    <div class="buttons">
      <button type="button" class="main-button" data-action="give" data-focus>${icons.gift} Send the present</button>
      <button type="button" data-action="try">Try it first</button>
    </div>
  </section>`;

/** A friend has sent a present. What is in it shows only the picture. */
export const gift = (night: Night, { name, words, gentle }: Gift): string => `
  <section class="panel challenge present" role="dialog" aria-modal="true" aria-labelledby="panel-title">
    <p class="eyebrow">Starlight Sleigh</p>
    <h2 id="panel-title">${name ? `A present from ${escape(name)}!` : 'A present for you!'}</h2>
    <div class="parcel" aria-hidden="true"><img src="./lands/${night.land}.jpg" alt="" width="480" height="270" /><i></i>${icons.gift}</div>
    ${words ? `<p class="words">“${escape(words)}”</p>` : ''}
    <p>Inside is a flight: ${escape(night.name)}. ${gentle ? 'Five hearts, and Santa throws the presents by himself.' : 'Steer Santa’s sleigh and drop the presents down the chimneys.'}</p>
    <div class="buttons">
      <button type="button" class="main-button" data-action="unwrap" data-focus>${icons.play} Unwrap and fly</button>
      <button type="button" data-action="title">Not now</button>
    </div>
  </section>`;
