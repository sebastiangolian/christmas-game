import { beforeEach, expect, it, vi } from 'vitest';
import { HALF_WIDTH } from '../src/game/course';
import { LANE } from '../src/game/duel';
import { DuelInput } from '../src/duelInput';
import { activePad } from '../src/pads';

type Handler = (event: unknown) => void;
interface Pad { connected: boolean; axes: number[]; buttons: { pressed: boolean }[] }

let pads: (Pad | null)[] = [];
const pad = (x = 0): Pad => ({ connected: true, axes: [x, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) });

const setup = () => {
  const scene: Record<string, Handler> = {};
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }), addEventListener: () => undefined });
  const surface = { clientWidth: 1000, clientHeight: 600, addEventListener: (type: string, handler: Handler) => (scene[type] = handler) };
  const places = [{ x: -6, y: 14 }, { x: 6, y: 14 }];
  const input = new DuelInput(surface as unknown as HTMLElement, (player) => places[player]!, () => true);
  const finger = (type: 'down' | 'move' | 'up', pointerId: number, clientX: number, buttons = 1) =>
    scene[`pointer${type}`]!({ type: `pointer${type}`, pointerType: 'touch', pointerId, clientX, clientY: 300, buttons, timeStamp: 0 });
  const steer = () => input.read().map(({ x }) => x);
  return { input, finger, steer };
};

beforeEach(() => {
  vi.stubGlobal('navigator', { getGamepads: () => pads });
  // Whoever held a gamepad in the last test has gone.
  pads = [];
  activePad();
});

it('a finger never asks for more than the own half, so the way back counts at once', () => {
  const { input, finger } = setup();
  finger('down', 1, 800);
  finger('move', 1, 300);
  expect(input.read()[1].goal!.x).toBeCloseTo(LANE);
  finger('move', 1, 340);
  expect(input.read()[1].goal!.x).toBeGreaterThan(LANE + 2);
  finger('down', 2, 200);
  finger('move', 2, 700);
  expect(input.read()[0].goal!.x).toBeCloseTo(-LANE);
  finger('move', 2, -900);
  expect(input.read()[0].goal!.x).toBeCloseTo(-HALF_WIDTH);
});

it('a finger that stays down through a pause steers on, and throws nothing when it leaves', () => {
  const { input, finger } = setup();
  finger('down', 1, 800);
  finger('move', 1, 850);
  input.reset();
  // A pen in the air presses nothing.
  finger('move', 7, 200, 0);
  finger('move', 1, 852);
  finger('move', 1, 900);
  const [first, second] = input.read();
  expect(first.goal).toBeNull();
  expect(second.goal!.x).toBeGreaterThan(7);
  // Another one on the same half takes nothing away.
  finger('move', 9, 600);
  finger('move', 9, 900);
  expect(input.read()[1].goal).toEqual(second.goal);
  finger('up', 1, 900);
  expect(input.read()[1].throwing).toBe(false);
});

it('one gamepad belongs to the second player, and that is said once it was used', () => {
  const { input, steer } = setup();
  pads = [pad()];
  input.begin();
  expect(input.hands).toEqual(['keys', 'keys']);
  pads[0]!.axes[0] = 1;
  expect(steer()).toEqual([0, 1]);
  expect(input.hands).toEqual(['keys', 'pad']);
  expect([input.isUsed(0), input.isUsed(1)]).toEqual([true, false]);
  // It is still in the hands when the next race begins.
  input.hands[1] = 'keys';
  input.begin();
  expect(input.hands).toEqual(['keys', 'pad']);
});

it('a gamepad that goes away does not change what the other one steers', () => {
  const { input, steer } = setup();
  pads = [pad(), pad()];
  input.begin();
  expect(steer()).toEqual([0, 0]);
  pads = [null, pad(-1)];
  expect(steer()).toEqual([0, -1]);
  // It comes back, with another number.
  pads = [null, pad(), pad()];
  steer();
  pads[2]!.axes[0] = 1;
  expect(steer()).toEqual([1, 0]);
});

it('a device that only reports as a gamepad steers nobody', () => {
  const { input, steer } = setup();
  pads = [pad(1), pad()];
  input.begin();
  expect(steer()).toEqual([0, 0]);
  pads[1]!.axes[0] = -1;
  expect(steer()).toEqual([0, -1]);
  expect(input.hands).toEqual(['keys', 'pad']);
});
