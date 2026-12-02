import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocketAdapter } from '../src/adapters/communication/WebSocketAdapter.ts';

class MockWebSocket {
  static OPEN = 1;
  static latest;
  readyState = 0;
  sent = [];
  onopen;
  onclose;
  onerror;
  onmessage;
  constructor(url) { this.url = url; MockWebSocket.latest = this; }
  send(text) { this.sent.push(JSON.parse(text)); }
  open() { this.readyState = MockWebSocket.OPEN; this.onopen?.(); }
  receive(message) { this.onmessage?.({ data: JSON.stringify(message) }); }
  close() { this.readyState = 3; this.onclose?.(); }
}

globalThis.WebSocket = MockWebSocket;
globalThis.window = { setTimeout, clearTimeout };

async function connect(adapter = new WebSocketAdapter()) {
  const pending = adapter.connect('ws://robot.local:81');
  const socket = MockWebSocket.latest;
  socket.open();
  const hello = socket.sent.at(-1);
  socket.receive({ version: 1, type: 'acknowledge', action: 'hello', sequence: hello.sequence });
  await pending;
  return { adapter, socket };
}

test('adapter suppresses preview and disarmed drive frames until matching arm acknowledgement', async () => {
  const { adapter, socket } = await connect();
  adapter.sendDrive(0.6, -0.2);
  assert.equal(socket.sent.some(message => message.type === 'drive'), false);

  const armPending = adapter.arm();
  const arm = socket.sent.at(-1);
  assert.equal(arm.type, 'arm');
  adapter.sendDrive(0.6, -0.2);
  assert.equal(socket.sent.some(message => message.type === 'drive'), false);
  socket.receive({ version: 1, type: 'acknowledge', action: 'arm', sequence: arm.sequence + 1 });
  adapter.sendDrive(0.6, -0.2);
  assert.equal(socket.sent.some(message => message.type === 'drive'), false);
  socket.receive({ version: 1, type: 'acknowledge', action: 'arm', sequence: arm.sequence });
  await armPending;

  adapter.sendDrive(0.6, -0.2);
  assert.deepEqual(socket.sent.at(-1), { version: 1, type: 'drive', sequence: arm.sequence + 1, throttle: 0.6, steering: -0.2 });
});

test('STOP, disarm telemetry, disconnect, and reconnect all clear adapter arm authorization', async () => {
  const { adapter, socket } = await connect();
  const telemetry = [];
  adapter.onTelemetry(data => telemetry.push(data));
  let armPending = adapter.arm();
  let arm = socket.sent.at(-1);
  socket.receive({ version: 1, type: 'acknowledge', action: 'arm', sequence: arm.sequence });
  await armPending;
  adapter.sendDrive(0.5, 0);
  assert.equal(socket.sent.at(-1).type, 'drive');

  adapter.stop();
  assert.equal(socket.sent.at(-1).type, 'stop');
  adapter.sendDrive(0.5, 0);
  assert.equal(socket.sent.at(-1).type, 'stop');

  armPending = adapter.arm();
  arm = socket.sent.at(-1);
  socket.receive({ version: 1, type: 'acknowledge', action: 'arm', sequence: arm.sequence });
  await armPending;
  socket.receive({ version: 1, type: 'telemetry', armed: false });
  assert.equal(telemetry.at(-1).armed, false);
  adapter.sendDrive(0.5, 0);
  assert.equal(socket.sent.at(-1).type, 'arm');

  armPending = adapter.arm();
  arm = socket.sent.at(-1);
  assert.equal(arm.type, 'arm');
  adapter.sendDrive(0.5, 0);
  assert.equal(socket.sent.at(-1).type, 'arm');
  socket.receive({ version: 1, type: 'acknowledge', action: 'arm', sequence: arm.sequence });
  await armPending;
  adapter.sendDrive(0.5, 0);
  assert.equal(socket.sent.at(-1).type, 'drive');

  adapter.disconnect();
  const reconnected = await connect(adapter);
  adapter.sendDrive(0.5, 0);
  assert.equal(reconnected.socket.sent.some(message => message.type === 'drive'), false);
});

test('rejected arm acknowledgement leaves drive frames suppressed', async () => {
  const { adapter, socket } = await connect();
  const armPending = adapter.arm();
  const arm = socket.sent.at(-1);
  socket.receive({ version: 1, type: 'error', sequence: arm.sequence, message: 'rejected' });
  await assert.rejects(armPending, /rejected/);
  adapter.sendDrive(0.5, 0);
  assert.equal(socket.sent.some(message => message.type === 'drive'), false);
});
