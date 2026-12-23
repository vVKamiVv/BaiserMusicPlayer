import type {
  AddToPlaylistEndpoint,
  MenuItemRenderer,
} from '@/types/datahost-get-state';

/**
 * The song or playlist a menu belongs to, taken from its "Play next" or "Add to
 * queue" entry. The links in a menu don't tell: a song's menu also links to its
 * mix and its album, and signed out there is no "Save to playlist" link.
 */
export const findMenuTarget = (
  items: { menuServiceItemRenderer?: MenuItemRenderer }[] = [],
): AddToPlaylistEndpoint | undefined =>
  items
    .map(
      (item) =>
        item.menuServiceItemRenderer?.serviceEndpoint?.queueAddEndpoint
          ?.queueTarget,
    )
    .find((target) => target?.videoId || target?.playlistId);
