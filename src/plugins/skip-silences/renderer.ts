import { createSkipper } from './skipper';

import type { SkipSilencesPluginConfig } from './index';
import type { RendererContext } from '@/types/contexts';

let config: SkipSilencesPluginConfig;

const smoothing = 0.1;
const interval = 10; // Ms

let skipper: ReturnType<typeof createSkipper> | undefined;
let stopChecking: (() => void) | undefined;

const getMaxVolume = (
  analyser: AnalyserNode,
  fftBins: Float32Array<ArrayBuffer>,
) => {
  let maxVolume = Number.NEGATIVE_INFINITY;
  analyser.getFloatFrequencyData(fftBins);

  for (let i = 4, ii = fftBins.length; i < ii; i++) {
    if (fftBins[i] > maxVolume && fftBins[i] < 0) {
      maxVolume = fftBins[i];
    }
  }

  return maxVolume;
};

const audioCanPlayListener = (e: CustomEvent<Compressor>) => {
  // Comes with every song, but the audio source stays the same
  if (skipper) {
    skipper.startSong();
    return;
  }

  const video = document.querySelector('video');
  if (!video) return;
  const { audioContext, audioSource } = e.detail;

  // Use an audio analyser similar to Hark
  // https://github.com/otalk/hark/blob/master/hark.bundle.js
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = smoothing;
  const fftBins = new Float32Array(analyser.frequencyBinCount);

  audioSource.connect(analyser);

  skipper = createSkipper(video, () => getMaxVolume(analyser, fftBins));
  const timer = setInterval(() => {
    if (audioContext.state === 'running') {
      skipper?.check(config.onlySkipBeginning);
    }
  }, interval);

  stopChecking = () => {
    clearInterval(timer);
    audioSource.disconnect(analyser);
    skipper = undefined;
  };
};

export const onRendererLoad = async ({
  getConfig,
}: RendererContext<SkipSilencesPluginConfig>) => {
  config = await getConfig();

  document.addEventListener('peard:audio-can-play', audioCanPlayListener, {
    passive: true,
  });
};

export const onRendererConfigChange = (newConfig: SkipSilencesPluginConfig) => {
  config = newConfig;
};

export const onRendererUnload = () => {
  document.removeEventListener('peard:audio-can-play', audioCanPlayListener);
  stopChecking?.();
  stopChecking = undefined;
};
