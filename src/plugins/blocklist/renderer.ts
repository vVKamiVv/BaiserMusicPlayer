import { t } from '@/i18n';
import { isPlayerMenu } from '@/plugins/utils/renderer/check';
import { getSongMenu } from '@/providers/dom-elements';
import { nextTrack } from '@/providers/player-ui';
import {
  addSkipRule,
  findQueuedArtist,
  getArtists,
  isSameArtist,
  type Artist,
} from '@/providers/skip-songs';
import { createRenderer } from '@/utils';

import { createBlockButton } from './templates/block-button';

import type { BlocklistPluginConfig } from './index';
import type { RendererContext } from '@/types/contexts';
import type { MusicPlayer } from '@/types/music-player';

// Artist channel ids start with "UC" (albums/playlists use MPRE/VL/PL instead),
// so this only matches links that point at an artist.
const ARTIST_ID = /(?:channel|browse)\/(UC[0-9A-Za-z_-]+)/;

// A menu item's own text is the action label ("Go to artist"), never the artist
// name, so read the name from the queue or from a link to that same channel on
// the underlying page (the song row or artist card that opened the menu).
const findArtist = (channelId: string): Artist | undefined => {
  const queued = findQueuedArtist(channelId);
  if (queued) return queued;

  for (const link of document.querySelectorAll<HTMLAnchorElement>(
    `a[href*="${channelId}"]`,
  )) {
    const name = link.textContent?.trim();
    if (name && !link.closest('ytmusic-popup-container')) {
      return { name, channelId };
    }
  }
  return undefined;
};

const getLinkedArtists = (menu: HTMLElement) =>
  [
    ...menu.querySelectorAll(
      'ytmusic-menu-navigation-item-renderer #navigation-endpoint',
    ),
  ].flatMap((item) => {
    const channelId = item.getAttribute('href')?.match(ARTIST_ID)?.[1];
    return (channelId && findArtist(channelId)) || [];
  });

const isBlocked = (blocked: Artist[], artist: Artist) =>
  blocked.some((it) => isSameArtist(it, artist));

export const renderer = createRenderer<
  {
    context?: RendererContext<BlocklistPluginConfig>;
    blocked: Artist[];
    api?: MusicPlayer;
    observer?: MutationObserver;
    removeRule?: () => void;
    getPlayingArtists: () => Artist[];
    block: (artist: Artist) => void;
    addButtons: () => void;
  },
  BlocklistPluginConfig
>({
  blocked: [],

  getPlayingArtists() {
    const artists = getArtists(this.api?.getVideoData()?.video_id);
    const withPage = artists.filter((artist) => artist.channelId);
    return withPage.length ? withPage : artists.slice(0, 1);
  },

  block(artist) {
    this.blocked = [...this.blocked, artist];
    this.context?.setConfig({ blockedArtists: this.blocked });

    document
      .querySelectorAll<HTMLElement & { opened?: boolean; close?: () => void }>(
        'ytmusic-popup-container tp-yt-iron-dropdown',
      )
      .forEach((popup) => popup.opened && popup.close?.());

    if (this.getPlayingArtists().some((it) => isBlocked([artist], it))) {
      nextTrack();
    }
  },

  addButtons() {
    const menu = getSongMenu();
    if (!menu) return;

    const artists = (
      isPlayerMenu(menu) ? this.getPlayingArtists() : getLinkedArtists(menu)
    ).filter((artist) => !isBlocked(this.blocked, artist));

    // The page uses the same menu for every song
    const key = artists.map((it) => it.channelId ?? it.name).join('|');
    const buttons = [
      ...menu.querySelectorAll<HTMLElement>('.blocklist-injected'),
    ];
    if (key === (buttons[0]?.dataset.blocklistKey ?? '')) return;

    buttons.forEach((button) => button.remove());
    menu.prepend(
      ...artists.map((artist) => {
        const button = createBlockButton(
          t('plugins.blocklist.templates.button', { name: artist.name }),
          () => this.block(artist),
        );
        button.dataset.blocklistKey = key;
        return button;
      }),
    );
  },

  async start(context) {
    this.context = context;
    this.blocked = (await context.getConfig()).blockedArtists;
  },

  onPlayerApiReady(api) {
    this.api = api;
    this.removeRule = addSkipRule(api, (artists) =>
      artists.some((artist) => isBlocked(this.blocked, artist)),
    );

    const popups = document.querySelector('ytmusic-popup-container');
    if (popups) {
      this.observer = new MutationObserver(() => this.addButtons());
      this.observer.observe(popups, { childList: true, subtree: true });
    }
  },

  onConfigChange({ blockedArtists }) {
    this.blocked = blockedArtists;
  },

  stop() {
    this.removeRule?.();
    this.observer?.disconnect();
    document
      .querySelectorAll('.blocklist-injected')
      .forEach((button) => button.remove());
  },
});
