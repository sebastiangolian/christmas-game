import { NAME_LENGTH } from '../../game/link';
import type { Level } from '../../game/rules';
import type { Night } from '../../game/nights';
import { RATING_STEPS, type Result } from '../../game/rating';
import type { Settings } from '../../store';
import { icons } from '../icons';
import type { OrbitStep } from '../orbit';
import { escape } from '../text';
import type { Device } from '../../input';
import { called, nextRank } from '../../game/ranks';
import { DAWN_NAME, letters, number, rating, switches, type WishState } from './parts';

export interface ResultDetails {
  wishes: readonly WishState[];
  /** Caught, and all there are on a night that ends. */
  wreaths: [caught: number, all: number | null];
  bestCombo: number;
  perfects: number;
  lost: boolean;
  newBest: boolean;
  /** What this flight has opened: nights and sleighs. */
  news: string[];
  /** How far the opponent was ahead. */
  behind: string | null;
  /** Stars and points of this night before the flight. */
  before: { rating: number; score: number };
  /** Another night that is close to its next star. */
  near: { id: string; name: string; missing: number } | null;
  /** One thing to do better next time. */
  advice: string | null;
  /** Metres of an endless flight, and whether nobody has flown further. */
  distance: number | null;
  /** The longest endless flight before this one, or 0. */
  record: number;
  /** Daring: flown with two hearts on the course for experts. */
  level: Level;
  /** Two on one sleigh. */
  pair: boolean;
  /** Santa steers, and any key throws. */
  single: boolean;
  /** How a challenge has ended. */
  race: { headline: string; message: string; won: boolean } | null;
  /** Who has sent this flight, if somebody has. */
  sender: string | null;
  /** There is a lit tree to take a picture of. */
  postcard: boolean;
  /** There is a next night and it is open. */
  canGoOn: boolean;
  /** No star on a usual flight: a gentle one may be the better choice. */
  offerGentle: boolean;
  /** It was not the first time: now the gentle flight is the better way on. */
  gentleFirst: boolean;
  /** All stars are there, and somebody still waits for an answer here. */
  isWanted: boolean;
  /** A star here opens the next night. */
  opensNext: boolean;
  /** The flight of a missed day: there the player comes from and goes back to. */
  late: boolean;
  /** The flight has completed something great: the way leads home to the tree. */
  triumph: boolean;
}

/** One line for each piece of news. A great flight brings so many that all but the greatest share a quiet line, so the buttons stay on the screen. */
const newsLines = (news: readonly string[]): string =>
  news.length > 3
    ? `<p class="news">${news[0]}</p><p class="news is-more">${news.slice(1).join(' ')}</p>`
    : news.map((item) => `<p class="news">${item}</p>`).join('');

export const pause = (night: Night, settings: Settings, wishes: readonly WishState[], player?: string, roles?: string): string => {
  return `
    <section class="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title">
      <h2 id="panel-title">Paused</h2>
      ${player === undefined ? letters(night.id, wishes) || (roles ? '' : '<p>The team is catching its breath.</p>') : `<p>${escape(player)} is flying.</p>`}
      ${roles ? `<p>${roles}.</p>` : ''}
      <div class="buttons">
        <button type="button" class="main-button" data-action="resume" data-focus>${icons.play} Resume</button>
        ${player === undefined
          ? '<button type="button" data-action="retry">Start again</button><button type="button" data-action="map">Leave the flight</button>'
          : '<button type="button" data-action="give-up">Land here</button><button type="button" data-action="leave-turn">Leave the flight</button>'}
        <button type="button" data-action="camera">${icons.camera} Take a picture</button>
      </div>
      ${switches(settings)}
    </section>`;
};

const LOOK: Record<Device, string> = {
  keys: 'Drag or press the arrow keys to look around. Scroll to come closer.',
  mouse: 'Drag to look around. Scroll to come closer.',
  touch: 'Drag to look around. Pinch to come closer.',
  pad: 'The sticks look around, the triggers come closer.',
};

