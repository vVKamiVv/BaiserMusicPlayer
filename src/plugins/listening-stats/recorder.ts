import path from 'node:path';

import { app } from 'electron';

import { getSongInfo, type SongInfo } from '@/providers/song-info';

import { addPlay, deletePlays, readPlays } from './files';
import { counts, listen, type Listening, type Play, type Song } from './play';

const folder = () => path.join(app.getPath('userData'), 'listening-stats');

let listening: Listening | undefined;
/** Comes some seconds after the song has begun, with its cover */
let song: Song | undefined;
let duration = 0;

const forget = () => {
  listening = undefined;
  song = undefined;
  duration = 0;
};

const toSong = (info: SongInfo): Song => {
  // From the page, so it could be anything
  const text = (value: unknown) =>
    typeof value === 'string' ? value.slice(0, 500) : '';
  const cover = text(info.imageSrc);
  return {
    videoId: info.videoId,
    title: text(info.title),
    artist: text(info.artist),
    album: text(info.album) || undefined,
    cover: cover.startsWith('https://') ? cover : undefined,
  };
};

/** What plays now, once it counts */
const getCurrent = (): Play | undefined => {
  if (!listening || !song || !counts(listening.seconds, duration)) return;
  const { start, seconds } = listening;
  return { ...song, start, seconds: Math.round(seconds) };
};

/** Ends the play that goes on, and keeps it if it counts */
export const finishPlay = () => {
  const play = getCurrent();
  forget();
  if (!play) return;
  try {
    addPlay(folder(), play);
  } catch (error) {
    console.error('Could not save the listening stats', error);
  }
};

/** Says whether the stats have a new play */
export const hear = (videoId: string, position: number) => {
  const counted = !!getCurrent();
  const next = listen(listening, videoId, position, Date.now(), duration);
  const isNew = next !== listening;
  if (isNew) {
    finishPlay();
    listening = next;
  }

  if (!song) {
    const info = getSongInfo();
    if (info?.videoId === videoId) {
      song = toSong(info);
      duration = Number(info.songDuration) || 0;
    }
  }
  return !!getCurrent() && (isNew || !counted);
};

export const getPlays = async () => {
  const plays = await readPlays(folder());
  const current = getCurrent();
  return current ? [...plays, current] : plays;
};

export const deleteAllPlays = () => {
  deletePlays(folder());
  forget();
};
