import { clamp } from './core/math';
import { HALF_WIDTH, MAX_Y, MIN_Y } from './game/course';
import type { Controls } from './game/flight';
import { allPads, heldPads } from './pads';

const KEYS: Record<string, 'left' | 'right' | 'up' | 'down' | 'throw'> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'throw', Enter: 'throw',
};

const TAP_TIME = 220;
/** Beside another finger that rests, a tap may be slower: it is no pause in a drag. */
const SLOW_TAP = 600;
const TAP_MOVE = 14;
/** A throwing finger that slips so far wants to steer, when the steering one has not moved for some milliseconds. */
const SLIP = 40;
const HOLD = 400;
/** Whoever steers with the arrows presses one at least so often. */
const ARROWS_REST = 5000;

interface Finger {
  x: number;
  y: number;
  start: { x: number; y: number };
  at: number;
  /** How far it has been from where it began. */
  way: number;
  /** When it steered last. */
  last: number;
  /** It has thrown already, or it was there before the flight. */
  done: boolean;
}

/** A, B, X or the right trigger. */
const isThrowing = ({ buttons }: Gamepad): boolean => [0, 1, 2, 7].some((index) => buttons[index]?.pressed);

/** Anything but the two in the middle, which stop the flight, and the one of the system. */
const isPressing = ({ buttons }: Gamepad): boolean => buttons.some(({ pressed }, index) => pressed && index !== 8 && index !== 9 && index !== 16);

/** Keys that never throw, not even when all others do. */
const KEEPS = /^(Escape|Tab|F\d+|(Shift|Control|Alt|Meta)(Left|Right)|CapsLock)$/;

export type Device = 'keys' | 'mouse' | 'touch' | 'pad';

/** Turns keys, mouse, fingers and gamepads into controls for the flight. */
export class Input {
  /** What the player used last. */
  device: Device = window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
  /** Two on one sleigh: whoever throws takes nothing from the one who steers. */
  private pair = false;
  /** Santa steers: whatever is pressed throws. */
  private single = false;
  /** On this flight of a pair the arrow keys steer, so the mouse only throws. */
  private arrows = false;
  private arrowAt = 0;
  /** What was pressed last, whatever for. */
  private pressed: Device | null = null;
  private readonly held = new Set<string>();
  private wantsThrow = false;
  private goal: { x: number; y: number } | null = null;
  /** Where to fly while nobody steers. */
  private guide: (() => { x: number; y: number } | null) | null = null;
  private readonly fingers = new Map<number, Finger>();
  /** The finger that steers: where it began, and where the sleigh was then. */
  private drag: { id: number; x: number; y: number; from: { x: number; y: number } } | null = null;
  /** Gamepads whose throwing button is down since the last look. */
  private readonly padsThrowing = new Set<number>();

