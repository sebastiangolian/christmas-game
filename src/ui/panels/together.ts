import { FEWEST_PLAYERS, MOST_PLAYERS, PLAYER_NAME, type Party, type Player } from '../../game/party';
import { icons } from '../icons';
import { escape } from '../text';
import { number } from './parts';

/** Who plays? `unfinished`: an evening that can go on. */
export const gather = (players: readonly Player[], courses: number, unfinished: Party | null): string => {
  const rows = players.map(({ name, gentle }, i) => `
    <li>
      <input type="text" maxlength="${PLAYER_NAME}" autocomplete="off" data-player="${i}" value="${escape(name)}" placeholder="Player ${i + 1}" aria-label="Name of player ${i + 1}" />
      <button type="button" class="toggle" data-arrange="gentle" data-id="${i}" role="switch" aria-checked="${gentle}" aria-label="Gentle flight for player ${i + 1}">${icons.gentle}<i></i></button>
      <button type="button" class="round" data-arrange="remove" data-id="${i}" aria-label="Remove player ${i + 1}" ${players.length <= FEWEST_PLAYERS ? 'disabled' : ''}>${icons.cross}</button>
    </li>`);
  return `
    <section class="panel gather" aria-labelledby="panel-title">
      <header>
        <button type="button" class="round" data-action="title" aria-label="Back to the title">${icons.back}</button>
        <h2 id="panel-title">Play together</h2>
      </header>
      <button type="button" class="two" data-action="two">${icons.sleigh}<span>Two on one sleigh<small>One steers, the other throws. Five hearts, on the journey.</small></span></button>
      <h3>Or one after another</h3>
      <p>You take turns on the same course, each beside the ghost of the leader.</p>
      ${unfinished ? `<button type="button" class="resume main-button" data-action="continue" data-focus>${icons.play} Go on: it is ${escape(unfinished.players[unfinished.turn]!.name)}'s turn</button>` : ''}
      <ul class="players">${rows.join('')}</ul>
      <p class="small">${icons.gentle} Gentle flight for children: five hearts, and Santa throws.</p>
      <div class="card-choices">
        <button type="button" data-arrange="add" ${players.length >= MOST_PLAYERS ? 'disabled' : ''}>Add a player</button>
        <button type="button" data-arrange="courses">Courses to fly: <b>${courses}</b></button>
      </div>
      <div class="buttons"><button type="button" ${unfinished ? '' : 'class="main-button" data-focus'} data-action="party">${unfinished ? 'Begin a new game' : `${icons.play} Begin`}</button></div>
    </section>`;
};

/** Between two flights of an evening together, and at its end. */
export const turn = (party: Party): string => {
  const { players, last, standings, over, winners, nights } = party;
  const name = (player: number): string => escape(players[player]!.name);
  const points = (value: number): string => number.format(value);
  const list = `<ol class="standings" aria-label="Standings">${standings
    .map(({ player, place, points: sum }) => `<li class="${last?.player === player ? 'is-last' : ''}"><i>${party.hasFlown(player) ? `${place}.` : ''}</i><span>${name(player)}</span><b>${party.hasFlown(player) ? points(sum) : '–'}</b></li>`)
    .join('')}</ol>`;
  if (over) {
    // The first in the middle, the second on the left.
    const podium = [1, 0, 2].flatMap((i) => standings[i] ?? []);
    const both = winners.map(name).join(' and ');
    return `
      <section class="panel party" role="dialog" aria-modal="true" aria-labelledby="panel-title">
        <p class="eyebrow">Play together</p>
        <h2 id="panel-title">${both} ${winners.length > 1 ? 'win' : 'wins'}!</h2>
        <div class="podium" aria-hidden="true">${podium.map(({ player, place }) => `<div data-place="${place}">${place === 1 ? icons.star : ''}<span>${name(player)}</span><b>${place}</b></div>`).join('')}</div>
        ${list}
        ${party.cut ? '<p>The last course does not count, because not everybody has flown it.</p>' : ''}
        <div class="buttons">
          <button type="button" class="main-button" data-action="party" data-focus>${icons.play} Once more</button>
          <button type="button" data-action="end-party">Finish</button>
        </div>
      </section>`;
  }
  const next = name(party.turn);
  const fresh = party.turn === 0;
  // The points are still about the course before.
  const shown = last && fresh ? party.round - 1 : party.round;
  return `
    <section class="panel party" role="dialog" aria-modal="true" aria-labelledby="panel-title">
      <p class="eyebrow">${nights.length > 1 ? `Course ${shown + 1} of ${nights.length}: ` : ''}${nights[shown]!.name}</p>
      <h2 id="panel-title">${last ? `${name(last.player)}: ${points(last.points)} points` : `${next} begins`}</h2>
      ${last ? list : `<p>${party.night.hint}</p>`}
      <p>${last ? `Now pass it on to <strong>${next}</strong>. ${fresh ? `The next course is ${party.night.name}.` : party.leader ? `${name(party.leader.player)} leads here with ${points(party.leader.trace.total)}.` : ''}` : 'Nobody has flown this course before.'}</p>
      <div class="buttons">
        <button type="button" class="main-button" data-action="ready" data-focus>${icons.play} ${next} is ready</button>
        <button type="button" data-action="end-party">End the game</button>
      </div>
    </section>`;
};