/** Buttons for a look around the sleigh. The rest of the window belongs to the picture. */
export const camera = (canShare: boolean, device: Device): string => {
  const look = (step: OrbitStep, label: string, icon: string): string => `<button type="button" class="round" data-action="look" data-id="${step}" aria-label="${label}">${icon}</button>`;
  return `
    <section class="viewfinder" aria-label="Take a picture">
      <p aria-live="polite">${LOOK[device]}</p>
      <div>
        <button type="button" class="round" data-action="paused" aria-label="Back to the pause">${icons.cross}</button>
        ${look('left', 'Turn left', icons.earlier)}${look('right', 'Turn right', icons.later)}${look('up', 'Higher', icons.plus.replace('M12 5v14M5 12h14', 'm6 14 6-6 6 6'))}${look('down', 'Lower', icons.plus.replace('M12 5v14M5 12h14', 'm6 10 6 6 6-6'))}${look('closer', 'Closer', icons.plus)}${look('further', 'Further away', icons.minus)}
        <button type="button" class="main-button" data-action="snap" data-focus>${icons.camera} ${canShare ? 'Send' : 'Save'}</button>
      </div>
    </section>`;
};

export const result = (night: Night, result: Result, details: ResultDetails): string => {
  const daring = details.level === 'daring';
  // 89.8 percent are not the 90 of the next star.
  const percent = Math.floor(result.share * 100 + 1e-6);
  // Stars that this night has already are no goal any more. A crown needs three on one flight.
  const reached = daring ? result.rating : Math.max(result.rating, details.before.rating);
  const next = RATING_STEPS[reached as 0 | 1 | 2];
  const endless = details.distance !== null;
  const { race } = details;
  const goal = endless ? nextRank(Math.max(details.distance!, details.record), daring) : null;
  const headline = race && (!details.lost || endless)
    ? escape(race.headline)
    : endless
    ? `${number.format(details.distance!)} metres`
    : details.lost
    ? 'The sleigh needs a rest'
    : night.ending && result.rating > 0
      ? night.ending
      : [night.land === 'newyear' ? 'Midnight came too soon' : 'Dawn came too soon', 'The tree is glowing', 'A bright Christmas', 'Every window is singing'][result.rating]!;
  const message = race
    ? race.message
    : endless
    ? [
      daring ? 'The sun is up, and the sleigh lands on a quiet roof.' : 'The sleigh lands on a quiet roof.',
      details.record && !details.newBest ? `Your longest flight is ${number.format(details.record)} metres.` : '',
      goal ? `${number.format(goal.metres - details.distance!)} metres more make you ${called(goal)}.` : 'Time for a rest and a carrot.',
    ].filter(Boolean).join(' ')
    : details.lost
    ? `${percent ? `You lost your last heart after ${percent}% of the presents.` : 'You lost your last heart before the first present found its chimney.'}${percent >= RATING_STEPS[0] * 100 ? ' That is enough for a star, but only a flight that reaches the tree earns one.' : ''}`
    : result.kind
    ? `You reached the tree and delivered ${result.delivered === 1 ? 'a present' : `${result.delivered} presents`}.`
    : !result.rating && details.level === 'gentle'
    ? 'You reached the tree. The first present that finds a chimney brings a star.'
    : next
      ? `${percent}% delivered. ${Math.ceil(next * result.targets) - result.delivered} more for ${daring && result.rating === 2 ? 'the crown' : daring ? `the next star, ${Math.ceil(RATING_STEPS[2] * result.targets) - result.delivered} for the crown` : 'the next star'}.`
      : result.rating < 3
      ? `${percent}% delivered. This night has all of its stars already.`
      : `${percent}% delivered. The whole valley is awake and waving${night.giantAt ? ', and so is a giant' : ''}.`;
  // After a lost flight most people want to try the same night again.
  const goOn = details.canGoOn && !details.lost && !details.triumph && !details.isWanted;
  const { near } = details;
  const nextNight = near
    ? `<button type="button" data-action="fly" data-id="${near.id}">${near.name}: ${near.missing} more for a star</button>`
    : details.canGoOn ? `<button type="button" ${goOn ? 'class="main-button" data-focus' : ''} data-action="next">${goOn ? icons.play : ''} Next night</button>` : '';
  // Whoever has opened a window looks for the next one.
  const more = (details.late && result.rating > 0) || details.triumph || details.gentleFirst;
  const again = `<button type="button" ${goOn || more ? '' : 'class="main-button" data-focus'} data-action="retry">Fly again</button>`;
  return `
    <section class="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title">
      <p class="eyebrow">${endless && daring ? DAWN_NAME : night.name}${daring ? (endless ? '' : ', daring flight') : details.pair ? ', two on one sleigh' : details.single ? ', Santa steers' : details.level === 'gentle' ? ', gentle flight' : ''}</p>
      <h2 id="panel-title">${headline}</h2>
      ${endless ? '' : rating(result.rating)}
      <p>${message}</p>
      ${details.behind && !race ? `<p class="behind">${icons.race} ${details.behind}</p>` : ''}
      ${details.advice && details.news.length < (result.rating < 3 ? 3 : 1) ? `<p class="advice">${details.advice}</p>` : ''}
      ${details.offerGentle ? `<p>A gentle flight has five hearts, and Santa throws by himself.${details.gentleFirst && details.opensNext ? ' Its stars open the next night too.' : ''}</p>` : ''}
      ${newsLines(details.news)}
      <dl class="numbers">
        <div ${details.newBest && !endless ? 'class="is-best"><dt>New best' : '><dt>Score'}</dt><dd>${number.format(result.score)}</dd>${!details.newBest && !endless && details.level !== 'gentle' && details.before.score > result.score ? `<dd class="was">Best ${number.format(details.before.score)}</dd>` : ''}</div>
        <div><dt>Presents</dt><dd>${result.delivered}/${result.targets}</dd></div>
        <div class="is-extra"><dt>Perfect</dt><dd>${details.perfects}</dd></div>
        <div class="is-extra"><dt>Best row</dt><dd>${details.bestCombo}</dd></div>
        <div><dt>Wreaths</dt><dd>${details.wreaths[0]}${details.wreaths[1] === null ? '' : `/${details.wreaths[1]}`}</dd></div>
      </dl>
      ${letters(night.id, details.wishes, true)}
      <div class="buttons">
        ${details.triumph ? `<button type="button" class="main-button" data-focus data-action="home">${icons.tree} Home to your tree</button>` : details.gentleFirst ? `<button type="button" class="main-button" data-focus data-action="gentle">${icons.gentle} Gentle flight</button>` : more ? `<button type="button" class="main-button" data-focus data-action="calendar">${icons.calendar} Calendar</button>` : ''}
        ${goOn ? `${nextNight}${again}` : `${again}${nextNight}`}
        ${details.offerGentle && !details.gentleFirst ? `<button type="button" data-action="gentle">${icons.gentle} Gentle flight</button>` : ''}
        ${details.late && (details.triumph || details.gentleFirst || !more) ? '<button type="button" data-action="calendar">Calendar</button>' : ''}
        ${details.late ? '' : '<button type="button" data-action="map">Journey</button>'}
        ${details.postcard && !details.offerGentle ? `<button type="button" data-action="postcard">${icons.letter}<span class="label">${details.sender ? 'Send it back' : 'Send to a friend'}</span></button>` : ''}
      </div>
    </section>`;
};

