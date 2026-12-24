import type { SongAudio } from '@/providers/song-audio';
import type { MusicPlayer } from '@/types/music-player';

// Loudness in LUFS. Most streaming services play songs at about this level;
// a higher one would squash the loud parts of quiet songs.
const TARGET = -14;
// Songs that YouTube has no loudness for are taken for loud ones, as most are:
// too quiet is better than suddenly too loud
const UNKNOWN = -7;
// In dB. More would mostly raise the noise of very quiet recordings.
const MAX_BOOST = 12;

// The limiter catches the peaks of raised songs, which would crackle otherwise
const LIMIT = -3;
const RATIO = 20;
// Web Audio's compressor makes everything this much louder (see "makeup gain"
// in its specification)
const MAKEUP_GAIN = -LIMIT * (1 - 1 / RATIO) * 0.6;

const toFactor = (decibels: number) => 10 ** (decibels / 20);

type Player = Pick<MusicPlayer, 'getPlayerResponse'>;

/** How many dB the current song has to be raised (or lowered, if negative) */
export const getSongGain = (api: Player): number | undefined => {
  const response = api.getPlayerResponse();
  if (!response) return undefined;

  const { loudnessDb, perceptualLoudnessDb } =
    response.playerConfig?.audioConfig ?? {};
  const isKnown =
    typeof loudnessDb === 'number' && typeof perceptualLoudnessDb === 'number';
  // `loudnessDb` is relative to YouTube's own limit; what is above it has
  // already been turned down by YouTube
  const loudness = isKnown
    ? perceptualLoudnessDb - Math.max(loudnessDb, 0)
    : UNKNOWN;

  return Math.min(TARGET - loudness, MAX_BOOST);
};

let isNormalizing = false;

/** For sound of the current song that doesn't come from the player itself */
export const getSongFactor = (api: Player) =>
  isNormalizing ? toFactor(getSongGain(api) ?? 0) : 1;

export const normalizeVolume = (
  api: MusicPlayer,
  { audioContext, mediaSource, audioSource }: SongAudio,
) => {
  const gain = audioContext.createGain();
  const limiter = new DynamicsCompressorNode(audioContext, {
    threshold: LIMIT,
    ratio: RATIO,
    knee: 0,
  });

  const update = () => {
    const songGain = getSongGain(api);
    if (songGain === undefined) return;

    gain.gain.setTargetAtTime(
      toFactor(songGain - MAKEUP_GAIN),
      audioContext.currentTime,
      0.02,
    );
  };

  update();
  // Comes before the first sound of a song
  api.addEventListener('videodatachange', update);
  mediaSource.disconnect(audioSource);
  mediaSource.connect(gain).connect(limiter).connect(audioSource);
  isNormalizing = true;

  return () => {
    api.removeEventListener('videodatachange', update);
    mediaSource.disconnect(gain);
    limiter.disconnect();
    mediaSource.connect(audioSource);
    isNormalizing = false;
  };
};
