import { openCount } from '../../game/calendar';
import { keepsakeName, keepsakes } from '../../game/keepsakes';
import { NIGHTS } from '../../game/nights';
import { SLEIGHS } from '../../game/sleighs';
import { TEAMS } from '../../game/teams';
import { WISH_COUNT } from '../../game/wishes';
import { currentSleigh, currentTeam, hasTeam, isUnlocked, totalCrowns, totalStars, totalWishes, totalWreaths } from '../../progress';
import type { Saved } from '../../store';
import { icons } from '../icons';
import { number } from './parts';

const tabs = (open: 'workshop' | 'stable' | 'tree'): string => `
  <div class="tabs">${([['workshop', 'Sleighs'], ['stable', 'Team'], ['tree', 'Tree']] as const)
    .map(([action, label]) => `<button type="button" data-action="${action}" ${action === open ? 'aria-current="true"' : ''}>${label}</button>`)
    .join('')}</div>`;

/** Santa's workshop. The sleigh itself is shown by the scene. */
export const workshop = ({ nights: progress, sleigh, windows }: Saved): string => {
  const count = openCount(windows);
  const current = currentSleigh(progress, sleigh, count);
  const items = SLEIGHS.map((look) => {
    const open = isUnlocked(progress, look, count);
    const swatch = `<i class="swatch" style="--body:${look.body};--dark:${look.dark};--trim:${look.trim};--dust:${look.dust}"></i>`;
    return open
      ? `<li><button type="button" class="sleigh" data-action="sleigh" data-id="${look.id}" aria-pressed="${look === current}" ${look === current ? 'data-focus' : ''}>${swatch}<span>${look.name}</span></button></li>`
      : `<li><button type="button" class="sleigh is-locked" data-action="sleigh" data-id="${look.id}">${swatch}<span>${look.name}<small>${look.wreaths ? `${icons.wreath}Wreaths of ${totalWreaths(progress)}/${look.wreaths} nights` : look.crowns ? `${icons.crown}${totalCrowns(progress)}/${look.crowns} crowns` : look.windows ? `${icons.calendar}${count}/${look.windows} windows` : `${icons.star}${totalStars(progress)}/${look.stars} stars`}</small></span></button></li>`;
  });
  return `
    <section class="panel" aria-labelledby="panel-title">
      <header>
        <button type="button" class="round" data-action="map" aria-label="Back to the journey">${icons.back}</button>
        <h2 id="panel-title">Santa's workshop</h2>
      </header>
      ${tabs('workshop')}
      <p aria-live="polite" data-needs>${totalStars(progress) === NIGHTS.length * 3 ? `You have all ${NIGHTS.length * 3} stars. Santa is proud of you!` : `You have ${totalStars(progress)} of ${NIGHTS.length * 3} stars. More stars bring more sleighs.`}</p>
      <ul class="sleighs">${items.join('')}</ul>
    </section>`;
};

/** The animals that pull the sleigh. */
export const stable = ({ nights: progress, team }: Saved): string => {
  const current = currentTeam(progress, team);
  const items = TEAMS.map((item) => {
    const swatch = `<i class="swatch swatch-${item.id}"></i>`;
    return hasTeam(progress, item)
      ? `<li><button type="button" class="sleigh" data-action="team" data-id="${item.id}" aria-pressed="${item === current}" ${item === current ? 'data-focus' : ''}>${swatch}<span>${item.name}</span></button></li>`
      : `<li><button type="button" class="sleigh is-locked" data-action="team" data-id="${item.id}">${swatch}<span>${item.name}<small>${icons.letter}${totalWishes(progress)}/${item.wishes} wishes</small></span></button></li>`;
  });
  return `
    <section class="panel" aria-labelledby="panel-title">
      <header>
        <button type="button" class="round" data-action="map" aria-label="Back to the journey">${icons.back}</button>
        <h2 id="panel-title">Santa's workshop</h2>
      </header>
      ${tabs('stable')}
      <p aria-live="polite" data-needs>${totalWishes(progress) === WISH_COUNT ? `You have granted all ${WISH_COUNT} wishes. No child was forgotten!` : `You have granted ${totalWishes(progress)} of ${WISH_COUNT} wishes. The map shows which nights still have letters.`}</p>
      <ul class="sleighs">${items.join('')}</ul>
    </section>`;
};

/** What the player has brought home. The tree itself is shown by the scene. */
export const tree = ({ nights: progress, logbook }: Saved): string => {
  const pieces = keepsakes(progress);
  const items = NIGHTS.map(({ id, name, land }) => {
    const piece = pieces.find((item) => item.id === id);
    return `<li><div class="sleigh ${piece ? 'is-hung' : 'is-locked'}"><img class="swatch" src="./lands/${land}.jpg" alt="" width="48" height="48" /><span>${piece ? keepsakeName(id) : 'Still missing'}<small>${piece?.golden ? `${icons.crown}<span class="sr">In a golden ring, </span>` : ''}${name}</small></span></div></li>`;
  });
  return `
    <section class="panel" aria-labelledby="panel-title">
      <header>
        <button type="button" class="round" data-action="map" aria-label="Back to the journey" data-focus>${icons.back}</button>
        <h2 id="panel-title">Santa's workshop</h2>
      </header>
      ${tabs('tree')}
      <p>${pieces.length === NIGHTS.length ? 'A keepsake from every night! Now the whole tree shines.' : `You have ${pieces.length} of ${NIGHTS.length} keepsakes.`} <span class="rule">Every night with a star gives your tree one, and more light. A crown adds a golden ring.</span></p>
      ${logbook.flights ? `<p class="logbook">In your logbook: <b>${number.format(logbook.presents)}</b> presents, <b>${number.format(Math.round(logbook.metres / 1000))} km</b></p>` : ''}
      <ul class="sleighs" tabindex="0" aria-label="Keepsakes">${items.join('')}</ul>
      ${Object.keys(progress).length ? `<div class="buttons carry"><button type="button" data-action="carry">Take your journey to another device</button></div><p class="link" aria-live="polite"></p>` : ''}
    </section>`;
};
