export enum AuthStrategy {
  AUTH_AT_FIRST = 'AUTH_AT_FIRST',
  NONE = 'NONE',
}

export interface APIServerConfig {
  enabled: boolean;
  hostname: string;
  port: number;
  authStrategy: AuthStrategy;
  secret: string;

  authorizedClients: string[];
  useHttps: boolean;
  certPath: string;
  keyPath: string;
}

export const defaultAPIServerConfig: APIServerConfig = {
  enabled: false,
  // Only this PC. '0.0.0.0' opens it to the whole network.
  hostname: '127.0.0.1',
  port: 26538,
  authStrategy: AuthStrategy.AUTH_AT_FIRST,
  // The window runs this line too, and pages without HTTPS lack the function
  secret: crypto.randomUUID?.() ?? '',

  authorizedClients: [],
  useHttps: false,
  certPath: '',
  keyPath: '',
};
