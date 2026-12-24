import '@total-typescript/ts-reset';

import type * as config from './config';
import type { pageOptions } from './page-access';
import type { VideoDataChanged } from '@/types/video-data-changed';
import type is from '@/utils/is-in-window';
import type { ipcRenderer as electronIpcRenderer } from 'electron';
import type { trustedTypes } from 'trusted-types';

type PageConfigKey =
  | `options.${(typeof pageOptions)[number]}`
  | `plugins.${string}`;

declare global {
  interface Compressor {
    audioSource: AudioNode;
    audioContext: AudioContext;
  }

  interface DocumentEventMap {
    'peard:audio-can-play': CustomEvent<Compressor>;
    'videodatachange': CustomEvent<VideoDataChanged>;
  }

  interface Window {
    trustedTypes?: typeof trustedTypes;
    ipcRenderer: Pick<
      typeof electronIpcRenderer,
      'on' | 'send' | 'invoke' | 'removeAllListeners'
    >;
    mainConfig: {
      get: <Key extends PageConfigKey>(
        key: Key,
      ) => ReturnType<typeof config.get<Key>>;
      plugins: Pick<
        typeof config.plugins,
        'getPlugins' | 'isEnabled' | 'setOptions'
      >;
    };
    electronIs: typeof is;
    /**
     * Internal variable (Last interaction time)
     */
    _lact: number;
    download: () => void;
    togglePictureInPicture: () => void;
    reload: () => void;
  }
}

