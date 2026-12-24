export interface SongAudio {
  audioContext: AudioContext;
  /** The player itself. Only the Equalizer sits between it and `mediaSource`. */
  player: AudioNode;
  /** What the player plays */
  mediaSource: AudioNode;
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
  const mediaSource = audioContext.createGain();
  const audioSource = audioContext.createGain();
  player.connect(mediaSource).connect(audioSource);

  songAudio = { audioContext, player, mediaSource, audioSource };
  return songAudio;
};
