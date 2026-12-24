import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { expect, test } from '@playwright/test';

import { addPlay, deletePlays, readPlays } from '../files';
import { counts, listen, type Listening, type Play } from '../play';
import { summarize, toCsv } from '../stats';

const A = 'aaaaaaaaaaa';
const B = 'bbbbbbbbbbb';

/** Plays from one second of a song to another, with a report each second */
const player = (duration: number) => {
  let now = 0;
  const plays: Listening[] = [];
  const report = (videoId: string, position: number) => {
    const last = plays.at(-1);
    const next = listen(last, videoId, position, now, duration);
    if (next !== last) plays.push(next);
  };
  return {
    plays,
    wait: (seconds: number) => (now += seconds * 1000),
    play(videoId: string, from: number, to: number, speed = 1) {
      report(videoId, from);
      for (let position = from + 1; position <= to; position++) {
        now += 1000 / speed;
        report(videoId, position);
      }
    },
    seconds: () => plays.map(({ seconds }) => Math.round(seconds)),
  };
};

test('counts only the time that was heard', () => {
  const paused = player(200);
  paused.play(A, 0, 20);
  paused.wait(600);
  paused.play(A, 20, 25);
  paused.wait(3);
  paused.play(A, 25, 30);
  expect(paused.seconds()).toEqual([30]);

  // Forwards, back, and a long way forwards while it was paused
  const jumping = player(200);
  jumping.play(A, 0, 10);
  jumping.play(A, 100, 110);
  jumping.play(A, 50, 60);
  jumping.wait(100);
  jumping.play(A, 150, 160);
  expect(jumping.seconds()).toEqual([40]);

  const nightcore = player(200);
  nightcore.play(A, 0, 100, 1.25);
  expect(nightcore.seconds()).toEqual([80]);
  const slowed = player(200);
  slowed.play(A, 0, 85, 0.85);
  expect(slowed.seconds()).toEqual([100]);
});

test('a song on repeat is played again, one that was wound back is not', () => {
  const repeated = player(200);
  repeated.play(A, 0, 199);
  repeated.play(A, 0, 199);
  repeated.play(B, 0, 40);
  repeated.play(A, 0, 10);
  expect(repeated.plays.map(({ videoId }) => videoId)).toEqual([A, A, B, A]);
  expect(repeated.seconds()).toEqual([199, 199, 40, 10]);

  const woundBack = player(200);
  woundBack.play(A, 0, 100);
  woundBack.play(A, 0, 50);
  expect(woundBack.seconds()).toEqual([150]);

  // Before the length is known
  const unknown = player(0);
  unknown.play(A, 0, 5);
  unknown.play(A, 0, 5);
  expect(unknown.plays).toHaveLength(1);
});

test('a play counts after 30 seconds or half of a shorter song', () => {
  expect(counts(29, 200)).toBe(false);
  expect(counts(30, 200)).toBe(true);
  expect(counts(9, 20)).toBe(false);
  expect(counts(10, 20)).toBe(true);
  // A live stream
  expect(counts(10, 0)).toBe(false);
  expect(counts(30, 0)).toBe(true);
});

const now = new Date(2026, 2, 10, 15).getTime();
const play = (daysAgo: number, more: Partial<Play> = {}): Play => ({
  videoId: A,
  title: 'Song',
  artist: 'Singer',
  start: new Date(2026, 2, 10 - daysAgo, 12).getTime(),
  seconds: 60,
  ...more,
});

test('sums up a period', () => {
  const plays = [
    play(400),
    play(20, { artist: 'Other', seconds: 500 }),
    play(3),
    play(2, { videoId: B, title: 'song' }),
    play(1, { title: 'Second', seconds: 90 }),
  ];
  const week = summarize(plays, 'week', now);
  expect(week).toMatchObject({ unit: 'day', seconds: 210, plays: 3 });
  // Nothing was played yet today
  expect(week.daysInARow).toBe(3);
  expect(week.bars.map(({ seconds }) => seconds)).toEqual([
    0, 0, 0, 60, 60, 90, 0,
  ]);
  // The song and its video are one, and the newest is played by a click
  expect(week.songs).toMatchObject([
    { videoId: B, title: 'song', plays: 2, seconds: 120 },
    { title: 'Second', plays: 1 },
  ]);
  expect(week.artists).toMatchObject([{ artist: 'Singer', plays: 3 }]);

  expect(summarize(plays, 'month', now)).toMatchObject({ plays: 4 });
  expect(summarize(plays, 'year', now)).toMatchObject({ plays: 4 });
  const all = summarize(plays, 'all', now);
  expect(all).toMatchObject({ unit: 'month', plays: 5, seconds: 770 });
  // From February 2025 to March 2026
  expect(all.bars).toHaveLength(14);
  expect(summarize([], 'all', now)).toMatchObject({
    plays: 0,
    daysInARow: 0,
    songs: [],
  });
});

test('the CSV has quotes where it needs them and no formulas', () => {
  const [head, row] = toCsv([
    play(0, { title: '=1+1; =2', artist: 'One, "Two"' }),
  ]).split('\r\n');
  expect(head).toBe('\uFEFFStart,Title,Artist,Album,Seconds,Video ID,Cover');
  expect(row).toBe(
    `${new Date(play(0).start).toISOString()},'=1+1; '=2,"One, ""Two""",,60,${A},`,
  );
});

test('keeps a file for each year and leaves out broken lines', async () => {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'bmp-stats-'));
  try {
    const folder = path.join(parent, 'listening-stats');
    expect(await readPlays(folder)).toEqual([]);

    addPlay(folder, play(0));
    fs.appendFileSync(path.join(folder, '2026.jsonl'), '\n{"videoId":"aaaa');
    addPlay(folder, play(1));
    addPlay(folder, play(400));
    addPlay(folder, play(0, { videoId: '../x' }));
    fs.writeFileSync(path.join(folder, 'mine.txt'), 'x');
    expect(fs.readdirSync(folder).sort()).toEqual([
      '2025.jsonl',
      '2026.jsonl',
      'mine.txt',
    ]);
    expect(await readPlays(folder)).toEqual([play(400), play(0), play(1)]);

    deletePlays(folder);
    expect(fs.readdirSync(folder)).toEqual(['mine.txt']);
  } finally {
    fs.rmSync(parent, { recursive: true });
  }
});
