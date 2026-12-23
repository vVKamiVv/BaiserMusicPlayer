import { test, expect } from '@playwright/test';

import { needsApproval } from '../src/plugins/api-server/backend/needs-approval';
import {
  AuthStrategy,
  defaultAPIServerConfig,
} from '../src/plugins/api-server/config';

const config = {
  authStrategy: AuthStrategy.AUTH_AT_FIRST,
  authorizedClients: ['known'],
};

test('only a known program on this PC gets a key without a question', () => {
  expect(needsApproval(config, 'known', '127.0.0.1')).toBe(false);
  expect(needsApproval(config, 'known', '::1')).toBe(false);

  expect(needsApproval(config, 'new', '127.0.0.1')).toBe(true);
  expect(needsApproval(config, 'known', '192.168.0.20')).toBe(true);
  expect(needsApproval(config, 'known', undefined)).toBe(true);
  expect(
    needsApproval(config, 'known', '127.0.0.1', 'https://example.com'),
  ).toBe(true);
  // What a sandboxed frame or a local HTML file sends
  expect(needsApproval(config, 'known', '127.0.0.1', 'null')).toBe(true);
});

test('nobody is asked about with authorization switched off', () => {
  const open = { ...config, authStrategy: AuthStrategy.NONE };
  expect(needsApproval(open, 'new', '192.168.0.20')).toBe(false);
});

test('is closed to the network by default and has a random key', () => {
  expect(defaultAPIServerConfig.hostname).toBe('127.0.0.1');
  expect(defaultAPIServerConfig.secret).toMatch(/^[0-9a-f-]{36}$/);
});
