import { expect, test } from '@playwright/test';

import { parseSocksUrl, withoutCredentials } from '../backend/proxy-url';

test('sends the name and password the way they were meant', () => {
  expect(parseSocksUrl('socks5://us%3Aer:p%40ss@10.0.0.1:1080')).toEqual({
    host: '10.0.0.1',
    port: 1080,
    type: 5,
    username: 'us:er',
    password: 'p@ss',
  });
  // Typed without encoding it
  expect(parseSocksUrl('socks5://user:p@ss@10.0.0.1:1080')?.password).toBe(
    'p@ss',
  );
  expect(parseSocksUrl('socks5://user:p@ss%@10.0.0.1:1080')?.password).toBe(
    'p@ss%',
  );
  expect(parseSocksUrl('')).toBeNull();
});

test('the log shows the address without the name and password', () => {
  expect(withoutCredentials('socks5://user:p%40ss@10.0.0.1:1080')).toBe(
    'socks5://10.0.0.1:1080',
  );
  expect(withoutCredentials('user:secret@host')).toBe('(not a valid address)');
  expect(withoutCredentials('secret@host')).not.toContain('secret');
});
