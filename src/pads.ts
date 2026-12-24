let last = -1;

/**
 * The gamepad in the player's hands. Some devices report as a gamepad although nobody plays with them,
 * so the one where a button was pressed last counts, not the first of the list.
 */
export const activePad = (): Gamepad | undefined => {
  const pads = navigator.getGamepads?.() ?? [];
  const pressed = (pad: Gamepad | null | undefined): boolean => !!pad?.connected && pad.buttons.some((button) => button.pressed);
  if (!pressed(pads[last])) {
    const other = pads.findIndex(pressed);
    if (other >= 0) last = other;
  }
  if (pads[last]?.connected) return pads[last]!;
  const connected = pads.filter((pad) => pad?.connected) as Gamepad[];
  return connected.find(({ axes }) => axes.slice(0, 2).some((value) => Math.abs(value) > 0.5)) ?? connected[0];
};
