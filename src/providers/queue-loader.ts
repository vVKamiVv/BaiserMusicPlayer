import { nextTrack, watchPlayerState } from './player-ui';

import type { QueueItem } from '@/types/datahost-get-state';
import type { MusicPlayer } from '@/types/music-player';
import type { QueueElement } from '@/types/queue';

type ContinuationData = { continuation: string };

export type NextQueuePart = {
  continuationContents?: {
    playlistPanelContinuation?: {
      contents?: QueueItem[];
      continuations?: {
        nextContinuationData?: ContinuationData;
        nextRadioContinuationData?: ContinuationData;
      }[];
    };
  };
};

// Same distance from the end as YTM uses
const SONGS_BEFORE_END = 5;
const LONGEST_WAIT_MS = 60_000;

export const getVideo = (item: QueueItem) =>
  item.playlistPanelVideoRenderer ??
  item.playlistPanelVideoWrapperRenderer?.primaryRenderer
    .playlistPanelVideoRenderer;

// YTM loads a long queue in parts and asks for the next one when the song
// changes close to the end of what is loaded. It doesn't ask when the user
// skipped to that song, and a request that failed counts as running forever.
// Both leave playback stuck on the last loaded song, so if YTM hasn't loaded
// the next part after a moment, load it here.
// https://github.com/pear-devs/pear-desktop/issues/4757
export const keepQueueLoading = (
  root: ParentNode,
  fetchNext: (continuation: string) => Promise<NextQueuePart | undefined>,
  firstWait = 3000,
) => {
  const queue = root.querySelector<QueueElement>('#queue')?.queue;
  if (!queue) return;

  const { store } = queue.store;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const missingPart = () => {
    const { selectedItemIndex, items, automixItems } = store.getState().queue;
    const isNearEnd =
      selectedItemIndex >= 0 &&
      selectedItemIndex + SONGS_BEFORE_END >=
        items.length + automixItems.length;
    return isNearEnd ? queue.continuation : undefined;
  };

  const loadPart = async (continuation: string) => {
    const response = await fetchNext(continuation);
    const part = response?.continuationContents?.playlistPanelContinuation;
    // The queue was replaced or YTM was faster
    if (!part?.contents || queue.continuation !== continuation) return false;

    queue.pendingFetchItemsRequest?.cancel?.();
    queue.pendingFetchItemsRequest = null;
    queue.continuation = part.continuations
      ?.map((it) => it.nextContinuationData ?? it.nextRadioContinuationData)
      .find(Boolean)?.continuation;

    const newItems = part.contents.filter((item) => {
      const video = getVideo(item);
      return video && !('unplayableText' in video);
    });
    const { items, automixItems, hasShownAutoplay, nextQueueItemId } =
      store.getState().queue;
    store.dispatch(
      automixItems.length > 0 || hasShownAutoplay
        ? {
            type: 'ADD_AUTOMIX_ITEMS',
            payload: {
              automixItems: newItems,
              nextQueueItemId,
              shouldAssignIds: true,
            },
          }
        : {
            type: 'ADD_ITEMS',
            payload: {
              items: newItems,
              index: items.length,
              nextQueueItemId,
              shouldAssignIds: true,
            },
          },
    );
    return newItems.length > 0;
  };

  const check = (wait: number) => {
    clearTimeout(timer);
    if (!missingPart()) return;

    timer = setTimeout(async () => {
      const continuation = missingPart();
      if (!continuation) return;

      // A failed try is repeated below
      const loaded = await loadPart(continuation).catch(() => false);
      const player = root.querySelector<HTMLElement & Partial<MusicPlayer>>(
        '#movie_player',
      );
      // Go on if the last loaded song ended in the meantime, but don't start
      // music out of nowhere after a long time without a connection.
      if (
        loaded &&
        wait < LONGEST_WAIT_MS &&
        player?.getPlayerState?.() === 0
      ) {
        nextTrack(root);
      }

      check(Math.min(wait * 2, LONGEST_WAIT_MS));
    }, wait);
  };

  watchPlayerState(root, missingPart, () => check(firstWait));
  check(firstWait);
};
