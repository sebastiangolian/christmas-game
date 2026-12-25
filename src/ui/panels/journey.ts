import { dailyFlight, streakOn } from '../../game/daily';
import { ENDLESS, NIGHTS } from '../../game/nights';
import { ENDLESS_STARS, isOpen, nextNight, totalStars } from '../../progress';
import type { Saved } from '../../store';
import { icons } from '../icons';
import { levels, number, rating } from './parts';

/** The map: every night, today's flight and Endless Night. */
export const map = ({ nights: progress, settings, distance, daily }: Saved, today: string): string => {
  const next = nextNight(progress);
  const cards = NIGHTS.map((night, i) => {
    const best = progress[night.id];
    const open = isOpen(progress, night);
    const inner = `
      <img src="./lands/${night.land}.jpg" alt="" width="480" height="270" />
      <span class="card-text">
        <span class="card-name">${i + 1}. ${night.name}</span>
        <span class="card-hint">${open ? night.hint : `Earn a star in ${NIGHTS[i - 1]!.name} to come here.`}</span>
        ${open ? `<span class="card-best">${rating(best?.rating ?? 0)}${best?.wreaths ? `<span class="medal" role="img" aria-label="All wreaths caught">${icons.wreath}</span>` : ''}${best?.crown ? `<span class="medal" role="img" aria-label="Crown of a daring flight">${icons.crown}</span>` : ''}${best?.wishes ? `<span class="wish-count">${icons.letter}<span aria-hidden="true">${best.wishes.length}/3</span><span class="sr">${best.wishes.length} of 3 wishes granted</span></span>` : ''}${best?.score ? `<b>${number.format(best.score)}</b>` : ''}</span>` : ''}
      </span>`;
    return open
      ? `<li><button type="button" class="card${night === next ? ' is-next' : ''}" data-action="fly" data-id="${night.id}" ${night === next ? 'data-focus' : ''}>${inner}</button></li>`
      : `<li><div class="card is-locked">${inner}<span class="lock">${icons.lock}</span></div></li>`;
  });
  const stars = totalStars(progress);
  const wide = `
    <img src="./lands/endless.jpg" alt="" width="960" height="270" />
    <span class="card-text">
      <span class="card-name">${ENDLESS.name}</span>
      <span class="card-hint">${stars >= ENDLESS_STARS ? ENDLESS.hint : `Earn ${ENDLESS_STARS} stars on the journey to open it.`}</span>
      ${distance ? `<span class="card-best"><span>Longest flight</span><b>${number.format(distance)} m</b></span>` : ''}
    </span>`;
  const { night: flight, twist } = dailyFlight(today);
  const flown = daily?.day === today ? daily : null;
  const streak = streakOn(daily, today);
  const dailyInner = `
    <img src="./lands/${flight.land}.jpg" alt="" width="480" height="270" />
    <span class="card-text">
      <span class="card-name">${flight.name}</span>
      <span class="card-hint">${stars ? `<b>${twist.name}</b>` : `Earn a star in ${NIGHTS[0]!.name} to open it.`}</span>
      ${flown || streak ? `<span class="card-best">${flown ? rating(flown.rating) : ''}${streak ? `<span class="streak">${icons.flame}${streak} ${streak === 1 ? 'day' : 'days'} in a row</span>` : ''}${flown ? `<b>${number.format(flown.score)}</b>` : ''}</span>` : ''}
    </span>`;
  cards.push(
    stars
      ? `<li class="daily"><button type="button" class="card" data-action="fly" data-id="${flight.id}">${dailyInner}</button></li>`
      : `<li class="daily"><div class="card is-locked">${dailyInner}<span class="lock">${icons.lock}</span></div></li>`,
    stars >= ENDLESS_STARS
      ? `<li class="wide"><button type="button" class="card" data-action="fly" data-id="${ENDLESS.id}">${wide}</button></li>`
      : `<li class="wide"><div class="card is-locked">${wide}<span class="lock">${icons.lock}</span></div></li>`,
  );
  return `
    <section class="map" aria-labelledby="map-title">
      <header>
        <button type="button" class="round" data-action="title" aria-label="Back to the title">${icons.back}</button>
        <h2 id="map-title">The journey</h2>
        <button type="button" data-action="workshop">${icons.sleigh}<span class="label">Workshop</span></button>
        <p class="stars-total">${icons.star}<b>${stars}</b>/${NIGHTS.length * 3}<span class="sr">stars</span></p>
      </header>
      ${levels(settings.level)}
      <ol class="cards">${cards.join('')}</ol>
    </section>`;
};
