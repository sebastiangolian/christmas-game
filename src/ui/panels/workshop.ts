import { openCount } from '../../game/calendar';
import { keepsakeName, keepsakes } from '../../game/keepsakes';
import { NIGHTS } from '../../game/nights';
import { SLEIGHS } from '../../game/sleighs';
import { TEAMS } from '../../game/teams';
import { WISH_COUNT } from '../../game/wishes';
import { collected, currentSleigh, currentTeam, hasTeam, isUnlocked, stillOpen, suggested, totalBeaten, totalCrowns, totalStars, totalWishes, totalWreaths, type Progress, type Triumph } from '../../progress';
import type { Saved } from '../../store';
import { icons } from '../icons';
import type { Action } from '../menus';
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
      : `<li><button type="button" class="sleigh is-locked" data-action="sleigh" data-id="${look.id}">${swatch}<span>${look.name}<small>${look.wreaths ? `${icons.wreath}Wreaths of ${totalWreaths(progress)}/${look.wreaths} nights` : look.crowns ? `${icons.crown}${totalCrowns(progress)}/${look.crowns} crowns` : look.rivals ? `${icons.race}${totalBeaten(progress)}/${look.rivals} beaten` : look.windows ? `${icons.calendar}${count}/${look.windows} windows` : `${icons.star}${totalStars(progress)}/${look.stars} stars`}</small></span></button></li>`;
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
      : `<li><button type="button" class="sleigh is-locked" data-action="team" data-id="${item.id}">${swatch}<span>${item.name}<small>${icons.letter}${totalWishes(progress)}/${item.wishes} letters</small></span></button></li>`;
  });
  return `
    <section class="panel" aria-labelledby="panel-title">
      <header>
        <button type="button" class="round" data-action="map" aria-label="Back to the journey">${icons.back}</button>
        <h2 id="panel-title">Santa's workshop</h2>
      </header>
      ${tabs('stable')}
      <p aria-live="polite" data-needs>${totalWishes(progress) === WISH_COUNT ? `You have answered all ${WISH_COUNT} letters. No child was forgotten!` : `You have answered ${totalWishes(progress)} of ${WISH_COUNT} letters. The map shows which nights still have some.`}</p>
      <ul class="sleighs">${items.join('')}</ul>
    </section>`;
};

const TALLY = [['stars', 'star', 'Stars', 'Stars'], ['wishes', 'letter', 'Letters', 'Letters'], ['wreaths', 'wreath', 'Wreaths', 'Nights with every wreath'], ['crowns', 'crown', 'Crowns', 'Crowns'], ['rivals', 'race', 'Races', 'Opponents beaten']] as const;

/** How much of everything the player has. */
const tallies = (progress: Progress, named = false): string => {
  const all = collected(progress);
  return `<p class="tallies">${TALLY.map(([key, icon, name, label]) => `<span class="${all[key][0] === all[key][1] ? 'is-full' : ''}">${icons[icon]}<span class="sr">${label}: </span><b>${all[key][0]}</b>/${all[key][1]}${named ? `<small aria-hidden="true">${name}</small>` : ''}</span>`).join('')}</p>`;
};

const WORDS: Record<Triumph, { title: string; text: string }> = {
  stars: { title: 'Every star is yours!', text: 'Ten nights, and behind every window somebody is unwrapping a present. Thank you, from Santa and the whole team!' },
  crowns: { title: 'Ten crowns!', text: 'Nobody has ever flown like this. Even the Snow Giant takes off his hat.' },
  rivals: { title: 'You have beaten them all!', text: 'Elf Pim, Mrs. Claus and even the North Wind wait at the finish and clap. On every night of the journey you were faster at every chimney.' },
  wishes: { title: 'No letter is left!', text: 'Thirty children have asked, and thirty wishes have come true. Santa puts his feet up.' },
  everything: { title: 'You have done it all!', text: 'Every star, every letter, every wreath, every crown, and nobody left to beat. The sleigh is yours whenever you want it: there is a new flight every day, and a night without an end.' },
};

/** The end of the journey, or of a large part of it, beside the player's own tree. */
export const triumph = ({ nights: progress, logbook }: Saved, kind: Triumph, flown: string | null): string => {
  const { title, text } = WORDS[kind];
  const open = stillOpen(progress, flown);
  const nameOf = (id: string): string => NIGHTS.find((night) => night.id === id)!.name;
  const brave = NIGHTS.find(({ id }) => !progress[id]?.crown);
  const starless = totalStars(progress) < NIGHTS.length * 3 ? suggested(progress, 'classic', flown) : null;
  const button = (action: Action, id: string, icon: string, label: string): string => `<button type="button" class="main-button" data-action="${action}" data-id="${id}" data-focus>${icon} ${label}</button>`;
  const next = starless ? button('usual', starless, icons.star, `More stars in ${nameOf(starless)}`)
    : open ? button('usual', open.id, open.letters ? icons.letter : icons.wreath, `${open.letters ? 'Letters from' : 'Wreaths of'} ${nameOf(open.id)}`)
    : brave ? button('dare', brave.id, icons.crown, 'A daring flight') : '';
  return `
    <section class="panel triumph" role="dialog" aria-modal="true" aria-labelledby="panel-title">
      <p class="eyebrow">Home again</p>
      <h2 id="panel-title">${title}</h2>
      <p>${text}</p>
      <dl class="numbers">
        <div><dt>Flights</dt><dd>${number.format(logbook.flights)}</dd></div>
        <div><dt>Presents</dt><dd>${number.format(logbook.presents)}</dd></div>
        <div><dt>Kilometres</dt><dd>${number.format(Math.round(logbook.metres / 1000))}</dd></div>
      </dl>
      ${tallies(progress, true)}
      <div class="buttons">${next}<button type="button" ${next ? '' : 'class="main-button" data-focus'} data-action="map">Journey</button></div>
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
      ${logbook.flights ? `<p class="logbook">In your logbook: <b>${number.format(logbook.presents)}</b> presents, <b>${number.format(Math.round(logbook.metres / 1000))} km</b>${logbook.friends ? `, and <b>${number.format(logbook.friends)}</b> happy ${logbook.friends === 1 ? 'snowman' : 'snowmen'} at your tree` : ''}</p>` : ''}
      ${pieces.length ? tallies(progress) : ''}
      <ul class="sleighs" tabindex="0" aria-label="Keepsakes">${items.join('')}</ul>
      ${Object.keys(progress).length ? `<div class="buttons carry"><button type="button" data-action="carry">Take your journey to another device</button></div><p class="link" aria-live="polite"></p>` : ''}
    </section>`;
};
