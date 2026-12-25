import { dailyFlight, seasonOf, streakOn } from '../../game/daily';
import { Party } from '../../game/party';
import type { Level } from '../../game/rules';
import type { Luggage } from '../../journey';
import { totalCrowns, totalStars, totalWishes } from '../../progress';
import type { Night } from '../../game/nights';
import type { Saved } from '../../store';
import { REMEMBERED } from '../../game/trace';
import { icons } from '../icons';
import { escape } from '../text';
import { nextGoal } from './goal';
import { number, switches } from './parts';

/** What today has for somebody who has been here before. */
const todays = ({ daily }: Saved, today: string): string => {
  const streak = streakOn(daily, today);
  const flown = daily?.day === today;
  return `<button type="button" data-action="fly" data-id="daily">${icons.calendar} Today's flight${flown ? ` <span class="done">${icons.check}<span class="sr">flown</span></span>` : `: ${dailyFlight(today).twist.name}`}${streak > 1 ? ` <span class="streak">${icons.flame}${streak}<span class="sr"> days in a row</span></span>` : ''}</button>`;
};

export const title = (saved: Saved, today: string): string => {
  const { settings, nights } = saved;
  // An evening that was left in the middle, also by closing the page.
  const evening = Party.read(saved.party);
  return `
    <main class="title">
      <p class="eyebrow">${seasonOf(today)}</p>
      <h1><span>Starlight</span> <span>Sleigh</span></h1>
      <p class="lead">${nextGoal(nights, settings.level) ?? 'Fly low, line up the ring and drop every present down its chimney.'}</p>
      <button type="button" class="main-button" data-action="play" data-focus>${icons.play} Start flying</button>
      <div class="others">
        ${totalStars(nights) ? todays(saved, today) : ''}
        <button type="button" data-action="child">${icons.gentle} Fly with a small child</button>
        <button type="button" data-action="gather">${icons.people} ${evening ? `Go on together: ${escape(evening.players[evening.turn]!.name)}'s turn` : 'Play together'}</button>
        ${totalStars(nights) ? `<button type="button" data-action="wrap">${icons.gift} Give a flight</button>` : ''}
      </div>
      ${switches(settings)}
    </main>`;
};

/** A friend has sent a flight. */
export const challenge = (night: Night, { name, score, metres, level }: { name: string; score: number; metres: number | null; level: Level }): string => {
  const who = escape(name);
  const course = night.id === 'daily' ? `a daily flight: ${night.hint}` : `${night.name}.`;
  return `
    <section class="panel challenge" role="dialog" aria-modal="true" aria-labelledby="panel-title">
      <p class="eyebrow">Starlight Sleigh</p>
      <h2 id="panel-title">${who ? `${who} challenges you!` : 'A friend challenges you!'}</h2>
      <img src="./lands/${metres ? 'endless' : night.land}.jpg" alt="" width="480" height="270" />
      <p class="challenge-score"><b>${number.format(metres ?? score)}</b> ${metres ? 'metres' : 'points'}</p>
      <p>The course is ${course} The other sleigh flies beside you, made of light${metres && metres > REMEMBERED ? `, for the first ${REMEMBERED / 1000} kilometres` : ''}. ${metres ? 'Fly further!' : 'Drop more presents down the chimneys and beat it!'}</p>
      ${level === 'gentle' ? '<p>A gentle flight: five hearts, and Santa throws the presents by himself.</p>' : level === 'daring' && metres ? '<p>A race against the dawn: no hearts, but every present buys time.</p>' : level === 'daring' ? '<p>A daring flight: two hearts, and faster than any other.</p>' : ''}
      <div class="buttons">
        <button type="button" class="main-button" data-action="accept" data-focus>${icons.play} Take off</button>
        <button type="button" data-action="title">Not now</button>
      </div>
    </section>`;
};

const reached = ({ nights }: Luggage): string => `
  ${([[icons.star, totalStars(nights), 'star', 'stars'], [icons.crown, totalCrowns(nights), 'crown', 'crowns'], [icons.letter, totalWishes(nights), 'wish', 'wishes']] as const)
    .map(([icon, count, one, many]) => `<span>${icon}<b>${count}</b><span class="sr"> ${count === 1 ? one : many}</span></span>`).join('')}`;

/** The player has sent the own journey from another device. */
export const arrival = (there: Luggage, here: Luggage, after: Luggage): string => {
  const fresh = !Object.keys(here.nights).length;
  return `
    <section class="panel arrival" role="dialog" aria-modal="true" aria-labelledby="panel-title">
      <p class="eyebrow">Starlight Sleigh</p>
      <h2 id="panel-title">Bring this journey here?</h2>
      <dl>
        <dt>In the link</dt><dd>${reached(there)}</dd>
        ${fresh ? '' : `<dt>On this device</dt><dd>${reached(here)}</dd><dt>Together</dt><dd>${reached(after)}</dd>`}
      </dl>
      <p>${fresh ? 'Your stars, sleighs and keepsakes come with you.' : 'The best of both stays, night by night.'}</p>
      <p class="aside">Take only a link that you have sent to yourself: this cannot be undone.</p>
      <div class="buttons">
        <button type="button" class="main-button" data-action="unpack" data-focus>${icons.check} Bring it here</button>
        <button type="button" data-action="title">Not now</button>
      </div>
    </section>`;
};
