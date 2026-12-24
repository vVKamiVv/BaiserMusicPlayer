import { once } from 'node:events';
import { createServer } from 'node:http';
import { connect, type AddressInfo } from 'node:net';

import { expect, test } from '@playwright/test';
import { WebSocket, WebSocketServer } from 'ws';

import { closeServer } from '../backend/close-server';

test('closing disconnects WebSocket clients and open requests', async () => {
  const wss = new WebSocketServer({ noServer: true });
  const server = createServer(() => {}); // never answers
  server.on('upgrade', (request, socket, head) =>
    wss.handleUpgrade(request, socket, head, () => {}),
  );
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;

  const client = new WebSocket(`ws://127.0.0.1:${port}`);
  await once(client, 'open');
  const socket = connect(port, '127.0.0.1');
  socket.write('GET / HTTP/1.1\r\nHost: localhost\r\n\r\n');
  await once(server, 'request');

  const closed = Promise.all([
    once(client, 'close'),
    once(socket.resume(), 'close'),
    once(server, 'close'),
  ]);
  closeServer(server, wss);
  // Times out when a connection stays open
  await closed;
});

test('closing a server that could not start does nothing', async () => {
  const taken = createServer().listen(0, '127.0.0.1');
  await once(taken, 'listening');
  const { port } = taken.address() as AddressInfo;

  const server = createServer();
  const failed = once(server, 'error');
  server.listen(port, '127.0.0.1');
  await failed;

  expect(() => closeServer(server, undefined)).not.toThrow();
  expect(() => closeServer(undefined, undefined)).not.toThrow();
  closeServer(taken);
});
