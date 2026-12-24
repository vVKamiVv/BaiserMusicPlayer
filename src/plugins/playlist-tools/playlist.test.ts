import { expect, test } from '@playwright/test';

import {
  findDuplicates,
  findSwaps,
  pickSong,
  readPlaylist,
  removeEntries,
  replaceVideos,
  type Entry,
  type Request,
  type Search,
} from './playlist';

const ATV = 'MUSIC_VIDEO_TYPE_ATV';
const OMV = 'MUSIC_VIDEO_TYPE_OMV';
const OK = { status: 'STATUS_SUCCEEDED' };
const { signal } = new AbortController();
const ignore = () => {};

const text = (value: string) => ({ runs: [{ text: value }] });
const endpoint = (musicVideoType: string) => ({
  watchEndpoint: {
    watchEndpointMusicSupportedConfigs: {
      watchEndpointMusicConfig: { musicVideoType },
    },
  },
});

const playlistRow = (id: number, extra = {}) => ({
  musicResponsiveListItemRenderer: {
    playlistItemData: { videoId: `v${id}`, playlistSetVideoId: `set${id}` },
    overlay: endpoint(ATV),
    flexColumns: [`Title ${id}`, 'Artist'].map((value) => ({
      musicResponsiveListItemFlexColumnRenderer: { text: text(value) },
    })),
    fixedColumns: [
      {
        musicResponsiveListItemFixedColumnRenderer: { text: text('1:02:03') },
      },
    ],
    ...extra,
  },
});

const searchRow = (
  videoId: string,
  title: string,
  details: string,
  type = ATV,
) => ({
  musicResponsiveListItemRenderer: {
    playlistItemData: { videoId },
    overlay: endpoint(type),
    flexColumns: [title, details].map((value) => ({
      musicResponsiveListItemFlexColumnRenderer: { text: text(value) },
    })),
  },
});

const entry = (position: number, extra: Partial<Entry> = {}): Entry => ({
  position,
  setVideoId: `set${position}`,
  videoId: `v${position}`,
  title: `Title ${position}`,
  artists: 'Artist',
  seconds: 200,
  type: ATV,
  playable: true,
  ...extra,
});

test('reads every page, without the songs that YouTube Music suggests', async () => {
  const next = (token: string) => ({
    continuationItemRenderer: {
      continuationEndpoint: {
        commandExecutorCommand: {
          commands: [{ continuationCommand: { token } }],
        },
      },
    },
  });
  const pages: Record<string, unknown> = {
    VLPL1: {
      contents: [
        {
          musicPlaylistShelfRenderer: {
            contents: [playlistRow(1), next('second')],
          },
        },
        { musicShelfRenderer: { contents: [playlistRow(99)] } },
        { continuations: [{ nextContinuationData: { continuation: 'no' } }] },
      ],
    },
    second: {
      onResponseReceivedActions: [
        {
          appendContinuationItemsAction: {
            continuationItems: [
              playlistRow(2, {
                playlistItemData: undefined,
                overlay: undefined,
                musicItemRendererDisplayPolicy:
                  'MUSIC_ITEM_RENDERER_DISPLAY_POLICY_GREY_OUT',
                menu: {
                  playlistEditEndpoint: {
                    actions: [
                      {
                        action: 'ACTION_REMOVE_VIDEO',
                        setVideoId: 'set2',
                        removedVideoId: 'v2',
                      },
                    ],
                  },
                },
              }),
              next('third'),
            ],
          },
        },
      ],
    },
    // The older kind of page
    third: {
      continuationContents: {
        musicPlaylistShelfContinuation: { contents: [playlistRow(3)] },
      },
    },
  };
  const counts: number[] = [];
  const request: Request = (path, body) => {
    expect(path).toBe('/browse');
    return Promise.resolve(pages[String(body.browseId ?? body.continuation)]);
  };

  expect(
    await readPlaylist(request, 'PL1', signal, (count) => counts.push(count)),
  ).toEqual([
    entry(1, { seconds: 3723 }),
    entry(2, { seconds: 3723, type: undefined, playable: false }),
    entry(3, { seconds: 3723 }),
  ]);
  expect(counts).toEqual([1, 2, 3]);

  await expect(
    readPlaylist(() => Promise.resolve({}), 'PL1', signal, ignore),
  ).rejects.toThrow();
  // A part of the playlist must not pass for all of it
  for (const second of [{ responseContext: {} }, pages.second]) {
    await expect(
      readPlaylist(
        (_, { browseId }) => Promise.resolve(browseId ? pages.VLPL1 : second),
        'PL1',
        signal,
        ignore,
      ),
    ).rejects.toThrow();
  }
});

test('finds the same video and other versions, the first one stays', () => {
  const entries = [
    entry(1, { title: 'Hello', artists: 'A, B' }),
    entry(2, { title: 'Hello', artists: 'A, B', playable: false }),
    entry(3, { videoId: 'v1' }),
    entry(4, {
      title: 'B & A - HELLO (Official Music Video)',
      artists: 'B & A',
    }),
    entry(5, { title: 'Hello (Live)', artists: 'A, B' }),
    entry(6, { title: 'Hello', artists: 'Somebody else' }),
    entry(7, { title: 'No artist', artists: '' }),
    entry(8, { title: 'No artist', artists: '' }),
  ];

  expect(
    findDuplicates(entries).map(({ entry, first, sameVideo }) => [
      entry.position,
      first.position,
      sameVideo,
    ]),
  ).toEqual([
    [3, 1, true],
    [4, 1, false],
  ]);
});

