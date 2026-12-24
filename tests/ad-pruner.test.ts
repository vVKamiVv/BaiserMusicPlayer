import vm from 'node:vm';

import { expect, test } from '@playwright/test';

import { inject } from '../src/plugins/do-not-track/injectors/inject';

import type { WebFrame } from 'electron';

test('ads are only removed while the ad blocker is on', async () => {
  const page = vm.createContext({
    Node: class {},
    Response: class {},
    XMLHttpRequest: class {},
    document: {},
  });
  vm.runInContext('globalThis.window = globalThis', page);
  await inject({
    executeJavaScriptInIsolatedWorld: (
      _: number,
      [{ code }]: [{ code: string }],
    ) => vm.runInContext(code, page) as unknown,
  } as unknown as WebFrame);

  const keys = () =>
    vm.runInContext(
      'Object.keys(JSON.parse(\'{"adSlots":[],"title":"song"}\')).join()',
      page,
    ) as string;

  expect(keys()).toBe('title');
  vm.runInContext('window.__dntOff = true', page);
  expect(keys()).toBe('adSlots,title');
  vm.runInContext('window.__dntOff = false', page);
  expect(keys()).toBe('title');
});
