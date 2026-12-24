import { t } from '@/i18n';
import { getSongAudio } from '@/providers/song-audio';
import { createPlugin } from '@/utils';

import { watchOutputs } from './unplugged';

import type { MusicPlayer } from '@/types/music-player';

/** A sound card can remove one device shortly before it adds another */
const SETTLE_MS = 300;

const getOutputs = async () =>
  (await navigator.mediaDevices.enumerateDevices()).filter(
    ({ kind }) => kind === 'audiooutput',
  );

/** The page only gets to know the devices once it may use a microphone */
const getNamedOutputs = async () => {
  const outputs = await getOutputs();
  if (outputs.some(({ deviceId }) => deviceId)) return outputs;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const track of stream.getTracks()) track.stop();
  } catch (error) {
    console.warn('[pause-on-unplug] cannot tell the devices apart', error);
  }
  return getOutputs();
};

export default createPlugin({
  name: () => t('plugins.pause-on-unplug.name'),
  description: () => t('plugins.pause-on-unplug.description'),
  restartNeeded: false,
  addedVersion: '0.1.X',
  config: { enabled: false },
  renderer: {
    controller: undefined as AbortController | undefined,

    async onPlayerApiReady(api: MusicPlayer) {
      this.controller?.abort();
      const { signal } = (this.controller = new AbortController());

      const watcher = watchOutputs(await getNamedOutputs());
      if (signal.aborted) return;

      const check = async () => {
        const isUnplugged = watcher.isUnplugged(await getOutputs(), Date.now());
        // Playing or loading
        if (
          isUnplugged &&
          !signal.aborted &&
          [1, 3].includes(api.getPlayerState())
        ) {
          api.pauseVideo();
        }
      };

      let timer: number | undefined;
      signal.addEventListener('abort', () => clearTimeout(timer));
      navigator.mediaDevices.addEventListener(
        'devicechange',
        () => {
          // Now, because Custom Output Device moves to another one right after
          const audio = getSongAudio()?.audioContext as
            | { sinkId?: unknown }
            | undefined;
          watcher.noteUse(audio?.sinkId ?? '', Date.now());
          clearTimeout(timer);
          timer = window.setTimeout(check, SETTLE_MS);
        },
        { signal },
      );
    },

    stop() {
      this.controller?.abort();
    },
  },
});
