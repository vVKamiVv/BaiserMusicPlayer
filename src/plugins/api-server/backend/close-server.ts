import type { ServerType } from '@hono/node-server';
import type { WebSocketServer } from 'ws';

// `close()` alone only stops new connections, and the HTTP server forgets the
// ones that became WebSockets
export const closeServer = (server?: ServerType, wss?: WebSocketServer) => {
  server?.close();
  wss?.close();
  wss?.clients.forEach((client) => client.terminate());
  if (server && 'closeAllConnections' in server) server.closeAllConnections();
};
