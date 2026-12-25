import { FEWEST_PLAYERS, MOST_PLAYERS, PLAYER_NAME, type Party, type Player } from '../../game/party';
import type { Duel } from '../../game/duel';
import { icons } from '../icons';
import { escape } from '../text';
import { number } from './parts';

/** One flight with the change of players. */
const FLIGHT_MINUTES = 1.6;

/** Who plays? `unfinished`: an evening that can go on. */
export const gather = (players: readonly (Player & { seat?: number })[], courses: number, unfinished: Party | null): string => {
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
      <button type="button" class="two" data-action="duel">${icons.race}<span>Two sleighs side by side<small>Both at once, for the first two names below. On one keyboard, with gamepads or on a tablet.</small></span></button>
      <h3>Or one after another</h3>
      <p>You take turns on the same course, each beside the ghost of the leader.</p>
      ${unfinished ? `<button type="button" class="resume main-button" data-action="continue" data-focus>${icons.play} Go on: it is ${escape(players.find(({ seat }) => seat === unfinished.turn)?.name.trim() || unfinished.players[unfinished.turn]!.name)}'s turn</button>` : ''}
      ${unfinished && (players.length !== unfinished.players.length || players.some(({ seat }) => seat === undefined)) ? `<p class="small">That game goes on with its ${unfinished.players.length} players.</p>` : ''}
      <ul class="players">${rows.join('')}</ul>
      <p class="small">${icons.gentle} Gentle flight for children: five hearts, and Santa throws.</p>
      <div class="card-choices">
        <button type="button" data-arrange="add" ${players.length >= MOST_PLAYERS ? 'disabled' : ''}>Add a player</button>
        <button type="button" data-arrange="courses">Courses to fly: <b>${courses}</b></button>
        <span class="small">About ${Math.ceil(players.length * courses * FLIGHT_MINUTES)} minutes</span>
      </div>
      <div class="buttons"><button type="button" ${unfinished ? '' : 'class="main-button" data-focus'} data-action="party">${unfinished ? 'Begin a new game' : `${icons.play} Begin`}</button></div>
    </section>`;
};

/** A race of two is over. `wins`: of all races of these two. */
export const duel = ({ racers, flights, winner, middles, night }: Duel, wins: readonly [number, number]): string => {
  const name = (player: 0 | 1): string => escape(racers[player].name);
  const firsts = (player: 0 | 1): number => [...middles.values()].filter((who) => who === player).length;
  const order = (winner === 0 || winner === null ? [0, 1] : [1, 0]) as (0 | 1)[];
  return `
    <section class="panel party" role="dialog" aria-modal="true" aria-labelledby="panel-title">
      <p class="eyebrow">Side by side, ${night.name}</p>
      <h2 id="panel-title">${winner === null ? 'A draw!' : `${name(winner)} wins!`}</h2>
      <ol class="standings" aria-label="Standings">${order.map((player, i) => `<li><i>${winner === null ? '' : `${i + 1}.`}</i><span>${name(player)}<small>${flights[player].delivered} presents, ${firsts(player)} golden</small></span><b>${number.format(flights[player].score)}</b></li>`).join('')}</ol>
      ${wins[0] + wins[1] > 1 ? `<p class="wins">Races won: ${name(0)} <strong>${wins[0]}</strong>, ${name(1)} <strong>${wins[1]}</strong></p>` : ''}
      <div class="buttons">
        <button type="button" class="main-button" data-action="duel" data-focus>${icons.play} Once more</button>
        <button type="button" data-action="gather">Change the players</button>
        <button type="button" data-action="title">Finish</button>
      </div>
    </section>`;
};

/** Between two flights of an evening together, and at its end. */
export const turn = (party: Party): string => {
  const { players, last, standings, over, winners, nights } = party;
  const name = (player: number): string => escape(players[player]!.name);
  const points = (value: number): string => number.format(value);
  const list = `<ol class="standings" aria-label="Standings">${standings
    .map(({ player, place, points: sum }) => `<li class="${last?.player === player ? 'is-last' : ''}"><i>${party.hasFlown(player) && (party.isFair || !over) ? `${place}.` : ''}</i><span>${name(player)}</span><b>${party.hasFlown(player) ? points(sum) : '–'}</b></li>`)
    .join('')}</ol>`;
  if (over) {
    // The first in the middle, the second on the left.
    const podium = [1, 0, 2].flatMap((i) => standings[i] ?? []);
    const both = winners.map(name).join(' and ');
    // The evening is still there until somebody leaves the podium.
    const goOn = party.flown < players.length * nights.length;
    return `
      <section class="panel party" role="dialog" aria-modal="true" aria-labelledby="panel-title">
        <p class="eyebrow">Play together</p>
        <h2 id="panel-title">${winners.length ? `${both} ${winners.length > 1 ? 'win' : 'wins'}!` : 'Nobody has won yet'}</h2>
        ${winners.length ? '' : '<p>Not everybody has flown this course.</p>'}
        ${winners.length ? `<div class="podium" aria-hidden="true">${podium.map(({ player, place }) => `<div data-place="${place}">${place === 1 ? icons.star : ''}<span>${name(player)}</span><b>${place}</b></div>`).join('')}</div>` : ''}
        ${list}
        ${party.cut ? '<p>The last course does not count, because not everybody has flown it.</p>' : ''}
        <div class="buttons">
          ${goOn ? `<button type="button" class="main-button" data-action="continue" data-focus>${icons.play} Go on after all</button>` : `<button type="button" class="main-button" data-action="party" data-focus>${icons.play} Once more</button>`}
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
        ${last ? '<button type="button" data-action="end-party">End the game</button>' : '<button type="button" data-action="gather">Change the players</button>'}
      </div>
    </section>`;
};
