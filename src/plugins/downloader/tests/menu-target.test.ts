import { test, expect } from '@playwright/test';

import { findMenuTarget } from '../menu-target';

const targetOf = (...items: unknown[]) =>
  findMenuTarget(items as Parameters<typeof findMenuTarget>[0]);

const queueAdd = (queueTarget: object) => ({
  menuServiceItemRenderer: {
    serviceEndpoint: { queueAddEndpoint: { queueTarget } },
  },
});

test('Menu target is the item, not its mix', () => {
  const mix = {
    menuNavigationItemRenderer: {
      navigationEndpoint: {
        watchEndpoint: { videoId: 'song', playlistId: 'RDAMVMsong' },
      },
    },
  };

  expect(targetOf(mix, queueAdd({ videoId: 'song' }))).toEqual({
    videoId: 'song',
  });
  expect(targetOf(mix, queueAdd({ playlistId: 'PL1' }))).toEqual({
    playlistId: 'PL1',
  });
});

test('Menus without a song or playlist have no target', () => {
  const report = { menuServiceItemRenderer: { serviceEndpoint: {} } };

  expect(targetOf(report, {}, queueAdd({}))).toBeUndefined();
  expect(findMenuTarget(undefined)).toBeUndefined();
});
