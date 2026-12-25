import { around, dayName, daysOf, monthName, monthOf, startOf, starsOn } from '../../game/calendar';
import { FIRST_DAY } from '../../game/challenge';
import { dailyFlight, dayAfter, longestOf, streakOn } from '../../game/daily';
import { ENDLESS, NIGHTS } from '../../game/nights';
import type { Level } from '../../game/rules';
import { called, nextRank, rankOf } from '../../game/ranks';
import { beatenOn, nextOpponent } from '../../game/rivals';
import { ENDLESS_STARS, isComplete, isOpen, totalCrowns, totalStars, type NightRecord, type Progress } from '../../progress';
import type { Saved } from '../../store';
import { icons } from '../icons';
import { DAWN_NAME, levels, number, rating } from './parts';

const presents = (count: number): string => `${count} ${count === 1 ? 'present' : 'presents'}`;

/** What a night has brought so far. */
const best = (id: string, record: NightRecord | undefined, level: Level): string => {
  const medal = (icon: string, label: string): string => `<span class="medal" role="img" aria-label="${label}">${icon}</span>`;
  const score = (points: number | undefined): string => (points ? `<b>${number.format(points)}</b>` : '');
  // On the courses for experts only their own results count.
  if (level === 'daring') return `<span class="card-best">${record?.crown ? medal(icons.crown, 'Crown of a daring flight') : `<span class="card-hint">${record?.missingCrown ? `Crown: ${record.missingCrown} more` : 'No crown yet'}</span>`}${score(record?.daring)}</span>`;
  const wishes = record?.wishes?.length ?? 0;
  const beaten = beatenOn(id, record?.classic);
  return `<span class="card-best">${rating(record?.rating ?? 0)}${record?.wreaths ? medal(icons.wreath, 'All wreaths caught') : ''}${record?.crown ? medal(icons.crown, 'Crown of a daring flight') : ''}${record?.rating || wishes ? `<span class="wish-count">${icons.letter}<span aria-hidden="true">${wishes}/3</span><span class="sr">${wishes} of 3 letters answered</span></span>` : ''}${beaten ? `<span class="wish-count">${icons.race}<span aria-hidden="true">${beaten}/3</span><span class="sr">${beaten} of 3 opponents beaten</span></span>` : ''}${score(record?.score)}</span>`;
};

/** Every night, today's flight and Endless Night. `here`: the card that stands out, `focus`: the one that is chosen, or the workshop. */
export const cards = ({ nights: progress, settings, daily, ...saved }: Saved, today: string, here: string, focus = here): string => {
  const card = (id: string, open: boolean, inner: string, kind = ''): string =>
    open
      ? `<li${kind && ` class="${kind}"`}><button type="button" class="card${id === here ? ' is-next' : ''}" data-action="fly" data-id="${id}" ${id === focus ? 'data-focus' : ''}>${inner}</button></li>`
      : `<li${kind && ` class="${kind}"`}><div class="card is-locked">${inner}<span class="lock">${icons.lock}</span></div></li>`;
  /** Why this card stands out when the way on is no longer a reason. */
  const near = (id: string): string | null => {
    if (id !== here || !isComplete(progress) || settings.level === 'daring') return null;
    const { missing, wishes = [], rating: stars } = progress[id]!;
    if (stars === 3 && totalStars(progress) === NIGHTS.length * 3) {
      const letters = 3 - wishes.length;
      return letters ? `<b>${letters} ${letters === 1 ? 'letter is' : 'letters are'} still open.</b>` : progress[id]!.wreaths ? null : '<b>Catch every wreath!</b>';
    }
    return missing ? `<b>Only ${presents(missing)} more for a star!</b>` : null;
  };
  /** With three stars there is still somebody to beat. */
  const ahead = (id: string): string | null => {
    if (progress[id]?.rating !== 3 || settings.level !== 'classic') return null;
    const next = nextOpponent(id, progress[id]!.classic);
    return next ? `To beat: ${next.name}, ${number.format(next.points)}` : 'Nobody is better than you here.';
  };
  // The way on is said once. The nights after it have the same way, and only their names stand there.
  const closed = NIGHTS.findIndex((night) => !isOpen(progress, night));
  const journey = NIGHTS.map((night, i) => {
    const open = isOpen(progress, night);
    return card(night.id, open, `
      <img src="./lands/${night.land}.jpg" alt="" width="480" height="270" />
      <span class="card-text">
        <span class="card-name">${i + 1}. ${night.name}</span>
        <span class="${open || i === closed ? 'card-hint' : 'sr'}">${near(night.id) ?? (open ? (ahead(night.id) ?? night.hint) : `Earn a star in ${NIGHTS[i - 1]!.name} to come here.`)}</span>
        ${open ? best(night.id, progress[night.id], settings.level) : ''}
      </span>`);
  });
  const stars = totalStars(progress);
  const race = settings.level === 'daring';
  const distance = race ? saved.dawn : saved.distance;
  const goal = nextRank(distance, race);
  const wide = `
    <img src="./lands/endless.jpg" alt="" width="960" height="270" />
    <span class="card-text">
      <span class="card-name">${race ? DAWN_NAME : ENDLESS.name}</span>
      <span class="card-hint">${stars >= ENDLESS_STARS ? (distance && goal ? `${number.format(goal.metres / 1000)} km make you ${called(goal)}.` : race ? 'No hearts. Every present buys time.' : ENDLESS.hint) : `Earn ${ENDLESS_STARS} stars on the journey to open it.`}</span>
      ${distance ? `<span class="card-best"><span>${rankOf(distance, race)?.name ?? 'Longest flight'}</span><b>${number.format(distance)} m</b></span>` : ''}
    </span>`;
  const { night: flight, twist } = dailyFlight(today);
  const flown = daily?.day === today ? daily : null;
  // Whoever has flown today looks forward to the next one.
  const surprise = flown ? `Tomorrow: ${dailyFlight(dayAfter(today)).twist.name}` : `<b>${twist.name}</b>`;
  const streak = streakOn(daily, today);
  const dailyInner = `
    <img src="./lands/${flight.land}.jpg" alt="" width="480" height="270" />
    <span class="card-text">
      <span class="card-name">${flight.name}</span>
      <span class="card-hint">${stars ? surprise : `Earn a star in ${NIGHTS[0]!.name} to open it.`}</span>
      ${flown || streak ? `<span class="card-best">${flown ? rating(flown.rating) : ''}${streak ? `<span class="streak">${icons.flame}${streak} ${streak === 1 ? 'day' : 'days'}${flown?.beaten ? '<span class="sr"> in a row</span>' : ' in a row'}</span>` : ''}${flown?.beaten ? `<span class="wish-count">${icons.race}<span aria-hidden="true">${flown.beaten}/3</span><span class="sr">${flown.beaten} of 3 opponents beaten</span></span>` : ''}${flown ? `<b>${number.format(flown.score)}</b>` : ''}</span>` : ''}
    </span>`;
  const ofToday = card(flight.id, stars > 0, dailyInner, 'daily');
  return [...journey, stars ? ofToday.replace('</li>', `<button type="button" class="round" data-action="calendar" aria-label="Calendar: the flights of other days" ${focus === 'calendar' ? 'data-focus' : ''}>${icons.calendar}</button></li>`) : ofToday, card(ENDLESS.id, stars >= ENDLESS_STARS, wide, 'wide')].join('');
};

