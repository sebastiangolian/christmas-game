import { LEVELS, type Level } from '../../game/rules';
import { wishesOf, type Measure } from '../../game/wishes';
import type { Settings, Volume } from '../../store';
import { icons, type IconName } from '../icons';
import { writer } from './goal';
import { canFill, isFull } from '../screen';

export const number = new Intl.NumberFormat('en-US');

/** What Endless Night is called for the daring. */
export const DAWN_NAME = 'Race the dawn';

export const VOLUMES = ['off', 'quiet', 'medium', 'loud'] as const;
export const LOUDNESS = { music: 'Music', effects: 'Sounds' } as const;

export const PICTURE = { auto: 'Automatic', low: 'Fast', medium: 'Rich', high: 'Finest' } as const;

export const LEVEL_TEXTS: Record<Level, { name: string; text: string }> = {
  gentle: { name: 'Gentle', text: 'Five hearts, and Santa throws the presents by himself.' },
  classic: { name: 'Classic', text: 'Three hearts, and you throw.' },
  daring: { name: 'Daring', text: 'Two hearts, and faster. Three stars earn a crown, and crowns bring sleighs.' },
};

/** What a level means, in a sentence. */
export const levelText = ({ level, pair, single }: Pick<Settings, 'level' | 'pair' | 'single'>): string =>
  level === 'gentle' && single ? 'Five hearts. Santa steers, and any key or tap throws.' : level === 'gentle' && pair ? 'Five hearts. One of you steers, the other throws.' : LEVEL_TEXTS[level].text;

export const levels = ({ level: chosen, pair, single }: Settings): string => `
  <div class="levels"><div class="choice" role="group" aria-label="How to fly">${LEVELS.map((level) => `<button type="button" data-action="level" data-id="${level}" aria-pressed="${level === chosen}">${level === 'daring' ? icons.crown : level === 'gentle' ? icons.gentle : ''}${LEVEL_TEXTS[level].name}</button>`).join('')}</div>
  <p aria-live="polite" data-level-text>${levelText({ level: chosen, pair, single })}</p>
  <button type="button" class="pair" data-action="pair" aria-pressed="${pair}" ${chosen === 'gentle' ? '' : 'hidden'}>${icons.people} Two on one sleigh</button>
  <button type="button" class="pair" data-action="single" aria-pressed="${single}" ${chosen === 'gentle' ? '' : 'hidden'}>${icons.sleigh} One button</button></div>`;

const loudness = (action: keyof typeof LOUDNESS, volume: Volume): string =>
  `<button type="button" class="toggle" data-action="${action}" aria-label="${LOUDNESS[action]}: ${VOLUMES[volume]}">${icons[action]}<span>${LOUDNESS[action]}</span><span class="bars" data-level="${volume}"><u></u><u></u><u></u></span></button>`;

export const switches = ({ music, effects, picture }: Settings): string =>
  `<div class="toggles">${loudness('music', music)}${loudness('effects', effects)}
    <button type="button" class="toggle" data-action="picture">${icons.picture}<span>Picture: <b data-picture>${PICTURE[picture]}</b></span></button>
    ${canFill() ? `<button type="button" class="toggle" data-action="screen" aria-pressed="${isFull()}">${icons.screen}<span>Full screen</span></button>` : ''}</div>`;

export const rating = (stars: number, label = `${stars} of 3 stars`): string => `
  <span class="rating" role="img" aria-label="${label}">
    ${[1, 2, 3].map((n) => `<span class="${n <= stars ? 'on' : ''}" style="--n:${n}">${icons.star}</span>`).join('')}
  </span>`;

const WISH_ICONS: Record<Measure, IconName> = {
  row: 'flame', perfects: 'bullseye', stars: 'star', golds: 'chimney', friends: 'snowman', buoys: 'buoy', jellies: 'jelly', drifts: 'island', feasts: 'gift', trains: 'train', wreaths: 'wreath', close: 'near', thunder: 'near', rockets: 'near', strokes: 'clock', saved: 'magpie', whole: 'heart', unhurt: 'heart',
};

/** The sign of what a wish asks for: in the letters, during the flight and in the pause. */
export const wishIcon = (measure: Measure): string => `<i class="wish-icon wish-${measure}">${icons[WISH_ICONS[measure]]}</i>`;

/** What the letters of a night say about this flight or the best so far. */
export interface WishState {
  /** Granted on an earlier flight or on this one. */
  done: boolean;
  /** Came true just now. */
  fresh?: boolean;
  /** Cannot come true on this flight any more. */
  lost?: boolean;
  /** How far this flight has got. */
  progress?: string;
}

/** `news`: only what is open or has just been granted. What is still open comes first: that is what the next flight is for. */
export const letters = (nightId: string, states: readonly WishState[], news = false): string => {
  const wishes = wishesOf(nightId);
  // A flight that is only for fun has no letters.
  if (!wishes.length || !states.length) return '';
  const shown = wishes.map((wish, i) => ({ ...wish, ...states[i]! })).filter(({ done, fresh }) => !news || !done || fresh);
  if (!shown.length) return '';
  return `<ul class="letters" aria-label="Letters">${shown
    .sort((a, b) => Number(a.done) - Number(b.done))
    .map(({ from, text, measure, done, fresh, lost, progress }) => {
      return `<li class="${done ? 'is-done' : ''}${fresh ? ' is-fresh' : ''}${lost ? ' is-lost' : ''}">${done ? icons.check : wishIcon(measure)}<span><b>${writer(from)} ${done ? 'wished' : 'wishes'}:</b>${text}</span><span class="${done ? 'sr' : 'letters-count'}">${done ? 'Granted' : lost ? '<small>Not on this flight</small>' : (progress ?? '')}</span></li>`;
    })
    .join('')}</ul>`;
};
