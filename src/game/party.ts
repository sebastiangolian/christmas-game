import { Random } from '../core/random';
import { NIGHTS, type Night } from './nights';
import type { Trace } from './trace';

export const MOST_PLAYERS = 6;
export const FEWEST_PLAYERS = 2;
/** Longest name of a player; it has to fit beside the points. */
export const PLAYER_NAME = 14;

export interface Player {
  name: string;
  /** Flies with five hearts, and Santa throws. Big and small people can play together. */
  gentle: boolean;
}

export interface Standing {
  /** Number of the player in the order of turns. */
  player: number;
  /** 1 for the leader. Equal points share a place. */
  place: number;
  points: number;
}

/** Courses for one evening, from easy to hard. Nobody has flown them before, not even the owner of the game. */
export const partyNights = (open: readonly Night[], count: number, seed: number): Night[] => {
  const random = Random.for(seed, 61);
  // The meeting with the giant belongs to the journey. Without a journey there are still three lands to visit.
  const lands = NIGHTS.filter((night, i) => night.giantAt === undefined && (i < 3 || open.includes(night)));
  const chosen = new Set<Night>();
  while (chosen.size < Math.min(count, lands.length)) chosen.add(lands[random.int(0, lands.length - 1)]!);
  return lands.filter((night) => chosen.has(night)).map(({ ending: _, ...night }) => ({ ...night, id: 'party', seed: random.int(1, 1e6), length: 1800 }));
};

/** An evening with several players and one sleigh: everybody flies every course, one after another. */
export class Party {
  /** Points by turn. */
  private readonly points: number[] = [];
  /** The best flight over the course that is flown now, to fly against. */
  leader: { player: number; trace: Trace } | null = null;

  constructor(
    readonly players: readonly Player[],
    readonly nights: readonly Night[],
  ) {}

  /** Flights so far. */
  get flown(): number {
    return this.points.length;
  }

  get over(): boolean {
    return this.flown >= this.players.length * this.nights.length;
  }

  /** Number of the course that is next, or the last one. */
  get round(): number {
    return Math.min(this.nights.length - 1, Math.floor(this.flown / this.players.length));
  }

  get night(): Night {
    return this.nights[this.round]!;
  }

  /** Whose turn it is. */
  get turn(): number {
    return this.flown % this.players.length;
  }

  land(trace: Trace): void {
    const player = this.turn;
    this.points.push(trace.total);
    if (this.turn === 0) this.leader = null;
    else if (!this.leader || trace.total > this.leader.trace.total) this.leader = { player, trace };
  }

  /** Points of the flight that has just ended, and who flew it. */
  get last(): { player: number; points: number } | null {
    return this.flown ? { player: (this.flown - 1) % this.players.length, points: this.points.at(-1)! } : null;
  }

  get standings(): Standing[] {
    const totals = this.players.map((_, player) => ({ player, points: this.points.reduce((sum, points, i) => sum + (i % this.players.length === player ? points : 0), 0) }));
    return totals
      .map(({ player, points }) => ({ player, points, place: 1 + totals.filter((other) => other.points > points).length }))
      .sort((a, b) => a.place - b.place || a.player - b.player);
  }

  /** Everybody on the first place. */
  get winners(): number[] {
    return this.standings.filter(({ place }) => place === 1).map(({ player }) => player);
  }
}
