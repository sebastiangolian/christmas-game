let last = -1;

/** Those with a button pressed at least once: somebody holds them. */
const held = new Set<number>();

const isPressed = (pad: Gamepad | null | undefined): boolean => !!pad?.connected && pad.buttons.some((button) => button.pressed);

/** All connected gamepads, by their number. */
export const allPads = (): [number, Gamepad][] =>
  [...(navigator.getGamepads?.() ?? [])].flatMap((pad, i) => (pad?.connected ? [[i, pad] as [number, Gamepad]] : []));

/**
 * The gamepads of everybody who plays: one steers, another throws.
 * Before the first press nobody knows whose it is, so then it is the likeliest one.
 */
export const heldPads = (): Gamepad[] => {
  const pads = allPads();
  for (const [i, pad] of pads) if (isPressed(pad)) held.add(i);
  const players = pads.filter(([i]) => held.has(i)).map(([, pad]) => pad);
  const likeliest = players.length ? undefined : activePad();
  return likeliest ? [likeliest] : players;
};

/**
 * The gamepad in the player's hands. Some devices report as a gamepad although nobody plays with them,
 * so the one where a button was pressed last counts, not the first of the list.
 */
export const activePad = (): Gamepad | undefined => {
  const pads = navigator.getGamepads?.() ?? [];
  if (!isPressed(pads[last])) {
    const other = pads.findIndex(isPressed);
    if (other >= 0) last = other;
  }
  if (pads[last]?.connected) return pads[last]!;
  const connected = pads.filter((pad) => pad?.connected) as Gamepad[];
  return connected.find(({ axes }) => axes.slice(0, 2).some((value) => Math.abs(value) > 0.5)) ?? connected[0];
};

/** Shakes the gamepads in the players' hands, where the browser and the device can do it. */
export const rumble = (duration: number, strong: number, weak: number): void => {
  for (const { vibrationActuator } of heldPads()) {
    // Not every browser that knows gamepads knows this.
    const motor = vibrationActuator as GamepadHapticActuator | null | undefined;
    motor?.playEffect?.('dual-rumble', { duration, strongMagnitude: strong, weakMagnitude: weak }).catch(() => undefined);
  }
};
