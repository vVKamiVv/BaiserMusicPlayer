export interface SongAudio {
  audioContext: AudioContext;
  /** The player itself. Only the Equalizer sits between it and `equalized`. */
  player: AudioNode;
  /** The song behind the Equalizer. Playback Speed adds reverb from here on. */
  equalized: AudioNode;
  /** What the player plays */
  mediaSource: GainNode;
  /** What plugins get to hear and change */
  audioSource: AudioNode;
}

let songAudio: SongAudio | undefined;

/**
 * For a plugin that changes the sound before all others get it: it goes
 * between `mediaSource` and `audioSource`.
 */
export const getSongAudio = () => songAudio;

export const setupSongAudio = (
  audioContext: AudioContext,
  video: HTMLVideoElement,
): SongAudio => {
  const player = audioContext.createMediaElementSource(video);
  const equalized = audioContext.createGain();
  const mediaSource = audioContext.createGain();
  const audioSource = audioContext.createGain();
  player.connect(equalized).connect(mediaSource).connect(audioSource);

  songAudio = { audioContext, player, equalized, mediaSource, audioSource };
  return songAudio;
};
