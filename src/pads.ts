let last = -1;

/** Somebody holds them: a button was pressed, or a stick has left its rest. */
const held = new Set<number>();
/** Seen with the stick at rest. A device that only reports as a gamepad often stands at its end for good. */
const rested = new Set<number>();

const isPressed = (pad: Gamepad | null | undefined): boolean => !!pad?.connected && pad.buttons.some((button) => button.pressed);

/** All connected gamepads, by their number. Looks at who holds one, so it has to be asked in every frame. */
export const allPads = (): [number, Gamepad][] => {
  const pads = navigator.getGamepads?.() ?? [];
  return [...pads, ...Array<null>(Math.max(0, 4 - pads.length)).fill(null)].flatMap((pad, i): [number, Gamepad][] => {
    if (!pad?.connected) {
      held.delete(i);
      rested.delete(i);
      return [];
    }
    const push = Math.max(...pad.axes.slice(0, 2).map(Math.abs));
    if (push < 0.3) rested.add(i);
    if (isPressed(pad) || (push > 0.5 && rested.has(i))) held.add(i);
    return [[i, pad]];
  });
};

/** Without those that only report as a gamepad. The ones that somebody holds come first. */
export const realPads = (): { index: number; pad: Gamepad; isHeld: boolean }[] =>
  allPads().filter(([i]) => held.has(i) || rested.has(i)).map(([index, pad]) => ({ index, pad, isHeld: held.has(index) })).sort((a, b) => Number(b.isHeld) - Number(a.isHeld));

/**
 * The gamepads of everybody who plays: one steers, another throws.
 * Before the first press nobody knows whose it is, so then it is the likeliest one.
 */
export const heldPads = (): Gamepad[] => {
  const pads = allPads();
  const players = pads.filter(([i]) => held.has(i)).map(([, pad]) => pad);
  const likeliest = players.length ? undefined : activePad();
  return likeliest ? [likeliest] : players;
};

/**
 * The gamepad in the player's hands. Some devices report as a gamepad although nobody plays with them,
 * so the one where a button was pressed last counts, not the first of the list.
 */
export const activePad = (): Gamepad | undefined => {
  // Also in the menus somebody is watched who has only a stick in the hand.
  allPads();
  const pads = navigator.getGamepads?.() ?? [];
  if (!isPressed(pads[last])) {
    const other = pads.findIndex(isPressed);
    if (other >= 0) last = other;
  }
  if (pads[last]?.connected) return pads[last]!;
  const connected = pads.filter((pad) => pad?.connected) as Gamepad[];
  return connected.find(({ axes }) => axes.slice(0, 2).some((value) => Math.abs(value) > 0.5)) ?? connected[0];
};

/** Shakes the gamepads in the players' hands, or only one of them, where the browser and the device can do it. */
export const rumble = (duration: number, strong: number, weak: number, pads = heldPads()): void => {
  for (const { vibrationActuator } of pads) {
    // Not every browser that knows gamepads knows this.
    const motor = vibrationActuator as GamepadHapticActuator | null | undefined;
    motor?.playEffect?.('dual-rumble', { duration, strongMagnitude: strong, weakMagnitude: weak }).catch(() => undefined);
  }
};