/** How far the journey has come: in stars, or in crowns for those who fly for them. */
export const total = (progress: Progress, level: Level): string => {
  const [icon, count, all, word] = level === 'daring' ? [icons.crown, totalCrowns(progress), NIGHTS.length, 'crowns'] : [icons.star, totalStars(progress), NIGHTS.length * 3, 'stars'];
  return `${icon}<b>${count}</b>/${all}<span class="sr">${word}</span>`;
};

/** The map. `focus`: `workshop` or `calendar` for somebody who comes back from there. */
export const map = (saved: Saved, today: string, here: string, focus: string): string => {
  const { nights: progress, settings } = saved;
  return `
    <section class="map" aria-labelledby="map-title">
      <header>
        <button type="button" class="round" data-action="title" aria-label="Back to the title">${icons.back}</button>
        <h2 id="map-title">The journey</h2>
        <button type="button" data-action="workshop" ${focus === 'workshop' ? 'data-focus' : ''}>${icons.sleigh}<span class="label">Workshop</span></button>
        <p class="stars-total">${total(progress, settings.level)}</p>
      </header>
      ${levels(settings)}
      <ol class="cards">${cards(saved, today, here, focus)}</ol>
    </section>`;
};

/** A window for every day of a month. `chosen`: the day that the player comes from, or today. Behind an open one there is the land of its flight. */
export const calendar = ({ windows, daily }: Saved, today: string, month: string, chosen: string): string => {
  const { before, after } = around(month, today);
  const days = daysOf(month);
  const focus = month === monthOf(chosen) ? chosen : '';
  const items = days.map((day, i) => {
    const date = `<b>${i + 1}</b>`;
    const place = i ? '' : ` style="grid-column-start:${startOf(month) + 1}"`;
    if (day > today || day < FIRST_DAY) return `<li${place}><div class="window is-later">${date}<span class="sr">No flight</span></div></li>`;
    const stars = starsOn(windows, day);
    const { night, twist } = dailyFlight(day);
    const state = stars === null ? 'still closed' : `${stars} of 3 stars`;
    return `<li${place}><button type="button" class="window ${stars === null ? 'is-closed' : 'is-open'}${day === today ? ' is-today' : ''}" data-action="fly" data-id="${day}" ${day === focus ? 'data-focus' : ''} aria-label="${dayName(day)}${day === today ? ', today' : ''}: ${twist.name}, ${state}">
      ${stars === null ? '' : `<img src="./lands/${night.land}.jpg" alt="" width="96" height="54" />`}${date}${stars ? `<span class="window-stars" aria-hidden="true">${icons.star.repeat(stars)}</span>` : ''}
    </button></li>`;
  });
  const open = days.filter((day) => starsOn(windows, day) !== null).length;
  const turn = (to: string | null, icon: string, label: string): string => `<button type="button" class="round" data-action="month" data-id="${to ?? ''}" aria-label="${label}" ${to ? '' : 'disabled'}>${icon}</button>`;
  return `
    <section class="panel calendar" aria-labelledby="panel-title">
      <header>
        <button type="button" class="round" data-action="map" aria-label="Back to the journey" ${focus ? '' : 'data-focus'}>${icons.back}</button>
        <h2 id="panel-title">Calendar</h2>
      </header>
      <p>A flight that you have missed still waits behind its window.</p>
      ${daily ? `<p class="small">${icons.flame} ${streakOn(daily, today)} ${streakOn(daily, today) === 1 ? 'day' : 'days'} in a row, longest ${longestOf(daily)}. Only today's flight counts.</p>` : ''}
      <div class="month">
        ${turn(before, icons.earlier, 'The month before')}
        <h3>${monthName(month)} ${month.slice(0, 4)} <small>${open} of ${days.length} open</small></h3>
        ${turn(after, icons.later, 'The month after')}
      </div>
      <p class="weekdays" aria-hidden="true">${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((day) => `<span>${day}</span>`).join('')}</p>
      <ol class="windows">${items.join('')}</ol>
    </section>`;
};
