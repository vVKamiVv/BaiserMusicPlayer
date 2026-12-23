export const isMusicOrVideoTrack = () => {
  for (const menuSelector of document.querySelectorAll<
    HTMLAnchorElement & {
      data: {
        watchEndpoint: {
          videoId: string;
        };
        addToPlaylistEndpoint: {
          videoId: string;
        };
        clickTrackingParams: string;
      };
    }
  >('tp-yt-paper-listbox #navigation-endpoint')) {
    if (
      menuSelector?.data?.addToPlaylistEndpoint?.videoId ||
      menuSelector?.data?.watchEndpoint?.videoId
    ) {
      return true;
    }
  }
  return false;
};

export const isAlbumOrPlaylist = () => {
  for (const menuSelector of document.querySelectorAll<
    HTMLAnchorElement & {
      data: {
        addToPlaylistEndpoint: {
          playlistId: string;
        };
        clickTrackingParams: string;
      };
    }
  >('tp-yt-paper-listbox #navigation-endpoint')) {
    if (menuSelector?.data?.addToPlaylistEndpoint?.playlistId) {
      return true;
    }
  }
  return false;
};

// The dropdown is positioned at the button that opened it
export const isPlayerMenu = (menu?: HTMLElement | null) =>
  !!menu
    ?.closest<HTMLElement & { positionTarget?: HTMLElement }>(
      'tp-yt-iron-dropdown',
    )
    ?.positionTarget?.closest('ytmusic-player-bar, ytmusic-miniplayer');
