import { expect, test } from '@playwright/test';

import {
  isPosition,
  resumeSong,
  type LastSong,
  type Position,
} from '../src/providers/resume-song';

const SONG = 'aaaaaaaaaaa';
const OTHER = 'bbbbbbbbbbb';

// Behaves like the parts of YouTube Music's player that matter here
const setup = (last: Partial<LastSong> | null, tooEarly = 0) => {
  const state = { videoId: SONG, isLive: false, ad: false, duration: 200 };
  const video = Object.assign(new EventTarget(), {
    currentTime: 0,
    paused: true,
  });
  const seeks: number[] = [];
  const reports: [Position, boolean][] = [];
  const player = {
    getCurrentTime: () => video.currentTime,
    getDuration: () => state.duration,
    getVideoData: () =>
      ({ video_id: state.videoId, isLive: state.isLive }) as ReturnType<
        Parameters<typeof resumeSong>[0]['getVideoData']
      >,
    pauseVideo: () => (video.paused = true),
    seekTo: (seconds: number) => {
      seeks.push(seconds);
      if (seeks.length > tooEarly) video.currentTime = seconds;
    },
  };
  resumeSong(
    player,
    video as unknown as HTMLVideoElement,
    () => state.ad,
    last && { videoId: SONG, seconds: 0, paused: false, ...last },
    (...report) => reports.push(report),
  );
  const fire = (type: string) => video.dispatchEvent(new Event(type));
  const play = (time?: number) => {
    video.paused = false;
    if (time !== undefined) video.currentTime = time;
    fire('playing');
    fire('timeupdate');
  };
  return { state, video, seeks, reports, fire, play };
};

test('goes on at the same second, and only then reports', () => {
  const it = setup({ seconds: 90 }, 1);
  it.fire('loadedmetadata');
  it.play();
  expect(it.seeks).toEqual([90, 90]);
  expect(it.reports).toEqual([[{ videoId: SONG, seconds: 90 }, false]]);

  // Going back by hand is not undone
  it.play(3);
  expect(it.seeks).toHaveLength(2);
  it.fire('pause');
  expect(it.reports.at(-1)).toEqual([{ videoId: SONG, seconds: 3 }, true]);
});

test('waits for the end of an ad', () => {
  const it = setup({ seconds: 90 });
  it.state.ad = true;
  it.play(5);
  expect(it.seeks).toEqual([]);
  expect(it.reports).toEqual([]);
  it.state.ad = false;
  it.play(0);
  expect(it.seeks).toEqual([90]);
});

test('starts from the beginning when it should', () => {
  const nearEnd = setup({ seconds: 195 });
  nearEnd.play(0);
  expect(nearEnd.seeks).toEqual([]);

  const other = setup({ seconds: 90, paused: true });
  other.state.videoId = OTHER;
  other.play(0);
  expect(other.seeks).toEqual([]);
  expect(other.video.paused).toBe(false);
  expect(other.reports).toEqual([[{ videoId: OTHER, seconds: 0 }, false]]);

  const live = setup({ seconds: 90 });
  live.state.isLive = true;
  live.play(0);
  expect(live.seeks).toEqual([]);
  expect(live.reports).toEqual([]);

  const stuck = setup({ seconds: 90 }, 99);
  for (let count = 0; count < 9; count++) stuck.play();
  expect(stuck.seeks).toHaveLength(5);
});

test('starts paused once, also when an ad comes first', () => {
  const it = setup({ seconds: 90, paused: true });
  it.fire('loadedmetadata');
  expect(it.seeks).toEqual([90]);
  it.play();
  expect(it.video.paused).toBe(true);
  it.play();
  expect(it.video.paused).toBe(false);

  const ad = setup({ seconds: 90, paused: true });
  ad.state.ad = true;
  ad.play();
  expect(ad.video.paused).toBe(true);
  ad.state.ad = false;
  ad.play();
  expect(ad.video.paused).toBe(false);
  expect(ad.seeks).toEqual([90]);
});

test('takes nothing else for a position', () => {
  expect(isPosition({ videoId: SONG, seconds: 12 })).toBe(true);
  for (const wrong of [
    null,
    'x',
    {},
    { videoId: '../../x', seconds: 1 },
    { videoId: SONG, seconds: '1' },
    { videoId: SONG, seconds: NaN },
    { videoId: SONG, seconds: -1 },
  ]) {
    expect(isPosition(wrong)).toBe(false);
  }
});