/** `picture`: there is a lit tree to send. An endless flight has only the challenge. */
export const postcard = (canShare: boolean, from: string, rival: string | null, picture: boolean): string => {
  const main = 'class="main-button" data-focus';
  const challenge = `<button type="button" ${rival || !picture ? main : ''} data-action="challenge">${rival || !picture ? icons.star : icons.sleigh} Send a challenge</button>`;
  return `
    <section class="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title">
      <header>
        <button type="button" class="round" data-action="result" aria-label="Back to the result">${icons.back}</button>
        <h2 id="panel-title">${rival ? `Send it back to ${escape(rival)}` : 'Send to a friend'}</h2>
      </header>
      ${picture ? '<img class="card-picture" alt="Your postcard: the lit tree of this night with a greeting" />' : '<p>Who flies further on the same course?</p>'}
      <div class="card-choices">
        ${picture ? '<button type="button" data-action="greeting">Another greeting</button>' : ''}
        <label>From <input type="text" maxlength="${NAME_LENGTH}" autocomplete="off" value="${escape(from)}" placeholder="Your name" /></label>
      </div>
      <div class="buttons">
        ${rival ? challenge : ''}
        ${canShare && picture ? `<button type="button" ${rival ? '' : main} data-action="share">Send the postcard</button>` : ''}
        ${picture ? `<button type="button" ${canShare || rival ? '' : main} data-action="save">Save the postcard</button>` : ''}
        ${rival ? '' : challenge}
      </div>
      <p class="link" aria-live="polite">A challenge is a link. Your friend flies the same course beside your sleigh.</p>
    </section>`;
};
