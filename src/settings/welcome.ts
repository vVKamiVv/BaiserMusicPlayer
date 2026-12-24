import { app, screen, type BrowserWindow } from 'electron';
import is from 'electron-is';

import * as config from '@/config';
import { APPLICATION_NAME, t } from '@/i18n';
import { listThemes, setTheme } from '@/themes';
import { hasTray, setUpTray } from '@/tray';

import { createWindow } from './window';

export type WelcomeState = {
  language: string;
  texts: Record<'later' | 'start' | 'text' | 'title', string>;
  choices: { name: string; hint: string; isOn: boolean }[];
};

type Choice = {
  name: string;
  hint: string;
  isOn: boolean;
  set: (on: boolean) => void;
};

const THEME = 'Baiser Nocturne';

const getChoices = async (win: BrowserWindow): Promise<Choice[]> => {
  const plugin = async (id: string, hint: string): Promise<Choice> => ({
    name: t(`plugins.${id}.name`),
    hint,
    isOn: await config.plugins.isEnabled(id),
    // Not `enable`: with "Restart on config changes", each one would restart BMP
    set: (enabled) => config.plugins.setOptions(id, { enabled }, []),
  });

  return [
    await plugin('do-not-track', t('main.welcome.hints.ad-blocker')),
    await plugin('normalize-volume', t('main.welcome.hints.normalize-volume')),
    await plugin('synced-lyrics', t('main.welcome.hints.synced-lyrics')),
    {
      name: t('main.welcome.tray'),
      hint: t('main.welcome.hints.tray'),
      isOn: hasTray(),
      set(on) {
        config.set('options.tray', on);
        // Without the icon, a hidden window could not be opened
        if (!on) {
          config.set('options.appVisible', true);
          if (!win.isVisible()) win.show();
          app.dock?.show();
        }
        setUpTray(app, win);
      },
    },
    {
      name: THEME,
      hint: t('main.welcome.hints.theme'),
      isOn: listThemes().some(({ file, active }) => active && file === THEME),
      set: (on) => setTheme(THEME, on),
    },
  ];
};

let welcomeWindow: BrowserWindow | undefined;

/** Shown at the first start, and later from the menu */
export const openWelcome = (mainWindow: BrowserWindow, isFirst = false) => {
  if (welcomeWindow) {
    welcomeWindow.focus();
    return;
  }

  const area = screen.getDisplayMatching(mainWindow.getNormalBounds()).workArea;
  const width = Math.min(520, area.width);
  const height = Math.min(570, area.height);
  const win = createWindow(
    {
      parent: mainWindow,
      width,
      height,
      x: Math.round(area.x + (area.width - width) / 2),
      y: Math.round(area.y + (area.height - height) / 2),
      minimizable: false,
      maximizable: false,
      title: t('main.menu.welcome'),
      ...(!is.linux() && {
        titleBarStyle: 'hidden',
        titleBarOverlay: { color: '#0000', symbolColor: '#fff', height: 40 },
      }),
    },
    'welcome',
  );
  welcomeWindow = win;
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => {
    welcomeWindow = undefined;
  });

  const { ipc } = win.webContents;
  ipc.handle('welcome:get', async (): Promise<WelcomeState> => {
    const choices = await getChoices(mainWindow);
    // Only a suggestion until "Start" is pressed
    if (isFirst) choices[0].isOn = true;
    return {
      language: config.get('options.language') ?? 'en',
      texts: {
        later: t('main.welcome.later'),
        start: t('main.welcome.start'),
        text: t('main.welcome.text'),
        title: t('main.welcome.title', { applicationName: APPLICATION_NAME }),
      },
      choices: choices.map(({ name, hint, isOn }) => ({ name, hint, isOn })),
    };
  });
  ipc.once('welcome:start', async (_, wanted: boolean[]) => {
    const choices = await getChoices(mainWindow);
    for (const [index, { isOn, set }] of choices.entries()) {
      if (wanted[index] !== isOn) set(wanted[index]);
    }
    win.close();
  });
};
