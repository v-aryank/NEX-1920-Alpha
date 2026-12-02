import test from 'node:test';
import assert from 'node:assert/strict';
import { constrainStick, positionFromPointer } from '../src/features/controller/joystick.mjs';
import { maySendDrive, startDriveFrameLoop } from '../src/features/controller/driveSession.mjs';

test('preserves joystick points inside the circular travel limit', () => {
  assert.deepEqual(constrainStick(0.4, -0.6), { x: 0.4, y: -0.6 });
});

test('clamps diagonal joystick points to the unit circle without changing direction', () => {
  const point = constrainStick(1, 1);
  assert.ok(Math.abs(Math.hypot(point.x, point.y) - 1) < 1e-12);
  assert.ok(point.x > 0 && point.y > 0);
  assert.ok(Math.abs(point.x - point.y) < 1e-12);
});

test('turns non-finite pointer values into neutral axes', () => {
  assert.deepEqual(constrainStick(Number.NaN, Number.POSITIVE_INFINITY), { x: 0, y: 0 });
});

test('pointer travel uses the responsive pad and knob dimensions and remains circular', () => {
  for (const [size, knob] of [[104, 40], [324, 48], [190, 52]]) {
    const bounds = { left: 17, top: 29, width: size, height: size };
    const center = positionFromPointer(17 + size / 2, 29 + size / 2, bounds, knob);
    const edge = positionFromPointer(17 + size, 29 + size / 2, bounds, knob);
    const corner = positionFromPointer(17 + size, 29, bounds, knob);
    assert.deepEqual(center, { x: 0, y: 0 });
    assert.ok(Math.abs(edge.x - 1) < 1e-12);
    assert.ok(Math.abs(Math.hypot(corner.x, corner.y) - 1) < 1e-12);
  }
});

test('drive frames require both a connected link and acknowledged arm', () => {
  assert.equal(maySendDrive(false, false), false);
  assert.equal(maySendDrive(false, true), false);
  assert.equal(maySendDrive(true, false), false);
  assert.equal(maySendDrive(true, true), true);
});

test('one drive loop sends the latest axes while authorized and stops immediately when disarmed', () => {
  let tick;
  let scheduledMs;
  const sent = [];
  let authorized = false;
  let command = { throttle: 0.2, steering: 0.1 };
  const timerId = startDriveFrameLoop((callback, ms) => { tick = callback; scheduledMs = ms; return 7; }, () => authorized, () => command, (throttle, steering) => sent.push({ throttle, steering }));
  assert.equal(timerId, 7);
  assert.equal(scheduledMs, 100);
  tick();
  assert.deepEqual(sent, []);
  authorized = true;
  tick();
  command = { throttle: -0.6, steering: 0.75 };
  tick();
  authorized = false;
  tick();
  assert.deepEqual(sent, [
    { throttle: 0.2, steering: 0.1 },
    { throttle: -0.6, steering: 0.75 },
  ]);
});
