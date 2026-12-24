import { registerHooks } from 'node:module';
import { mock } from 'node:test';

import { expect, test } from '@playwright/test';

import type { Connection } from './connection';

// Node can't import names from PeerJS's CommonJS build; the app uses this one
registerHooks({
  resolve: (specifier, context, nextResolve) =>
    nextResolve(
      specifier === 'peerjs' ? 'peerjs/dist/bundler.mjs' : specifier,
      context,
    ),
});

// Fakes for everything PeerJS would use to reach the network
const sockets: FakeSocket[] = [];
const channels: FakeChannel[] = [];
const peers: FakePeerConnection[] = [];
let online = true;

class FakeSocket {
  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;

  constructor() {
    sockets.push(this);
    queueMicrotask(() => {
      if (!online) {
        this.drop();
        return;
      }
      this.readyState = 1;
      this.onopen?.();
      this.receive({ type: 'OPEN' });
    });
  }

  receive(message: unknown) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
  drop() {
    this.readyState = 3;
    this.onclose?.();
  }
  send() {}
  close() {
    this.readyState = 3;
  }
}

class FakeChannel {
  onopen: (() => void) | null = null;

  constructor() {
    channels.push(this);
  }
  addEventListener() {}
  send() {}
  close() {}
}

class FakePeerConnection extends EventTarget {
  connectionState = 'connected';

  constructor() {
    super();
    peers.push(this);
  }
  fail() {
    this.connectionState = 'failed';
    this.dispatchEvent(new Event('connectionstatechange'));
  }
  createDataChannel() {
    return new FakeChannel();
  }
  createOffer() {
    return Promise.resolve({});
  }
  setLocalDescription() {
    return Promise.resolve();
  }
  setRemoteDescription() {
    return Promise.reject(new Error('Broken offer'));
  }
  // PeerJS checks this to see whether WebRTC is supported
  addTransceiver() {}
  close() {}
}

const fakes = {
  fetch: () =>
    online
      ? Promise.resolve(new Response('own-id'))
      : Promise.reject(new Error('Offline')),
  WebSocket: FakeSocket,
  RTCPeerConnection: FakePeerConnection,
  RTCSessionDescription: class {},
};
const originals = Object.keys(fakes).map(
  (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
);
const { warn, error } = console;

/** Lets everything that doesn't wait for a timer finish. */
const settle = () => new Promise((resolve) => setImmediate(resolve));
const pass = async (seconds: number) => {
  for (let i = 0; i < seconds; i++) {
    mock.timers.tick(1000);
    await settle();
  }
};

/** Runs a test on the fakes. Hooks can't do this: Playwright's own timeout would use the mocked timers. */
const withConnection = async (
  run: (connection: Connection) => Promise<void>,
  startOnline = true,
) => {
  online = startOnline;
  sockets.length = 0;
  channels.length = 0;
  peers.length = 0;
  for (const [key, value] of Object.entries(fakes))
    Object.defineProperty(globalThis, key, {
      value,
      configurable: true,
      writable: true,
    });
  console.warn = console.error = () => {};

  // PeerJS looks for WebRTC as soon as it is loaded
  const { Connection } = await import('./connection');
  mock.timers.enable({ apis: ['setTimeout'] });
  const connection = new Connection();
  try {
    await run(connection);
  } finally {
    connection.disconnect();
    mock.timers.reset();
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
    Object.assign(console, { warn, error });
  }
};

test('starting while offline fails', () =>
  withConnection(async (connection) => {
    await expect(connection.waitForReady()).rejects.toThrow(
      'Connection closed',
    );
    expect(connection.mode).toBe('disconnected');
    expect(sockets).toHaveLength(0);
  }, false));

test('a host gives up after a minute without the server', () =>
  withConnection(async (connection) => {
    expect(await connection.waitForReady()).toBe('own-id');
    expect(connection.mode).toBe('host');

    online = false;
    sockets[0].drop();
    await pass(59);
    expect(connection.mode).toBe('host');
    expect(sockets.length).toBeGreaterThan(2);
    await pass(1);
    expect(connection.mode).toBe('disconnected');
  }));

test('disconnecting during a reconnect opens no more sockets', () =>
  withConnection(async (connection) => {
    await connection.waitForReady();

    online = false;
    sockets[0].drop();
    await pass(2);
    const opened = sockets.length;
    expect(opened).toBeGreaterThan(1);

    connection.disconnect();
    await pass(120);
    expect(sockets).toHaveLength(opened);
    expect(connection.mode).toBe('disconnected');
  }));

test('a closed connection cannot join a host', () =>
  withConnection(async (connection) => {
    await connection.waitForReady();
    connection.disconnect();

    await expect(connection.connect('host-id')).rejects.toThrow();
    expect(connection.mode).toBe('disconnected');
  }));

test('joining a host that does not answer fails after a minute', () =>
  withConnection(async (connection) => {
    await connection.waitForReady();
    const joined = connection.connect('host-id').then(
      () => 'joined',
      (error: Error) => error.message,
    );
    await pass(60);
    expect(await Promise.race([joined, settle()])).toBe('Joining timed out');
  }));

test('leaving while joining ends the wait', () =>
  withConnection(async (connection) => {
    await connection.waitForReady();
    const joined = connection.connect('host-id').then(
      () => 'joined',
      (error: Error) => error.message,
    );
    connection.disconnect();
    expect(await Promise.race([joined, settle()])).toBe('Connection closed');
  }));

test('a broken offer from someone else does not end a joined session', () =>
  withConnection(async (connection) => {
    await connection.waitForReady();
    const joined = connection.connect('host-id');
    channels.at(-1)!.onopen!();
    await joined;

    sockets[0].receive({
      type: 'OFFER',
      src: 'someone-else',
      payload: {
        type: 'data',
        connectionId: 'broken',
        serialization: 'binary',
        sdp: {},
      },
    });
    await settle();
    expect(connection.mode).toBe('guest');
    expect(connection.getConnections()).toHaveLength(1);
  }));

test('someone who is gone without saying goodbye is removed', () =>
  withConnection(async (connection) => {
    await connection.waitForReady();
    const joined = connection.connect('host-id');
    channels.at(-1)!.onopen!();
    await joined;

    const seen: (boolean | undefined)[] = [];
    connection.onConnections((conn) => seen.push(conn?.open));
    peers.at(-1)!.fail();
    expect(seen).toEqual([false]);
    expect(connection.getConnections()).toHaveLength(0);
  }));
