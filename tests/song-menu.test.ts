import { test, expect } from '@playwright/test';
import { createWindow } from 'chamdom';

import { isPlayerMenu } from '../src/plugins/utils/renderer/check';
import { getSongMenu } from '../src/providers/dom-elements';

// The new player has a second menu for its own button. Both stay in the page
// after they were opened once.
const createMenus = (open: 'song' | 'player' | 'none') => {
  const { document } = createWindow();
  globalThis.document = document;
  document.body.innerHTML = `
    <ytmusic-player-queue-item><button id="song-button"></button></ytmusic-player-queue-item>
    <ytmusic-miniplayer><button id="player-button"></button></ytmusic-miniplayer>
    ${['song', 'player']
      .map(
        (
          name,
        ) => `<tp-yt-iron-dropdown id="${name}"><ytmusic-menu-popup-renderer>
          <tp-yt-paper-listbox class="${name}"></tp-yt-paper-listbox>
        </ytmusic-menu-popup-renderer></tp-yt-iron-dropdown>`,
      )
      .join('')}`;
  for (const name of ['song', 'player']) {
    Object.assign(document.getElementById(name)!, {
      opened: open === name,
      positionTarget: document.getElementById(`${name}-button`),
    });
  }
};

test('getSongMenu takes the open menu, not the first one', () => {
  createMenus('player');
  expect(getSongMenu()?.className).toBe('player');
  expect(isPlayerMenu(getSongMenu())).toBe(true);

  createMenus('song');
  expect(getSongMenu()?.className).toBe('song');
  expect(isPlayerMenu(getSongMenu())).toBe(false);
});

test('getSongMenu falls back to the first menu while none is open yet', () => {
  createMenus('none');
  expect(getSongMenu()?.className).toBe('song');
  expect(isPlayerMenu(null)).toBe(false);
});
