import type { Action } from './ui/menus';

/** What is on the screen. */
export type State = 'title' | 'challenge' | 'arrival' | 'gift' | 'wrap' | 'map' | 'workshop' | 'stable' | 'tree' | 'calendar' | 'home' | 'gather' | 'turn' | 'duel' | 'flying' | 'paused' | 'camera' | 'ending' | 'result' | 'postcard';

export interface Place {
  /** A menu is open and the autopilot flies behind it. */
  idle?: true;
  /** The player's own tree is behind the menu, so nobody flies there. */
  tree?: true;
  /** It shows what belongs to a day, and has to change with it. */
  dated?: true;
  /** One step back, for Escape and the gamepad. */
  back?: Action;
}

/** A new state has to say all of this here, and nothing else in the game lists states by what they are. */
export const PLACES: Record<State, Place> = {
  title: { idle: true, dated: true },
  challenge: { idle: true, back: 'title' },
  arrival: { idle: true, back: 'title' },
  gift: { idle: true, back: 'title' },
  wrap: { idle: true, back: 'title' },
  gather: { idle: true, back: 'title' },
  map: { idle: true, dated: true, back: 'title' },
  workshop: { idle: true, back: 'map' },
  stable: { idle: true, back: 'map' },
  tree: { idle: true, tree: true, back: 'map' },
  home: { idle: true, tree: true, back: 'map' },
  calendar: { idle: true, dated: true, back: 'map' },
  // Before the first flight of an evening there is a scene behind it, afterwards the lit tree.
  turn: {},
  // Who has won a race of two, in front of the lit tree.
  duel: { back: 'gather' },
  flying: {},
  paused: { back: 'resume' },
  camera: { back: 'paused' },
  ending: {},
  result: { back: 'map' },
  postcard: { back: 'result' },
};
