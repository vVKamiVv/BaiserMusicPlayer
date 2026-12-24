import { app, screen } from 'electron';

import * as appConfig from '@/config';

import { getPiPBounds, MIN_WIDTH } from './bounds';

import type { PictureInPicturePluginConfig } from './index';
import type { BackendContext } from '@/types/contexts';

let config: PictureInPicturePluginConfig;

export const onMainLoad = async ({
  window,
  getConfig,
  setConfig,
  ipc: { send, on },
}: BackendContext<PictureInPicturePluginConfig>) => {
  let isInPiP = false;
  let originalPosition: number[];
  let originalSize: number[];
  let originalMinimumSize: number[];
  let originalFullScreen: boolean;
  let originalMaximized: boolean;
  // true while this plugin moves/resizes the window itself
  let isSettingBounds = false;
  // Width / height of the cover or video that is playing
  let ratio = 1;

  const pipPosition = () =>
    (config.savePosition && config['pip-position']) || [10, 10];
  const pipSize = () => (config.saveSize && config['pip-size']) || [450, 275];

  // Gives the mini player the shape of its picture and keeps it on the screen
  const setPiPBounds = (x: number, y: number, width: number) => {
    const { workArea } = screen.getDisplayMatching({
      x,
      y,
      width,
      height: Math.round(width / ratio),
    });

    window.setMinimumSize(MIN_WIDTH, Math.round(MIN_WIDTH / ratio));
    window.setAspectRatio(ratio);
    window.setBounds(getPiPBounds(x, y, width, ratio, workArea));
  };

  const togglePiP = () => {
    isSettingBounds = true;
    isInPiP = !isInPiP;
    setConfig({ isInPiP });

    if (isInPiP) {
      originalFullScreen = window.isFullScreen();
      if (originalFullScreen) {
        window.setFullScreen(false);
      }

      originalMaximized = window.isMaximized();
      if (originalMaximized) {
        window.unmaximize();
      }

      originalPosition = window.getPosition();
      originalSize = window.getSize();
      originalMinimumSize = window.getMinimumSize();

      window.webContents.addListener('before-input-event', blockShortcutsInPiP);

      window.setMaximizable(false);
      window.setFullScreenable(false);

      send('peard:pip-toggle', true);

      app.dock?.hide();
      window.setVisibleOnAllWorkspaces(true, {
        visibleOnFullScreen: true,
      });
      app.dock?.show();
      if (config.alwaysOnTop) {
        window.setAlwaysOnTop(true, 'screen-saver', 1);
      }

      const [x, y] = pipPosition();
      setPiPBounds(x, y, pipSize()[0]);
    } else {
      window.webContents.removeListener(
        'before-input-event',
        blockShortcutsInPiP,
      );
      window.setMaximizable(true);
      window.setFullScreenable(true);

      send('peard:pip-toggle', false);

      window.setVisibleOnAllWorkspaces(false);
      window.setAlwaysOnTop(appConfig.get('options.alwaysOnTop'));

      window.setAspectRatio(0);
      window.setMinimumSize(originalMinimumSize[0], originalMinimumSize[1]);
      window.setPosition(originalPosition[0], originalPosition[1]);
      window.setSize(originalSize[0], originalSize[1]);

      if (originalFullScreen) {
        // Not at once: the page leaving its own fullscreen would undo it
        window.once('leave-html-full-screen', () =>
          setImmediate(() => window.setFullScreen(true)),
        );
      }

      if (originalMaximized) {
        window.maximize();
      }
    }

    window.setWindowButtonVisibility?.(!isInPiP);
    isSettingBounds = false;
  };

  const blockShortcutsInPiP = (
    event: Electron.Event,
    input: Electron.Input,
  ) => {
    const key = input.key.toLowerCase();

    if (key === 'f') {
      event.preventDefault();
    } else if (key === 'escape') {
      togglePiP();
      event.preventDefault();
    }
  };

  config ??= await getConfig();
  setConfig({ isInPiP });
  on('plugin:toggle-picture-in-picture', () => {
    togglePiP();
  });
  on('plugin:picture-in-picture-ratio', (newRatio: number) => {
    if (Math.abs(newRatio - ratio) < 0.01) return;
    ratio = newRatio;
    if (isInPiP) {
      const { x, y, width } = window.getBounds();
      isSettingBounds = true;
      setPiPBounds(x, y, width);
      isSettingBounds = false;
    }
  });

  // Save only what the user does while the app window itself is the mini
  // player. `isInPiP` is the live state of this run: `config.isInPiP` was read
  // once at startup (stale after a crash while in PiP) and `useNativePiP` only
  // decides how videos are shown, the window still shrinks for songs without a
  // video. Bounds set by this plugin are skipped: the size reported back is
  // rounded at fractional scaling, so saving it grew the window on every open.
  window.on('move', () => {
    if (isInPiP && !isSettingBounds) {
      const [x, y] = window.getPosition();
      setConfig({ 'pip-position': [x, y] });
    }
  });

  window.on('resize', () => {
    if (isInPiP && !isSettingBounds) {
      const [width, height] = window.getSize();
      setConfig({ 'pip-size': [width, height] });
    }
  });
};

export const onConfigChange = (newConfig: PictureInPicturePluginConfig) => {
  config = newConfig;
};
