import { clamp } from './core/math';
import { HALF_WIDTH, MAX_Y, MIN_Y } from './game/course';
import { LANE } from './game/duel';
import type { Controls } from './game/flight';
import { allPads, realPads } from './pads';

type Key = 'left' | 'right' | 'up' | 'down' | 'throw';

/** Two people on one keyboard: the left hand side and the right hand side. */
const KEYS: readonly [Record<string, Key>, Record<string, Key>] = [
  { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', Space: 'throw' },
  { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'throw', NumpadEnter: 'throw', ShiftRight: 'throw', Slash: 'throw' },
];

const TAP_TIME = 260;
const TAP_MOVE = 14;

interface Finger {
  player: 0 | 1;
  x: number;
  y: number;
  from: { x: number; y: number };
  at: number;
  moved: boolean;
}

export type Hands = 'keys' | 'pad' | 'touch';

/** What two people want at the same time: with the two sides of the keyboard, a gamepad each, or a half of the screen each. */
export class DuelInput {
  /** What each of them has used last. */
  readonly hands: [Hands, Hands];
  private readonly held = new Set<string>();
  private readonly wantsThrow: [boolean, boolean] = [false, false];
  private readonly goals: [{ x: number; y: number } | null, { x: number; y: number } | null] = [null, null];
  private readonly fingers = new Map<number, Finger>();
  private readonly padsThrowing = new Set<number>();
  /** The number of the gamepad that belongs to a player, for a whole race. */
  private readonly pads: [number | null, number | null] = [null, null];

  constructor(
    private readonly surface: HTMLElement,
    /** Where the sleigh of a player is seen. */
    private readonly place: (player: 0 | 1) => { x: number; y: number },
    /** A race of two is on. */
    private readonly isPlaying: () => boolean,
  ) {
    const first: Hands = window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
    this.hands = [first, first];
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', ({ code }) => {
      this.held.delete(code);
      if (code.startsWith('Meta')) this.held.clear();
    });
    window.addEventListener('blur', () => this.held.clear());
    surface.addEventListener('pointerdown', this.onDown);
    surface.addEventListener('pointermove', this.onMove);
    for (const type of ['pointerup', 'pointercancel'] as const) surface.addEventListener(type, this.onUp);
  }

  /** A new race: who has which gamepad? */
  begin(): void {
    this.pads.fill(null);
    const pads = realPads().slice(0, 2);
    // With one gamepad it belongs to the second player, and the first one keeps the keyboard.
    if (pads.length === 1) this.pads[1] = pads[0]!.index;
    else pads.sort((a, b) => a.index - b.index).forEach(({ index }, player) => (this.pads[player] = index));
    for (const player of [0, 1] as const) if (pads.some(({ index, isHeld }) => isHeld && index === this.pads[player])) this.hands[player] = 'pad';
    this.reset();
  }

  /** The gamepad in the hands of a player. */
  padOf(player: 0 | 1): Gamepad | undefined {
    return allPads().find(([index]) => index === this.pads[player])?.[1];
  }

  /** Somebody steers with this gamepad. */
  isUsed(index: number): boolean {
    return this.pads.some((own, player) => own === index && this.hands[player] === 'pad');
  }

  /** One that is new, or that has come back with another number, belongs to whoever has none. */
  private handOut(): void {
    const connected = allPads().map(([index]) => index);
    for (const { index } of realPads()) {
      if (this.pads.includes(index)) continue;
      const free = ([1, 0] as const).find((player) => this.pads[player] === null || !connected.includes(this.pads[player]));
      if (free !== undefined) this.pads[free] = index;
    }
  }

  /** Forgets everything pressed, for the start of a race or after a pause. */
  reset(): void {
    this.held.clear();
    this.fingers.clear();
    this.goals.fill(null);
    this.wantsThrow.fill(false);
    for (const [i, pad] of allPads()) if (isThrowing(pad)) this.padsThrowing.add(i);
  }

  /** What both want now, as they see it. A throw is handed out once. */
  read(): [Controls, Controls] {
    this.handOut();
    return ([0, 1] as const).map((player) => {
      const on = (key: Key): number => Number([...this.held].some((code) => KEYS[player][code] === key));
      let [x, y, throwing] = [on('right') - on('left'), on('up') - on('down'), this.wantsThrow[player]];
      this.wantsThrow[player] = false;
      const own = this.padOf(player);
      if (own) {
        const [i, { axes, buttons }] = [this.pads[player]!, own];
        const stick = (value = 0): number => (Math.abs(value) < 0.18 ? 0 : value);
        const pressed = (index: number): number => Number(buttons[index]?.pressed ?? false);
        const [px, py] = [stick(axes[0]) + pressed(15) - pressed(14), -stick(axes[1]) + pressed(12) - pressed(13)];
        const down = isThrowing(own);
        if (down && !this.padsThrowing.has(i)) throwing = true;
        if (down) this.padsThrowing.add(i);
        else this.padsThrowing.delete(i);
        if (px || py || down) this.hands[player] = 'pad';
        [x, y] = [x + px, y + py];
      }
      if (x || y) this.goals[player] = null;
      return { x: clamp(x, -1, 1), y: clamp(y, -1, 1), goal: this.goals[player], throwing };
    }) as [Controls, Controls];
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (!this.isPlaying() || event.metaKey || event.ctrlKey || event.altKey) return;
    const player = KEYS.findIndex((keys) => event.code in keys) as -1 | 0 | 1;
    if (player < 0) return;
    event.preventDefault();
    this.hands[player as 0 | 1] = 'keys';
    if (KEYS[player as 0 | 1][event.code] !== 'throw') this.held.add(event.code);
    else if (!event.repeat) this.wantsThrow[player as 0 | 1] = true;
  };

  private readonly onDown = ({ pointerType, pointerId, clientX: x, clientY: y, timeStamp }: PointerEvent): void => {
    if (!this.isPlaying() || pointerType === 'mouse') return;
    const player = x < this.surface.clientWidth / 2 ? 0 : 1;
    this.hands[player] = 'touch';
    // A second finger on the same half throws.
    if ([...this.fingers.values()].some((finger) => finger.player === player)) this.wantsThrow[player] = true;
    else this.fingers.set(pointerId, { player, x, y, from: { ...this.place(player) }, at: timeStamp, moved: false });
  };

  private readonly onMove = ({ pointerType, pointerId, buttons, clientX, clientY, timeStamp }: PointerEvent): void => {
    let finger = this.fingers.get(pointerId);
    if (!finger) {
      // It was down all through a pause or before the race. A pen in the air moves too, but presses nothing.
      if (!this.isPlaying() || pointerType === 'mouse' || buttons === 0) return;
      const player = clientX < this.surface.clientWidth / 2 ? 0 : 1;
      if ([...this.fingers.values()].some((other) => other.player === player)) return;
      this.hands[player] = 'touch';
      finger = { player, x: clientX, y: clientY, from: { ...this.place(player) }, at: timeStamp, moved: true };
      this.fingers.set(pointerId, finger);
    }
    const [dx, dy] = [clientX - finger.x, clientY - finger.y];
    if (!finger.moved && Math.hypot(dx, dy) < TAP_MOVE) return;
    finger.moved = true;
    // About a third of the short side of the screen crosses the own half.
    const reach = HALF_WIDTH / (Math.min(this.surface.clientWidth, this.surface.clientHeight) * 0.36);
    const wanted = { x: finger.from.x + dx * reach, y: finger.from.y - dy * reach };
    // Not further than the sleigh can go: the middle ends the own half.
    const x = finger.player ? clamp(wanted.x, LANE, HALF_WIDTH) : clamp(wanted.x, -HALF_WIDTH, -LANE);
    const goal = { x, y: clamp(wanted.y, MIN_Y, MAX_Y) };
    // A finger that went too far has nothing to take back.
    finger.from.x += goal.x - wanted.x;
    finger.from.y += goal.y - wanted.y;
    this.goals[finger.player] = goal;
  };

  private readonly onUp = ({ type, pointerId, timeStamp }: PointerEvent): void => {
    const finger = this.fingers.get(pointerId);
    this.fingers.delete(pointerId);
    if (finger && type === 'pointerup' && !finger.moved && timeStamp - finger.at < TAP_TIME) this.wantsThrow[finger.player] = true;
  };
}

/** A, B, X or the right trigger. */
const isThrowing = ({ buttons }: Gamepad): boolean => [0, 1, 2, 7].some((index) => buttons[index]?.pressed);
