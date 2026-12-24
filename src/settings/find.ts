import { WebContentsView, type BrowserWindow, type Result } from 'electron';
import is from 'electron-is';

import * as config from '@/config';
import { t } from '@/i18n';

import { isFindShortcut } from './find-shortcut';
import { loadPage, webPreferencesFor } from './window';

export type FindState = {
  language: string;
  texts: Record<'close' | 'next' | 'previous' | 'title', string>;
};

const WIDTH = 360;
const HEIGHT = 48;
/** Below the top bar of YouTube Music, also with the in-app menu above it */
const TOP = 104;
const MARGIN = 24;

let openBar: (() => void) | undefined;

export const openFind = () => openBar?.();

/** A page of its own on top of YouTube's, so the search can't find its own text */
export const setupFind = (win: BrowserWindow) => {
  const page = win.webContents;
  let view: WebContentsView | undefined;
  let request = 0;

  const place = () => {
    const [width] = win.getContentSize();
    const barWidth = Math.min(WIDTH, width - 2 * MARGIN);
    view?.setBounds({
      x: width - barWidth - MARGIN,
      y: TOP,
      width: barWidth,
      height: HEIGHT,
    });
  };

  const showResult = (_: unknown, result: Result) => {
    if (result.requestId !== request || !result.finalUpdate) return;
    view?.webContents.send(
      'find:result',
      result.matches ? result.activeMatchOrdinal : 0,
      result.matches,
    );
  };

  const close = () => {
    if (!view) return;
    const { webContents } = view;
    if (!win.isDestroyed()) {
      win.off('resize', place);
      win.contentView.removeChildView(view);
      page.off('found-in-page', showResult);
      page.off('did-navigate', close);
      page.stopFindInPage('clearSelection');
      page.focus();
    }
    view = undefined;
    webContents.close();
  };

  openBar = () => {
    if (view) {
      view.webContents.focus();
      view.webContents.send('find:select');
      return;
    }

    view = new WebContentsView({ webPreferences: webPreferencesFor('find') });
    const { webContents } = view;
    view.setBackgroundColor('#121212');
    place();
    win.contentView.addChildView(view);
    win.on('resize', place);
    page.on('found-in-page', showResult);
    // A new page has nothing to go on with
    page.on('did-navigate', close);

    const { ipc } = webContents;
    ipc.handle('find:get', (): FindState => ({
      language: config.get('options.language') ?? 'en',
      texts: {
        close: t('main.find.close'),
        next: t('main.find.next'),
        previous: t('main.find.previous'),
        title: t('main.menu.view.submenu.find'),
      },
    }));
    ipc.on(
      'find:search',
      (_, text: string, forward: boolean, isNew: boolean) => {
        if (text) {
          request = page.findInPage(text, { forward, findNext: isNew });
        } else {
          // Its answer would come after the bar was emptied
          request = 0;
          page.stopFindInPage('clearSelection');
        }
      },
    );
    ipc.on('find:close', close);

    loadPage(webContents);
    // Now, so the next letter is no shortcut of YouTube Music, and once the page can take it
    webContents.focus();
    webContents.once('did-finish-load', () => webContents.focus());
  };

  // YouTube Music ignores Ctrl and would open the full screen with F
  page.on('before-input-event', (event, input) => {
    if (!isFindShortcut(input, is.macOS())) return;
    // It would cover the small video
    const pip = config.plugins.getOptions<{
      enabled?: boolean;
      isInPiP?: boolean;
    }>('picture-in-picture');
    if (pip?.enabled && pip.isInPiP) return;
    event.preventDefault();
    openFind();
  });
  win.on('closed', () => {
    openBar = undefined;
    close();
  });
};
