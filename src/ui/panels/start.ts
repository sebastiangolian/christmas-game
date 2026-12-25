import type { Level } from '../../game/flight';
import type { Night } from '../../game/nights';
import type { Settings } from '../../store';
import { icons } from '../icons';
import { escape } from '../text';
import { number, switches } from './parts';

export const title = (settings: Settings): string => {
  return `
    <main class="title">
      <p class="eyebrow">Christmas Eve, one hour before dawn</p>
      <h1><span>Starlight</span> <span>Sleigh</span></h1>
      <p class="lead">Fly low, line up the ring and drop every present down its chimney.</p>
      <button type="button" class="main-button" data-action="play" data-focus>${icons.play} Start flying</button>
      <button type="button" data-action="gather">${icons.people} Play together</button>
      ${switches(settings)}
    </main>`;
};

/** A friend has sent a flight. */
export const challenge = (night: Night, { name, score, level }: { name: string; score: number; level: Level }): string => {
  const who = escape(name);
  const course = night.id === 'daily' ? `a daily flight: ${night.hint}` : `${night.name}.`;
  return `
    <section class="panel challenge" role="dialog" aria-modal="true" aria-labelledby="panel-title">
      <p class="eyebrow">Starlight Sleigh</p>
      <h2 id="panel-title">${who ? `${who} challenges you!` : 'A friend challenges you!'}</h2>
      <img src="./lands/${night.land}.jpg" alt="" width="480" height="270" />
      <p class="challenge-score"><b>${number.format(score)}</b> points</p>
      <p>The course is ${course} The other sleigh flies beside you, made of light. Drop more presents down the chimneys and beat it!</p>
      ${level === 'gentle' ? '<p>A gentle flight: five hearts, and Santa throws the presents by himself.</p>' : level === 'daring' ? '<p>A daring flight: two hearts, and faster than any other.</p>' : ''}
      <div class="buttons">
        <button type="button" class="main-button" data-action="accept" data-focus>${icons.play} Take off</button>
        <button type="button" data-action="title">Not now</button>
      </div>
    </section>`;
};
