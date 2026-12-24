export interface SongAudio {
  audioContext: AudioContext;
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
  const mediaSource = audioContext.createMediaElementSource(video);
  const audioSource = audioContext.createGain();
  mediaSource.connect(audioSource);

  songAudio = { audioContext, mediaSource, audioSource };
  return songAudio;
};
