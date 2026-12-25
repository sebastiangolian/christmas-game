import { Random } from '../core/random';
import { NIGHTS, RHYTHMS, rhythmFor, type Night } from './nights';
import { Trace } from './trace';

export const MOST_PLAYERS = 6;
export const FEWEST_PLAYERS = 2;
/** Longest name of a player; it has to fit beside the points. */
export const PLAYER_NAME = 14;

export interface Player {
  name: string;
  /** Flies with five hearts, and Santa throws. Big and small people can play together. */
  gentle: boolean;
}

/** An evening that was interrupted, for example because the phone needed the memory. */
export interface SavedParty {
  players: Player[];
  /** Land and seed of every course, and by which rules it was made: an evening that began before a change ends over the same houses. */
  courses: [land: string, seed: number, made?: Made][];
  points: number[];
  leader: { player: number; trace: string } | null;
}

export interface Standing {
  /** Number of the player in the order of turns. */
  player: number;
  /** 1 for the leader. Equal points share a place. */
  place: number;
  points: number;
}

/** 0: even all the way. 1: with a rhythm, and the gallop was another one. 2: with curtains. 3: with the countdown on New Year's Eve. 4: with something in the middle of the way. 5: with jellies and buoys. */
type Made = 0 | 1 | 2 | 3 | 4 | 5;
const FIRST_GALLOP = [0.6, 1.2, 0.6, 1.6];

/** A course over a land for one evening. */
export const partyNight = ({ ending: _, edition: __, ...night }: Night, seed: number, made: Made = 5): Night => {
  const rhythm = made ? rhythmFor(seed, night.land) : undefined;
  return { ...night, rhythm: made === 1 && rhythm === RHYTHMS.gallop ? FIRST_GALLOP : rhythm, curtains: made >= 2 ? night.curtains : undefined, blockers: made >= 4 ? night.blockers : undefined, drifting: made >= 4 ? night.drifting : undefined, feasts: made >= 4 ? night.feasts : undefined, jellies: made >= 5 ? night.jellies : undefined, buoys: made >= 5 ? night.buoys : undefined, countdown: made >= 3 ? night.countdown : undefined, id: 'party', seed, length: 1800 };
};

/** Courses for one evening, from easy to hard. Nobody has flown them before, not even the owner of the game. */
export const partyNights = (open: readonly Night[], count: number, seed: number): Night[] => {
  const random = Random.for(seed, 61);
  // The meeting with the giant belongs to the journey. Without a journey there are still three lands to visit.
  const lands = NIGHTS.filter((night, i) => night.giantAt === undefined && (i < 3 || open.includes(night)));
  const chosen = new Set<Night>();
  while (chosen.size < Math.min(count, lands.length)) chosen.add(lands[random.int(0, lands.length - 1)]!);
  return lands.filter((night) => chosen.has(night)).map((night) => partyNight(night, random.int(1, 1e6)));
};

/** An evening with several players and one sleigh: everybody flies every course, one after another. */
export class Party {
  /** Points by turn. */
  private points: number[] = [];
  private stopped = false;
  /** The best flight over the course that is flown now, to fly against. */
  leader: { player: number; trace: Trace } | null = null;

  constructor(
    public players: readonly Player[],
    readonly nights: readonly Night[],
    private readonly made: Made = 5,
  ) {}

  /** Flights so far. */
  get flown(): number {
    return this.points.length;
  }

  get over(): boolean {
    return this.stopped || this.flown >= this.players.length * this.nights.length;
  }

  /** Names and gentle flights may change during an evening, the number of players may not: they fly in turns. `seat`: which player it is about. */
  rename(changes: readonly (Player & { seat?: number })[]): void {
    this.players = this.players.map((player, i) => {
      const change = changes.find(({ seat }) => seat === i);
      return change ? { name: change.name || player.name, gentle: change.gentle } : player;
    });
  }

  /** Ends the evening now. */
  stop(): void {
    this.stopped = true;
  }

  /** Whether a player has had a turn. */
  hasFlown(player: number): boolean {
    return player < this.flown;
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

  /** Flights that count. When an evening stops in the middle of a course, nobody wins by having flown one more. */
  private get counted(): number {
    const whole = this.flown - (this.flown % this.players.length);
    return this.stopped && whole ? whole : this.flown;
  }

  /** Everybody has flown one course at least. Before that nobody can have won. */
  get isFair(): boolean {
    return this.flown >= this.players.length;
  }

  /** The last course was stopped before everybody had flown it, so it does not count. */
  get cut(): boolean {
    return this.counted < this.flown;
  }

  /** Points of the flight that has just ended, and who flew it. */
  get last(): { player: number; points: number } | null {
    return this.flown ? { player: (this.flown - 1) % this.players.length, points: this.points.at(-1)! } : null;
  }

  get standings(): Standing[] {
    const counted = this.points.slice(0, this.counted);
    const totals = this.players.map((_, player) => ({ player, points: counted.reduce((sum, points, i) => sum + (i % this.players.length === player ? points : 0), 0) }));
    return totals
      .map(({ player, points }) => ({ player, points, place: 1 + totals.filter((other) => other.points > points).length }))
      .sort((a, b) => a.place - b.place || a.player - b.player);
  }

  /** Everybody on the first place. */
  get winners(): number[] {
    return !this.isFair ? [] : this.standings.filter(({ place }) => place === 1).map(({ player }) => player);
  }

  toSaved(): SavedParty {
    return {
      players: this.players.map((player) => ({ ...player })), courses: this.nights.map(({ land, seed }) => [land, seed, this.made]), points: [...this.points],
      leader: this.leader && { player: this.leader.player, trace: this.leader.trace.toString() },
    };
  }

  /** The evening as it was, or nothing when a part of it makes no sense or it is over. */
  static read(data: unknown): Party | null {
    const { players, courses, points, leader } = (data ?? {}) as Record<keyof SavedParty, unknown>;
    if (!Array.isArray(players) || !Array.isArray(courses) || !Array.isArray(points)) return null;
    if (players.length < FEWEST_PLAYERS || players.length > MOST_PLAYERS || !courses.length || courses.length > 3) return null;
    if (!points.every((value) => Number.isFinite(value) && value >= 0)) return null;
    // Evenings that began long ago have the sign only on some of their courses.
    const signs = courses.map((course: unknown) => (Array.isArray(course) ? (course as unknown[])[2] : undefined));
    const made = ([1, 2, 3, 4, 5] as const).find((known) => signs.includes(known)) ?? 0;
    const nights = courses.flatMap((course: unknown) => {
      const [land, seed] = Array.isArray(course) ? (course as unknown[]) : [];
      const night = NIGHTS.find((item) => item.land === land && item.giantAt === undefined);
      return night && Number.isInteger(seed) ? [partyNight(night, seed as number, made)] : [];
    });
    if (nights.length !== courses.length) return null;
    const party = new Party(players.map((player: Partial<Player> | null, i) => ({ name: (typeof player?.name === 'string' && player.name.slice(0, PLAYER_NAME)) || `Player ${i + 1}`, gentle: player?.gentle === true })), nights, made);
    party.points = [...points];
    if (party.over || !party.flown) return null;
    const { player, trace } = (leader ?? {}) as { player?: unknown; trace?: unknown };
    const flown = Trace.read(trace);
    if (party.turn > 0 && flown && Number.isInteger(player) && (player as number) >= 0 && (player as number) < party.turn) party.leader = { player: player as number, trace: flown };
    return party;
  }
}
