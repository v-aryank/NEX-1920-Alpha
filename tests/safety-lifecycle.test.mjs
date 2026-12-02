import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDeviceDisarm, bindSafetyLifecycle } from '../src/features/controller/safetyLifecycle.mjs';

class EventTarget {
  listeners = new Map();
  addEventListener(type, listener) {
    const handlers = this.listeners.get(type) ?? new Set();
    handlers.add(listener);
    this.listeners.set(type, handlers);
  }
  removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener); }
  dispatch(type) { for (const listener of this.listeners.get(type) ?? []) listener(); }
}

test('device disarm clears app authorization, input axes, control lock, and drive timer', () => {
  const state = { armed: true, locked: false, throttle: 0.6, steering: -0.4, driveLoop: true };
  const disarmed = applyDeviceDisarm(state.armed, {
    clearAuthorization: () => { state.armed = false; },
    lockControls: () => { state.locked = true; },
    neutralizeInputs: () => { state.throttle = 0; state.steering = 0; },
    stopDriveLoop: () => { state.driveLoop = false; },
  });

  assert.equal(disarmed, true);
  assert.deepEqual(state, { armed: false, locked: true, throttle: 0, steering: 0, driveLoop: false });
  assert.equal(applyDeviceDisarm(state.armed, { clearAuthorization() { assert.fail('already disarmed'); } }), false);
});

test('hidden page immediately disarms locally and returning visible never resumes control', () => {
  const windowTarget = new EventTarget();
  const documentTarget = Object.assign(new EventTarget(), { hidden: false });
  let armed = true;
  let axes = { throttle: 0.4, steering: -0.25 };
  const events = [];
  const unbind = bindSafetyLifecycle({
    windowTarget,
    documentTarget,
    stop: reason => { events.push(reason); armed = false; axes = { throttle: 0, steering: 0 }; },
  });

  documentTarget.hidden = true;
  documentTarget.dispatch('visibilitychange');
  assert.equal(armed, false);
  assert.deepEqual(axes, { throttle: 0, steering: 0 });
  documentTarget.hidden = false;
  documentTarget.dispatch('visibilitychange');
  assert.equal(armed, false);
  assert.deepEqual(events, ['visibilitychange']);
  unbind();
});

test('pagehide requests local cleanup and lifecycle listeners are removed on cleanup', () => {
  const windowTarget = new EventTarget();
  const documentTarget = Object.assign(new EventTarget(), { hidden: false });
  let armed = true;
  let axes = { throttle: -0.3, steering: 0.2 };
  const events = [];
  const unbind = bindSafetyLifecycle({
    windowTarget,
    documentTarget,
    stop: reason => { events.push(reason); armed = false; axes = { throttle: 0, steering: 0 }; },
  });

  windowTarget.dispatch('pagehide');
  assert.equal(armed, false);
  assert.deepEqual(axes, { throttle: 0, steering: 0 });
  unbind();
  armed = true;
  axes = { throttle: 0.1, steering: 0.1 };
  windowTarget.dispatch('pagehide');
  assert.equal(armed, true);
  assert.deepEqual(axes, { throttle: 0.1, steering: 0.1 });
  assert.deepEqual(events, ['pagehide']);
});
