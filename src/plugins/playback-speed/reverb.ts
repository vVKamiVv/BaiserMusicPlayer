import { getSongAudio } from '@/providers/song-audio';

import type { Reverb } from './songs';

const LEVELS = {
  light: { seconds: 1.2, amount: 0.35, volume: 0.95 },
  strong: { seconds: 3, amount: 0.7, volume: 0.8 },
};

/** Noise that dies away like the echoes in a room */
export const fillImpulse = (samples: Float32Array, random = Math.random) => {
  let last = 0;
  for (let i = 0; i < samples.length; i++) {
    // Without the smoothing the reverb hisses
    last += (random() * 2 - 1 - last) * 0.4;
    // Down to -60 dB
    samples[i] = last * 10 ** ((-3 * i) / samples.length);
  }
};

let current: Reverb = 'off';
let convolver: ConvolverNode | undefined;

/** Adds the echoes next to the song, whose own way never changes */
export const setReverb = (reverb: Reverb) => {
  const songAudio = getSongAudio();
  if (!songAudio || reverb === current) return;
  current = reverb;

  const { audioContext, equalized, mediaSource } = songAudio;
  // Only its input, so that the last echoes still fade away
  if (convolver) equalized.disconnect(convolver);
  convolver = undefined;

  const level = reverb === 'off' ? undefined : LEVELS[reverb];
  if (level) {
    const impulse = audioContext.createBuffer(
      2,
      level.seconds * audioContext.sampleRate,
      audioContext.sampleRate,
    );
    fillImpulse(impulse.getChannelData(0));
    fillImpulse(impulse.getChannelData(1));

    convolver = new ConvolverNode(audioContext, { buffer: impulse });
    equalized
      .connect(convolver)
      .connect(new GainNode(audioContext, { gain: level.amount }))
      .connect(mediaSource);
  }
  // Room for the echoes, or loud songs would crackle
  mediaSource.gain.setTargetAtTime(
    level?.volume ?? 1,
    audioContext.currentTime,
    0.02,
  );
};
