import type { AuthProxyConfig } from '../config';
import type { Socket as NodeSocket } from 'node:net';

export type BackendType = {
  startServer: (serverConfig: AuthProxyConfig) => void;
  handleSocks5: (
    clientSocket: NodeSocket,
    chunk: Buffer,
    upstreamProxyUrl: string,
  ) => void;
  processSocks5Request: (
    clientSocket: NodeSocket,
    data: Buffer,
    upstreamProxyUrl: string,
  ) => void;
};
