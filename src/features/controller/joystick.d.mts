export type StickPosition = { x: number; y: number };
export function constrainStick(x: number, y: number): StickPosition;
export function positionFromPointer(clientX: number, clientY: number, bounds: { left: number; top: number; width: number; height: number }, knobDiameter: number): StickPosition;
