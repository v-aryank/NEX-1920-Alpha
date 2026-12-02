/** Clamp normalized joystick axes to a unit circle, preserving direction. */
export function constrainStick(x, y) {
  let safeX = Number.isFinite(x) ? x : 0;
  let safeY = Number.isFinite(y) ? y : 0;
  const length = Math.hypot(safeX, safeY);
  if (length > 1) {
    safeX /= length;
    safeY /= length;
  }
  return { x: safeX, y: safeY };
}

/** Convert viewport pointer coordinates into a responsive, knob-safe circular stick position. */
export function positionFromPointer(clientX, clientY, bounds, knobDiameter) {
  const radius = Math.max(1, Math.min(bounds.width, bounds.height) / 2 - knobDiameter / 2 - 2);
  return constrainStick(
    (clientX - bounds.left - bounds.width / 2) / radius,
    (bounds.top + bounds.height / 2 - clientY) / radius,
  );
}
