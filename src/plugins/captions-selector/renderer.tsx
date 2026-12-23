import { createSignal, Show } from 'solid-js';
import { render } from 'solid-js/web';

import { t } from '@/i18n';
import { createAddToToastAction } from '@/plugins/utils/renderer';
import { createRenderer } from '@/utils';

import {
  CaptionsSettingButton,
  MiniplayerCaptionsButton,
} from './templates/captions-settings-template';
import { autoloadCaptions, getCaptionTracks, hasCaptions } from './tracks';

import type { MusicPlayer } from '@/types/music-player';
import type { AppElement } from '@/types/queue';

export interface LanguageOptions {
  displayName: string;
  id: string | null;
  is_default: boolean;
  is_servable: boolean;
  is_translateable: boolean;
  kind: string;
  languageCode: string; // 2 length
  languageName: string;
  name: string | null;
  vss_id: string;
}

export interface CaptionsSelectorConfig {
  enabled: boolean;
  disableCaptions: boolean;
  autoload: boolean;
  lastCaptionsCode: string;
}

const [hidden, setHidden] = createSignal(false);
let disposeButton: (() => void) | undefined;
let stopAutoload: (() => void) | undefined;

const attachButton = (button: HTMLElement) => {
  if (button.isConnected) return;

  const oldPlayerButtons = document.querySelector('.right-controls-buttons');
  if (oldPlayerButtons) oldPlayerButtons.append(button);
  else {
    document
      .querySelector('ytmusic-miniplayer .ytMusicMiniPlayerVolumeWrapper')
      ?.before(button);
  }
};

export default createRenderer<
  {
    captionsSettingsButton?: HTMLElement;
    api: MusicPlayer | null;
    config: CaptionsSelectorConfig | null;
    videoChangeListener: () => void;
  },
  CaptionsSelectorConfig
>({
  api: null,
  config: null,
  videoChangeListener() {
    stopAutoload?.();

    if (this.config?.disableCaptions) {
      setTimeout(() => this.api!.unloadModule('captions'), 100);
      setHidden(true);
      return;
    }

    attachButton(this.captionsSettingsButton!);

    const captioned = hasCaptions(this.api!);
    setHidden(!captioned);

    if (captioned && this.config?.autoload && this.config.lastCaptionsCode) {
      stopAutoload = autoloadCaptions(this.api!, this.config.lastCaptionsCode);
    }
  },
  async start({ getConfig }) {
    this.config = await getConfig();
  },
  stop() {
    stopAutoload?.();
    this.api?.unloadModule('captions');
    document
      .querySelector('video')
      ?.removeEventListener('peard:src-changed', this.videoChangeListener);
    disposeButton?.();
    this.captionsSettingsButton?.remove();
  },
  onPlayerApiReady(playerApi, { ipc, setConfig }) {
    this.api = playerApi;

    // Its own element: disposing empties the element that was rendered into
    this.captionsSettingsButton = document.createElement('div');
    this.captionsSettingsButton.style.display = 'contents';

    const Button = document.querySelector('ytmusic-miniplayer')
      ? MiniplayerCaptionsButton
      : CaptionsSettingButton;

    disposeButton = render(
      () => (
        <Show when={!hidden()}>
          <Button
            label={t('plugins.captions-selector.templates.title')}
            onClick={async () => {
              const appApi = document.querySelector<AppElement>('ytmusic-app');
              const captionTracks = getCaptionTracks(playerApi);

              if (captionTracks.length) {
                const currentCaptionTrack =
                  playerApi.getOption<LanguageOptions>('captions', 'track');

                let currentIndex = currentCaptionTrack
                  ? captionTracks.indexOf(
                      captionTracks.find(
                        (track) =>
                          track.languageCode ===
                          currentCaptionTrack.languageCode,
                      )!,
                    )
                  : null;

                const captionLabels = [
                  ...captionTracks.map((track) => track.displayName),
                  'None',
                ];

                currentIndex = (await ipc.invoke(
                  'peard:captions-selector',
                  captionLabels,
                  currentIndex,
                )) as number;
                if (currentIndex === null) {
                  return;
                }

                const newCaptions = captionTracks[currentIndex];
                // Saving skips undefined values, which would keep the last language
                setConfig({
                  lastCaptionsCode: newCaptions?.languageCode ?? '',
                });
                if (newCaptions) {
                  playerApi.setOption('captions', 'track', {
                    languageCode: newCaptions.languageCode,
                  });
                  appApi?.handleAddToToastAction?.(
                    createAddToToastAction(
                      t('plugins.captions-selector.toast.caption-changed', {
                        language: newCaptions.displayName,
                      }),
                    ),
                  );
                } else {
                  playerApi.setOption('captions', 'track', {});
                  appApi?.handleAddToToastAction?.(
                    createAddToToastAction(
                      t('plugins.captions-selector.toast.caption-disabled'),
                    ),
                  );
                }

                setTimeout(() => playerApi.playVideo());
              } else {
                appApi?.handleAddToToastAction?.(
                  createAddToToastAction(
                    t('plugins.captions-selector.toast.no-captions'),
                  ),
                );
              }
            }}
          />
        </Show>
      ),
      this.captionsSettingsButton,
    );

    document
      .querySelector('video')
      ?.addEventListener('peard:src-changed', this.videoChangeListener);
    // A song may be playing already when the plugin is switched on
    this.videoChangeListener();
  },
  onConfigChange(newConfig) {
    this.config = newConfig;
  },
});
