import { FEWEST_PLAYERS, MOST_PLAYERS, PLAYER_NAME, type Party, type Player } from '../../game/party';
import { HASTIEST, MATCH, type Duel } from '../../game/duel';
import { icons } from '../icons';
import { escape } from '../text';
import { RATING_STEPS } from '../../game/rating';
import { number, rating } from './parts';

/** One flight with the change of players. */
const FLIGHT_MINUTES = 1.6;

/** Who plays? `unfinished`: an evening that can go on. */
export const gather = (players: readonly (Player & { seat?: number })[], courses: number, unfinished: Party | null): string => {
  const rows = players.map(({ name, gentle }, i) => `
    <li>
      <input type="text" maxlength="${PLAYER_NAME}" autocomplete="off" data-player="${i}" value="${escape(name)}" placeholder="Player ${i + 1}" aria-label="Name of player ${i + 1}" />
      <button type="button" class="toggle" data-arrange="gentle" data-id="${i}" role="switch" aria-checked="${gentle}" aria-label="Gentle flight for player ${i + 1}">${icons.gentle}<i></i></button>
      ${players.length <= FEWEST_PLAYERS ? '' : `<button type="button" class="round" data-arrange="remove" data-id="${i}" aria-label="Remove player ${i + 1}">${icons.cross}</button>`}
    </li>`);
  // Every way to play begins with a press on it, so none of them looks like the only one.
  const way = (action: string, icon: string, name: string, text: string, isFirst = false): string => `<button type="button" class="two" data-action="${action}" ${isFirst ? 'data-focus' : ''}>${icon}<span>${name}<small>${text}</small></span></button>`;
  const isTwo = players.length === 2;
  return `
    <section class="panel gather evening" aria-labelledby="panel-title">
      <header>
        <button type="button" class="round" data-action="title" aria-label="Back to the title">${icons.back}</button>
        <h2 id="panel-title">Play together</h2>
      </header>
      ${unfinished ? `<button type="button" class="resume main-button" data-action="continue" data-focus>${icons.play} Go on: it is ${escape(players.find(({ seat }) => seat === unfinished.turn)?.name.trim() || unfinished.players[unfinished.turn]!.name)}'s turn</button>` : ''}
      ${unfinished && (players.length !== unfinished.players.length || players.some(({ seat }) => seat === undefined)) ? `<p class="small">That game goes on with its ${unfinished.players.length} players.</p>` : ''}
      <div class="who">
        <h3>Who plays?</h3>
        <ul class="players">${rows.join('')}</ul>
        <p class="small">${icons.gentle} For children: Santa throws.</p>
        <button type="button" data-arrange="add" ${players.length >= MOST_PLAYERS ? 'disabled' : ''}>Add a player</button>
      </div>
      <div class="how">
        <h3>${unfinished ? 'Or something new' : 'What do you play?'}</h3>
        ${way('duel', icons.race, 'Two sleighs side by side', isTwo ? 'A race, both at once. On one keyboard, with gamepads or on a tablet.' : 'A race of the first two, both at once.', !unfinished && isTwo)}
        ${way('duo', icons.star, 'Two sleighs, one goal', 'Side by side for the same valley. The golden chimneys need you both.')}
        ${way('party', icons.people, 'One after another', `You take turns on the same course, beside the ghost of the leader. About ${Math.ceil(players.length * courses * FLIGHT_MINUTES)} minutes.`, !unfinished && !isTwo)}
        <button type="button" class="courses" data-arrange="courses">Courses to fly: <b>${courses}</b></button>
        ${way('two', icons.sleigh, 'Two on one sleigh', 'One steers, the other throws. Five hearts, on the journey.')}
      </div>
    </section>`;
};

/** The first in the middle, the second on the left. */
const podium = (places: readonly { name: string; place: number }[]): string =>
  `<div class="podium" aria-hidden="true">${[places[1], places[0], places[2]].map((one) => (one ? `<div data-place="${one.place}">${one.place === 1 ? icons.star : ''}<span>${one.name}</span><b>${one.place}</b></div>` : '')).join('')}</div>`;

/** A race of two is over. `wins`: of the races of this match. */
export const duel = ({ racers, flights, winner, middles, night }: Duel, wins: readonly [number, number], colors: readonly [string, string]): string => {
  const name = (player: 0 | 1): string => escape(racers[player].name);
  const firsts = (player: 0 | 1): number => [...middles.values()].filter((who) => who === player).length;
  const order = (winner === 0 || winner === null ? [0, 1] : [1, 0]) as (0 | 1)[];
  const isOver = winner !== null && wins[winner] >= MATCH;
  return `
    <section class="panel party" role="dialog" aria-modal="true" aria-labelledby="panel-title">
      <p class="eyebrow">Side by side, ${night.name}</p>
      <h2 id="panel-title">${winner === null ? 'A draw!' : `${name(winner)} wins${isOver ? ' the match' : ''}!`}</h2>
      ${isOver ? podium(order.map((player, i) => ({ name: name(player), place: i + 1 }))) : ''}
      <ol class="standings" aria-label="Standings">${order.map((player, i) => `<li><i>${winner === null ? '' : `${i + 1}.`}</i><span><u class="own" style="--own: ${colors[player]}"></u>${name(player)}<small>${flights[player].delivered} presents, ${firsts(player)} golden</small></span><b>${number.format(flights[player].score)}</b></li>`).join('')}</ol>
      <p class="wins">Races won: ${name(0)} <strong>${wins[0]}</strong>, ${name(1)} <strong>${wins[1]}</strong>${isOver ? '' : '. Two wins make a match.'}</p>
      <div class="buttons">
        <button type="button" class="main-button" data-action="duel" data-focus>${icons.play} ${isOver ? 'A new match' : 'Next race'}</button>
        <button type="button" data-action="gather">Change the players</button>
        <button type="button" data-action="title">Finish</button>
      </div>
    </section>`;
};

/** Two have flown for the same valley. `furthest`: the highest number of a valley that anybody has lit up here. */
export const duo = ({ racers, flights, pair, night }: Duel, colors: readonly [string, string], furthest: number): string => {
  const valley = (night.haste ?? 0) + 1;
  const next = RATING_STEPS[pair.rating as 0 | 1 | 2];
  const more = next ? Math.ceil(next * pair.targets) - pair.delivered : 0;
  return `
    <section class="panel party" role="dialog" aria-modal="true" aria-labelledby="panel-title">
      <p class="eyebrow">Valley ${valley}, ${night.name}</p>
      <h2 id="panel-title">${['Dawn came too soon', 'The tree is glowing', 'A bright Christmas', 'Every window is singing'][pair.rating]!}</h2>
      ${rating(pair.rating)}
      <p>Together you delivered ${pair.delivered} of ${pair.targets} presents${pair.golds ? ` and found ${pair.shared} of ${pair.golds} golden chimneys` : ''}.${more ? ` ${more} more for ${pair.rating ? 'the next' : 'the first'} star.` : ''}</p>
      <p class="wins">${pair.rating === 3 && valley <= HASTIEST ? 'The next valley is faster.' : pair.rating ? 'Three stars lead to a faster valley.' : valley > 1 ? 'The next valley is a little slower.' : 'Try again: every present counts.'}${furthest > 1 ? ` Your furthest: valley <strong>${furthest}</strong>.` : ''}</p>
      <ul class="standings" aria-label="What each has delivered">${racers.map(({ name }, i) => `<li><i></i><span><u class="own" style="--own: ${colors[i]}"></u>${escape(name)}</span><b>${flights[i]!.delivered}</b></li>`).join('')}</ul>
      <div class="buttons">
        <button type="button" class="main-button" data-action="duo" data-focus>${icons.play} Next valley</button>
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
    const both = winners.map(name).join(' and ');
    // The evening is still there until somebody leaves the podium.
    const goOn = party.flown < players.length * nights.length;
    return `
      <section class="panel party" role="dialog" aria-modal="true" aria-labelledby="panel-title">
        <p class="eyebrow">Play together</p>
        <h2 id="panel-title">${winners.length ? `${both} ${winners.length > 1 ? 'win' : 'wins'}!` : 'Nobody has won yet'}</h2>
        ${winners.length ? '' : '<p>Not everybody has flown this course.</p>'}
        ${winners.length ? podium(standings.slice(0, 3).map(({ player, place }) => ({ name: name(player), place }))) : ''}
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