  constructor(
    private readonly surface: HTMLElement,
    /** Where the sleigh is, so a finger moves it from its place. */
    private readonly position: () => { x: number; y: number },
    private readonly onPause: () => void,
    /** What a tap asks for: somebody who knows where to fly from then on. Without anybody it throws. */
    private readonly onTap: (x: number, y: number) => (() => { x: number; y: number } | null) | null = () => null,
  ) {
    // Also before the flight: the first words to a player are about what is in the hands.
    window.addEventListener('pointerdown', ({ pointerType }) => this.use(pointerType === 'mouse' ? 'mouse' : 'touch'), { capture: true });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', () => this.held.clear());
    surface.addEventListener('pointerdown', this.onDown);
    surface.addEventListener('pointermove', this.onMove);
    surface.addEventListener('pointerup', this.onUp);
    surface.addEventListener('pointercancel', this.onUp);
    surface.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  /** The keys and the mouse belong to the flight. */
  private get playing(): boolean {
    return this.surface.dataset.active === 'true';
  }

  /** Something was pressed. During the flight of a pair that says nothing about who steers. */
  use(device: Device): void {
    this.pressed = device;
    if (!this.pair) this.device = device;
  }

  /** A new flight. */
  begin(pair: boolean, single = false): void {
    [this.pair, this.single] = [pair, single];
    this.arrows = false;
    if (this.pressed) this.device = this.pressed;
    this.reset();
  }

  /** Forgets everything pressed, for the start of a flight or after a pause. */
  reset(): void {
    this.held.clear();
    this.goal = null;
    this.guide = null;
    this.drag = null;
    this.fingers.clear();
    this.wantsThrow = false;
    // The press that started the flight is not a throw.
    for (const [i, pad] of allPads()) if (isThrowing(pad)) this.padsThrowing.add(i);
  }

  throwNow(): void {
    this.wantsThrow = true;
  }

  /** Controls for this frame. A throw is handed out once. */
  read(): Controls {
    const pad = this.readPad();
    const throwing = this.wantsThrow || pad.throwing;
    this.wantsThrow = false;
    const on = (action: string): number => Number([...this.held].some((code) => KEYS[code] === action));
    const x = on('right') - on('left') + pad.x;
    const y = on('up') - on('down') + pad.y;
    if (x || y) this.goal = this.guide = null;
    if (this.guide) this.goal = this.guide();
    return { x: clamp(x, -1, 1), y: clamp(y, -1, 1), goal: this.goal, throwing };
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    // Letters in a text field are letters.
    if (event.target instanceof HTMLInputElement && event.code !== 'Escape') return;
    // Together with Ctrl or Cmd the keys belong to the browser.
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (this.single && this.playing && !KEEPS.test(event.code)) {
      this.use('keys');
      event.preventDefault();
      if (!event.repeat) this.wantsThrow = true;
      return;
    }
    if (event.code === 'Escape' || event.code === 'KeyP') {
      if (!event.repeat) this.onPause();
      return;
    }
    const action = KEYS[event.code];
    if (!action) return;
    this.use('keys');
    // Menus keep the usual meaning of the keys.
    if (!this.playing) return;
    event.preventDefault();
    if (action === 'throw') {
      if (!event.repeat) this.wantsThrow = true;
      // Somebody throws with the keys. Unless the arrows are in use, the mouse is free to steer.
      if (event.timeStamp - this.arrowAt > ARROWS_REST) this.arrows = false;
    } else {
      if (this.pair) [this.arrows, this.arrowAt, this.device] = [true, event.timeStamp, 'keys'];
      this.held.add(event.code);
    }
  };

  private readonly onKeyUp = ({ code }: KeyboardEvent): void => {
    this.held.delete(code);
    // A Mac does not tell about keys that are let go while Cmd is down. Those still held repeat soon.
    if (code.startsWith('Meta')) this.held.clear();
  };

  private readonly onDown = (event: PointerEvent): void => {
    // At once: a small finger stays down for long.
    if (this.single) {
      this.wantsThrow = true;
      return;
    }
    if (event.pointerType === 'mouse') {
      // The mouse steers: the other one throws.
      if (this.pair && !this.arrows && this.device === 'mouse') return;
      this.wantsThrow = true;
      return;
    }
    this.device = 'touch';
    this.surface.setPointerCapture(event.pointerId);
    const steering = this.steering();
    const finger: Finger = { x: event.clientX, y: event.clientY, start: { x: event.clientX, y: event.clientY }, at: event.timeStamp, way: 0, last: event.timeStamp, done: false };
    this.fingers.set(event.pointerId, finger);
    // A thumb that only rests at the edge does not steer: the new finger does.
    if (!steering || (steering.way < TAP_MOVE && event.timeStamp - steering.at > TAP_TIME)) return this.steer(event.pointerId, finger);
    // A second finger anywhere throws.
    this.wantsThrow = true;
    finger.done = true;
  };

  /** The finger that steers, if there is one. */
  private steering(): Finger | undefined {
    return this.drag ? this.fingers.get(this.drag.id) : undefined;
  }

  /** From here on this finger steers, from where the sleigh is. */
  private steer(id: number, { x, y }: Pick<Finger, 'x' | 'y'>): void {
    this.drag = { id, x, y, from: { ...this.position() } };
  }

  private readonly onMove = (event: PointerEvent): void => {
    const { clientWidth: width, clientHeight: height } = this.surface;
    if (event.pointerType === 'mouse') {
      if (Math.abs(event.movementX) + Math.abs(event.movementY) === 0) return;
      if (this.pair && this.arrows) return;
      this.device = 'mouse';
      const x = (event.clientX / width) * 2 - 1;
      const y = 1 - (event.clientY / height) * 2;
      this.goal = {
        x: clamp(x * HALF_WIDTH * 1.35, -HALF_WIDTH, HALF_WIDTH),
        y: clamp((MIN_Y + MAX_Y) / 2 + y * (MAX_Y - MIN_Y) * 0.8, MIN_Y, MAX_Y),
      };
      return;
    }
    let finger = this.fingers.get(event.pointerId);
    if (!finger) {
      // The finger was down all through a pause. A pen in the air moves too, but presses nothing.
      if (event.buttons === 0) return;
      finger = { x: event.clientX, y: event.clientY, start: { x: event.clientX, y: event.clientY }, at: event.timeStamp, way: TAP_MOVE, last: event.timeStamp, done: true };
      this.fingers.set(event.pointerId, finger);
    }
    // Whoever takes over begins where the finger was a moment ago, so the sleigh does not jump.
    const before = { x: finger.x, y: finger.y };
    [finger.x, finger.y] = [event.clientX, event.clientY];
    const steering = this.steering();
    if (finger !== steering) {
      const way = Math.hypot(event.clientX - finger.start.x, event.clientY - finger.start.y);
      // The finger that moves steers, but a throw that slips takes nothing away from somebody who holds still for a moment.
      const taken = steering && steering.way >= TAP_MOVE && (way < SLIP || event.timeStamp - steering.last < HOLD);
      if (taken || Math.max(way, finger.way) < TAP_MOVE) return;
      this.steer(event.pointerId, before);
    }
    finger.way = Math.max(finger.way, Math.hypot(event.clientX - finger.start.x, event.clientY - finger.start.y));
    finger.last = event.timeStamp;
    const drag = this.drag!;
    // A finger that trembles during a tap does not steer yet.
    if (this.guide && finger.way < TAP_MOVE) return;
    this.guide = null;
    // About a third of the short side of the screen crosses the valley.
    const reach = (HALF_WIDTH * 2) / (Math.min(width, height) * 0.62);
    const x = drag.from.x + (event.clientX - drag.x) * reach;
    const y = drag.from.y - (event.clientY - drag.y) * reach * 0.75;
    this.goal = { x: clamp(x, -HALF_WIDTH, HALF_WIDTH), y: clamp(y, MIN_Y, MAX_Y) };
    // A finger that went too far has nothing to take back: the way back counts at once.
    drag.from.x += this.goal.x - x;
    drag.from.y += this.goal.y - y;
  };

  private readonly onUp = (event: PointerEvent): void => {
    const finger = this.fingers.get(event.pointerId);
    if (!finger) return;
    this.fingers.delete(event.pointerId);
    if (this.drag?.id === event.pointerId) this.drag = null;
    if (event.type === 'pointercancel' || finger.done || event.timeStamp - finger.at >= (this.fingers.size ? SLOW_TAP : TAP_TIME) || finger.way >= TAP_MOVE) return;
    this.guide = this.onTap(event.clientX, event.clientY);
    if (!this.guide) this.wantsThrow = true;
  };

  private readPad(): { x: number; y: number; throwing: boolean } {
    let throwing = false;
    // Before the others: this press may be the first that tells of a second player.
    for (const [i, pad] of allPads()) {
      const down = this.single ? isPressing(pad) : isThrowing(pad);
      if (down && !this.padsThrowing.has(i)) throwing = true;
      if (down) this.padsThrowing.add(i);
      else this.padsThrowing.delete(i);
    }
    let x = 0;
    let y = 0;
    for (const { axes, buttons } of heldPads()) {
      const stick = (value = 0): number => (Math.abs(value) < 0.18 ? 0 : value);
      const pressed = (index: number): number => Number(buttons[index]?.pressed ?? false);
      x += stick(axes[0]) + pressed(15) - pressed(14);
      y += -stick(axes[1]) + pressed(12) - pressed(13);
    }
    // The other one of a pair may only throw with it.
    if (x || y || (throwing && !this.pair)) this.device = 'pad';
    return { x, y, throwing };
  }
}