test('only takes a song with the same title, artist and length', () => {
  const video = entry(1, { title: 'Hello [Official Video]', type: OMV });
  const pick = (...rows: unknown[]) => pickSong(video, { rows })?.videoId;

  expect(pick(searchRow('a', 'Hello', 'Artist • Album • 3:25'))).toBe('a');
  expect(pick(searchRow('a', 'Hello', 'Artist • Album • 3:26'))).toBe(
    undefined,
  );
  expect(pick(searchRow('a', 'Hello', 'Artist • Album'))).toBe(undefined);
  expect(pick(searchRow('a', 'Hello', 'Other • Album • 3:20'))).toBe(undefined);
  expect(pick(searchRow('a', 'Hello (Remix)', 'Artist • Album • 3:20'))).toBe(
    undefined,
  );
  expect(pick(searchRow('a', 'Hello', 'Artist • Album • 3:20', OMV))).toBe(
    undefined,
  );
});

test('searches three at a time and leaves out songs that are there already', async () => {
  const entries = [
    ...[1, 2, 3, 4, 5].map((id) => entry(id, { type: OMV })),
    entry(6),
    entry(7, { type: 'MUSIC_VIDEO_TYPE_PODCAST_EPISODE' }),
    // The same video again, and one whose song is there from another album
    entry(8, { type: OMV, videoId: 'v1', title: 'Title 1' }),
    entry(9, { type: OMV, title: 'Title 6 (Official Video)' }),
  ];
  let open = 0;
  let most = 0;
  let last: Search | undefined;
  const queries: unknown[] = [];
  await findSwaps(
    async (_, { query }) => {
      queries.push(query);
      most = Math.max(most, ++open);
      await new Promise((resolve) => setTimeout(resolve, 1));
      open--;
      const id = Number(/\d/.exec(String(query))![0]);
      if (id === 4) throw new Error('offline');
      return searchRow(
        id === 5 ? 'v6' : `s${id}`,
        `Title ${id}`,
        'Artist • 3:20',
      );
    },
    entries,
    signal,
    (search) => {
      last = search;
    },
  );
  expect(queries).toHaveLength(5);
  expect(most).toBe(3);
  expect(last).toMatchObject({ total: 5, checked: 4 });
  expect(last?.swaps.map(({ song }) => song.videoId)).toEqual([
    's1',
    's2',
    's3',
  ]);
});

test('removes by place, in parts, and stops at the first error', async () => {
  const entries = Array.from({ length: 120 }, (_, i) => entry(i + 1));
  const sent: unknown[][] = [];
  const request =
    (failAt: number): Request =>
    (path, body) => {
      expect(path).toBe('/browse/edit_playlist');
      expect(body.playlistId).toBe('PL1');
      sent.push(body.actions as unknown[]);
      return Promise.resolve(
        sent.length === failAt ? { status: 'STATUS_FAILED' } : OK,
      );
    };

  expect(
    await removeEntries(request(0), 'PL1', entries, signal, ignore),
  ).toEqual({ done: 120 });
  expect(sent.map((actions) => actions.length)).toEqual([50, 50, 20]);
  expect(sent[0][0]).toEqual({
    action: 'ACTION_REMOVE_VIDEO',
    setVideoId: 'set1',
    removedVideoId: 'v1',
  });

  sent.length = 0;
  expect(
    await removeEntries(request(2), 'PL1', entries, signal, ignore),
  ).toEqual({ done: 50, failed: { step: 'remove', entry: entries[50] } });
  expect(sent).toHaveLength(2);
});

test('replaces a video in its place and only removes it at the end', async () => {
  const swaps = [1, 2].map((id) => ({
    entry: entry(id, { type: OMV }),
    song: { ...entry(id), videoId: `s${id}` },
  }));
  const run = async (failAt?: number, stop = new AbortController()) => {
    const sent: unknown[] = [];
    const outcome = await replaceVideos(
      (_, body) => {
        const [action] = body.actions as { addedVideoId?: string }[];
        sent.push(action);
        if (sent.length === failAt) return Promise.reject(new Error('offline'));
        if (!action.addedVideoId) return Promise.resolve(OK);
        return Promise.resolve({
          ...OK,
          playlistEditResults: [
            {
              playlistEditVideoAddedResultData: {
                videoId: action.addedVideoId,
                setVideoId: `new-${action.addedVideoId}`,
              },
            },
          ],
        });
      },
      'PL1',
      swaps,
      stop.signal,
      () => stop.abort(),
    );
    return { sent, outcome };
  };
  const first = [
    { action: 'ACTION_ADD_VIDEO', addedVideoId: 's1' },
    {
      action: 'ACTION_MOVE_VIDEO_BEFORE',
      setVideoId: 'new-s1',
      movedSetVideoIdSuccessor: 'set1',
    },
    {
      action: 'ACTION_REMOVE_VIDEO',
      setVideoId: 'set1',
      removedVideoId: 'v1',
    },
  ];

  // Stopped after the first one, which is finished
  expect(await run()).toEqual({ sent: first, outcome: { done: 1 } });

  // A song that could not be moved must not cost the video
  for (const [index, step] of ['add', 'move', 'remove'].entries()) {
    expect(await run(index + 1)).toEqual({
      sent: first.slice(0, index + 1),
      outcome: { done: 0, failed: { step, entry: swaps[0].entry } },
    });
  }
});
