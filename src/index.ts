import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

import ErrorHtmlAsset from '@assets/error.html?asset';
import musicPlayerIcon from '@assets/icon.png?asset&asarUnpack';
import {
  enhanceWebRequest,
  type BetterSession,
} from '@jellybrick/electron-better-web-request';
import {
  BrowserWindow,
  app,
  screen,
  globalShortcut,
  session,
  shell,
  dialog,
  ipcMain,
  protocol,
  type BrowserWindowConstructorOptions,
} from 'electron';
import electronDebug from 'electron-debug';
import is from 'electron-is';
import unhandled from 'electron-unhandled';
import electronUpdater from 'electron-updater';
import { deepEqual } from 'fast-equals';
import { parse } from 'node-html-parser';
import originalFs from 'original-fs';
import { availableLanguages } from 'virtual:i18n';
import { allPlugins } from 'virtual:plugins';

import * as config from '@/config';
import { deepmerge } from '@/config/merge';
import {
  isInstalledCopy,
  portableExe,
  removeLeftovers,
} from '@/config/portable';
import { APPLICATION_NAME, loadI18n, setLanguage, t } from '@/i18n';
import {
  forceLoadMainPlugin,
  forceUnloadMainPlugin,
  getAllLoadedMainPlugins,
  loadAllMainPlugins,
} from '@/loader/main';
import { refreshMenu, setApplicationMenu } from '@/menu';
import {
  opensInBrowser,
  pageOptions,
  pluginsSavingFromPage,
} from '@/page-access';
import { defaultAuthProxyConfig } from '@/plugins/auth-proxy-adapter/config';
import {
  shouldAutoCast,
  type AutoCastSettings,
} from '@/plugins/chromecast/auto-cast';
import { restart, setupAppControls } from '@/providers/app-controls';
import { downloadUpdate } from '@/providers/app-update';
import { setupLastSong } from '@/providers/last-song';
import {
  handleProtocol,
  setupProtocolHandler,
} from '@/providers/protocol-handler';
import { commandFromLink } from '@/providers/protocol-link';
import { setupSongInfo } from '@/providers/song-info';
import { setupFind } from '@/settings/find';
import { openWelcome } from '@/settings/welcome';
import {
  isSettingsFocused,
  setupSettings,
  waitingOptions,
} from '@/settings/window';
import { setupThemes } from '@/themes';
import { hasTray, setUpTray } from '@/tray';
import { LoggerPrefix } from '@/utils';

import packageJson from '../package.json';

import type { ShortcutsPluginConfig } from '@/plugins/shortcuts';
import type { PluginConfig } from '@/types/plugins';

// Catch errors and log them
unhandled({
  logger: console.error,
  showDialog: false,
});

// How long to wait for the page to paint before showing the window anyway.
const EARLY_SHOW_DELAY = 500;

// Prevent window being garbage collected
let mainWindow: Electron.BrowserWindow | null;
electronUpdater.autoUpdater.autoDownload = false;

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.exit();
}

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'http',
    privileges: {
      standard: true,
      bypassCSP: true,
      allowServiceWorkers: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
      codeCache: true,
    },
  },
  {
    scheme: 'https',
    privileges: {
      standard: true,
      bypassCSP: true,
      allowServiceWorkers: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
      codeCache: true,
    },
  },
  { scheme: 'mailto', privileges: { standard: true } },
]);

// Ozone platform hint: Required for Wayland support
app.commandLine.appendSwitch('ozone-platform-hint', 'auto');

// SharedArrayBuffer: Required for downloader (@ffmpeg/core-mt)
// OverlayScrollbar: Required for overlay scrollbars
// UseOzonePlatform: Required for Wayland support
// WaylandWindowDecorations: Required for Wayland decorations
app.commandLine.appendSwitch(
  'enable-features',
  'OverlayScrollbar,SharedArrayBuffer,UseOzonePlatform,WaylandWindowDecorations',
);

// Disable Fluent Scrollbar (for OverlayScrollbar)
const disabledFeatures = ['FluentScrollbar'];
let disableHardwareAcceleration = config.get(
  'options.disableHardwareAcceleration',
);

// Linux specific fixes
if (is.linux()) {
  // Stops chromium from launching its own MPRIS service
  if (await config.plugins.isEnabled('shortcuts')) {
    disabledFeatures.push('MediaSessionService');
  }

  // https://github.com/electron/electron/issues/15947
  if (await config.plugins.isEnabled('transparent-player')) {
    disableHardwareAcceleration = true;
    app.commandLine.appendSwitch('enable-transparent-visuals');
    app.commandLine.appendSwitch('enable-unsafe-swiftshader');
  }

  // Overrides WM_CLASS for X11 to correspond to icon filename
  app.setName('com.github.vvkamivv.baiser-music-player');
  // for wayland
  app.commandLine.appendSwitch(
    'class',
    'com.github.vvkamivv.baiser-music-player',
  );
}

// Windows/macOS: Chromium's HardwareMediaKeyHandling intercepts the hardware
// media keys before Electron's globalShortcut can receive them, so the shortcuts
// plugin's "Override media keys" option has no effect. Release the keys to
// globalShortcut when that option is enabled (Linux uses MPRIS instead).
//
// This must stay synchronous: the ESM entry point is loaded asynchronously, so
// a top-level `await` here would let the `ready` event fire before the
// `disable-features` switch below is applied, and Chromium would silently
// ignore it. Read the stored config directly instead of `await isEnabled(...)`.
if (!is.linux()) {
  const shortcutsConfig =
    config.plugins.getOptions<ShortcutsPluginConfig>('shortcuts');
  if (shortcutsConfig?.enabled && shortcutsConfig?.overrideMediaKeys) {
    disabledFeatures.push('HardwareMediaKeyHandling');
  }
}

if (disableHardwareAcceleration) {
  if (is.dev()) console.log('Disabling hardware acceleration');
  app.disableHardwareAcceleration();
}

// Apply disabled features
app.commandLine.appendSwitch('disable-features', disabledFeatures.join(','));

if (config.get('options.proxy')) {
  const authProxyEnabled = await config.plugins.isEnabled('auth-proxy-adapter');

  let proxyToUse = '';
  if (authProxyEnabled) {
    // Use proxy from Auth-Proxy-Adapter plugin
    const authProxyConfig = deepmerge(
      defaultAuthProxyConfig,
      config.get('plugins.auth-proxy-adapter') ?? {},
    ) as typeof defaultAuthProxyConfig;

    const hostname =
      authProxyConfig.hostname || defaultAuthProxyConfig.hostname;
    const port = Number(authProxyConfig.port) || defaultAuthProxyConfig.port;
    proxyToUse = `socks5://${hostname}:${port}`;
  } else if (config.get('options.proxy')) {
    // Use global proxy settings
    proxyToUse = config.get('options.proxy');
  }
  console.log(
    LoggerPrefix,
    // Without the name and password
    `Using proxy: ${proxyToUse.replace(/^(\w+:\/\/)?.*@/, '$1')}`,
  );
  app.commandLine.appendSwitch('proxy-server', proxyToUse);
}

// Adds debug features like hotkeys for triggering dev tools and reload
electronDebug({
  showDevTools: false, // Disable automatic devTools on new window
});

let icon = 'assets/icon.png';
if (process.platform === 'win32') {
  icon = 'assets/generated/icons/win/icon.ico';
}

// Without this, Electron's default About panel shows the raw app id instead of a proper name, and no icon.
app.setAboutPanelOptions({
  applicationName: APPLICATION_NAME,
  applicationVersion: app.getVersion(),
  iconPath: musicPlayerIcon,
  copyright: `By ${packageJson.author.name}, based on Pear Desktop by th-ch and contributors (MIT)`,
  website: packageJson.author.url,
});

function onClosed() {
  // Dereference the window
  // For multiple Windows store them in an array
  mainWindow = null;
}

const initHook = async (win: BrowserWindow) => {
  const allPluginStubs = await allPlugins();

  ipcMain.handle('peard:get-config', (_, id: string) => {
    if (!allPluginStubs[id]?.inWindow) {
      throw new Error(`The page may not read the settings of ${id}`);
    }
    return deepmerge(
      allPluginStubs[id].config ?? { enabled: false },
      config.get(`plugins.${id}`) ?? {},
    ) as PluginConfig;
  });
  ipcMain.handle(
    'peard:set-config',
    (_, name: string, { enabled: _enabled, ...obj }: Partial<PluginConfig>) => {
      if (!pluginsSavingFromPage.has(name)) {
        throw new Error(`The page may not change the settings of ${name}`);
      }
      config.setPartial(`plugins.${name}`, obj, allPluginStubs[name].config);
    },
  );
  ipcMain.on('peard:get-page-config', (event) => {
    const options = config.get('options');
    event.returnValue = {
      options: Object.fromEntries(
        pageOptions.map((key) => [key, options[key]]),
      ),
      plugins: Object.fromEntries(
        Object.entries(config.plugins.getPlugins()).filter(
          ([id]) => allPluginStubs[id]?.inWindow,
        ),
      ),
    };
  });

  config.watch((newValue, oldValue) => {
    const newPluginConfigList = (newValue?.plugins ?? {}) as Record<
      string,
      unknown
    >;
    const oldPluginConfigList = (oldValue?.plugins ?? {}) as Record<
      string,
      unknown
    >;

    Object.entries(newPluginConfigList).forEach(([id, newPluginConfig]) => {
      const isEqual = deepEqual(oldPluginConfigList[id], newPluginConfig);

      if (!isEqual) {
        const oldConfig = oldPluginConfigList[id] as PluginConfig;
        const config = deepmerge(
          allPluginStubs[id].config ?? { enabled: false },
          newPluginConfig ?? {},
        ) as PluginConfig;

        if (config.enabled !== oldConfig?.enabled) {
          if (config.enabled) {
            win.webContents.send('plugin:enable', id);
            ipcMain.emit('plugin:enable', id);
            forceLoadMainPlugin(id, win);
          } else {
            win.webContents.send('plugin:unload', id);
            ipcMain.emit('plugin:unload', id);
            forceUnloadMainPlugin(id, win);
          }

          // The settings window has a button for that instead
          if (allPluginStubs[id]?.restartNeeded && !isSettingsFocused()) {
            const plugin = allPluginStubs[id];
            const pluginName = plugin?.name?.() ?? id;
            showNeedToRestartDialog(
              pluginName,
              t('main.dialog.need-to-restart.detail', { pluginName }),
            );
          }
        }

        const mainPlugin = getAllLoadedMainPlugins()[id];
        if (mainPlugin) {
          if (config.enabled && typeof mainPlugin.backend !== 'function') {
            mainPlugin.backend?.onConfigChange?.call(
              mainPlugin.backend,
              config,
            );
          }
        }

        win.webContents.send('config-changed', id, config);
      }
    });

    if (isSettingsFocused() || config.get('options.restartOnConfigChanges')) {
      return;
    }
    const options = newValue?.options as Record<string, unknown> | undefined;
    const oldOptions = oldValue?.options as Record<string, unknown> | undefined;
    for (const [key, name] of waitingOptions()) {
      if (options?.[key] !== oldOptions?.[key]) showNeedToRestartDialog(name);
    }
  });
};

const showNeedToRestartDialog = (pluginName: string, detail?: string) => {
  const dialogOptions: Electron.MessageBoxOptions = {
    type: 'info',
    buttons: [
      t('main.dialog.need-to-restart.buttons.restart-now'),
      t('main.dialog.need-to-restart.buttons.later'),
    ],
    title: t('main.dialog.need-to-restart.title'),
    message: t('main.dialog.need-to-restart.message', { pluginName }),
    detail,
    defaultId: 0,
    cancelId: 1,
  };

  let dialogPromise: Promise<Electron.MessageBoxReturnValue>;
  if (mainWindow) {
    dialogPromise = dialog.showMessageBox(mainWindow, dialogOptions);
  } else {
    dialogPromise = dialog.showMessageBox(dialogOptions);
  }

  dialogPromise.then((dialogOutput) => {
    switch (dialogOutput.response) {
      case 0: {
        restart();
        break;
      }

      // Ignore
      default: {
        break;
      }
    }
  });
};

function initTheme(win: BrowserWindow) {
  setupThemes(win);

  win.webContents.once('did-finish-load', () => {
    if (is.dev()) {
      console.debug(LoggerPrefix, t('main.console.did-finish-load.dev-tools'));
      win.webContents.openDevTools();
    }
  });
}

async function createMainWindow() {
  const windowSize = config.get('window-size');
  const windowMaximized = config.get('window-maximized');
  const windowPosition: Electron.Point = config.get('window-position');
  const useInlineMenu = await config.plugins.isEnabled('in-app-menu');

  const defaultTitleBarOverlayOptions: Electron.TitleBarOverlay = {
    color: '#00000000',
    symbolColor: '#ffffff',
    height: 32,
  };

  const decorations: Partial<BrowserWindowConstructorOptions> = {
    frame: !is.macOS() && !useInlineMenu,
    titleBarOverlay: defaultTitleBarOverlayOptions,
    titleBarStyle: useInlineMenu
      ? 'hidden'
      : is.macOS()
        ? 'hiddenInset'
        : 'default',
    autoHideMenuBar: config.get('options.hideMenu'),
  };

  // Note: on linux, for some weird reason, having these extra properties with 'frame: false' does not work
  if (is.linux() && useInlineMenu) {
    delete decorations.titleBarOverlay;
    delete decorations.titleBarStyle;
  }

  const electronWindowSettings: Electron.BrowserWindowConstructorOptions = {
    icon,
    width: windowSize.width,
    height: windowSize.height,
    minWidth: 325,
    minHeight: 425,
    backgroundColor: '#000',
    show: false,
    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, '..', 'preload', 'preload.cjs'),
      sandbox: true,
    },
    ...decorations,
  };

  const win = new BrowserWindow(electronWindowSettings);
  const keepLinksOut = ({ webContents }: BrowserWindow) => {
    webContents.setWindowOpenHandler(({ url }) => {
      if (!opensInBrowser(url)) return { action: 'allow' };
      shell.openExternal(url).catch(console.error);
      return { action: 'deny' };
    });
    webContents.on('did-create-window', keepLinksOut);
  };
  keepLinksOut(win);

  await initHook(win);
  initTheme(win);

  await loadAllMainPlugins(win);

  if (windowPosition) {
    const { x: windowX, y: windowY } = windowPosition;
    const winSize = win.getSize();
    const display = screen.getDisplayNearestPoint(windowPosition);
    const primaryDisplay = screen.getPrimaryDisplay();

    const scaleFactor = is.windows()
      ? primaryDisplay.scaleFactor / display.scaleFactor
      : 1;
    const scaledWidth = Math.floor(windowSize.width * scaleFactor);
    const scaledHeight = Math.floor(windowSize.height * scaleFactor);

    const scaledX = windowX;
    const scaledY = windowY;

    if (
      scaledX + scaledWidth / 2 < display.bounds.x - 8 || // Left
      scaledX + scaledWidth / 2 > display.bounds.x + display.bounds.width || // Right
      scaledY < display.bounds.y - 8 || // Top
      scaledY + scaledHeight / 2 > display.bounds.y + display.bounds.height // Bottom
    ) {
      // Window is offscreen
      if (is.dev()) {
        console.warn(
          LoggerPrefix,
          t('main.console.window.tried-to-render-offscreen', {
            windowSize: String(winSize),
            displaySize: JSON.stringify(display.bounds),
            position: JSON.stringify(windowPosition),
          }),
        );
      }
    } else {
      win.setSize(scaledWidth, scaledHeight);
      win.setPosition(scaledX, scaledY);
    }
  }

  if (windowMaximized && config.get('options.appVisible')) {
    win.maximize();
  }

  if (config.get('options.alwaysOnTop')) {
    win.setAlwaysOnTop(true);
  }

  const castStartupConfig =
    config.plugins.getOptions<AutoCastSettings>('chromecast');
  const autoCastOnStartup = shouldAutoCast(castStartupConfig);
  // Start at the idle home page while the Cast backend tries the last receiver.
  // If it cannot connect, the Cast bridge restores the saved local URL.
  const urlToLoad = autoCastOnStartup
    ? config.defaultConfig.url
    : config.get('options.resumeOnStart')
      ? config.get('url')
      : config.defaultConfig.url;
  win.on('closed', onClosed);

  let boundsTimer: NodeJS.Timeout | undefined;

  const saveBounds = () => {
    clearTimeout(boundsTimer);
    boundsTimer = undefined;
    const pip = config.plugins.getOptions<{
      enabled?: boolean;
      isInPiP?: boolean;
    }>('picture-in-picture');
    // Not how the window should look at the next start
    if (win.isFullScreen() || win.isMinimized()) return;
    if (pip?.enabled && pip.isInPiP) return;

    const isMaximized = win.isMaximized();
    config.set('window-maximized', isMaximized);
    if (isMaximized) return;

    const { x, y, width, height } = win.getBounds();
    config.set('window-position', { x, y });
    config.set('window-size', { width, height });
  };
  const saveBoundsSoon = () => {
    clearTimeout(boundsTimer);
    boundsTimer = setTimeout(saveBounds, 600);
  };

  win.on('move', saveBoundsSoon);
  win.on('resize', saveBoundsSoon);
  win.on('close', () => {
    if (boundsTimer) saveBounds();
  });

  win.webContents.on('render-process-gone', (_event, details) => {
    showCrashDialog(win, details);
  });

  // 'ready-to-show' only fires once the remote page has painted, which takes
  // seconds on a cold start. The window paints its own background colour
  // already, so show it as soon as either that or a short timer fires.
  const showWindow = () => {
    if (win.isDestroyed() || win.isVisible()) return;
    if (config.get('options.appVisible')) {
      win.show();
    }
  };

  win.once('ready-to-show', showWindow);
  const earlyShowTimer = setTimeout(showWindow, EARLY_SHOW_DELAY);
  win.once('show', () => clearTimeout(earlyShowTimer));
  win.once('closed', () => clearTimeout(earlyShowTimer));

  removeContentSecurityPolicy();

  win.webContents.on('dom-ready', () => {
    if (useInlineMenu && is.windows()) {
      win.setTitleBarOverlay({
        ...defaultTitleBarOverlayOptions,
        height: Math.floor(
          defaultTitleBarOverlayOptions.height! *
            win.webContents.getZoomFactor(),
        ),
      });
    }
  });
  win.webContents.on('will-redirect', (event) => {
    const url = URL.parse(event.url);

    // Workarounds for regions where YTM is restricted
    if (
      url &&
      url.hostname.endsWith('\u0079\u006f\u0075\u0074\u0075\u0062\u0065.com') &&
      url.pathname === '/premium'
    ) {
      event.preventDefault();

      win.webContents.loadURL(
        'https://accounts.google.com/ServiceLogin?ltmpl=music&service=\u0079\u006f\u0075\u0074\u0075\u0062\u0065&continue=https%3A%2F%2Fwww.\u0079\u006f\u0075\u0074\u0075\u0062\u0065.com%2Fsignin%3Faction_handle_signin%3Dtrue%26next%3Dhttps%253A%252F%252Fmusic.\u0079\u006f\u0075\u0074\u0075\u0062\u0065.com%252F',
      );
    }
  });

  win.webContents.loadURL(urlToLoad);

  return win;
}

app.once('browser-window-created', (_event, win) => {
  if (config.get('options.overrideUserAgent')) {
    // User agents are from https://developers.whatismybrowser.com/useragents/explore/
    const originalUserAgent = win.webContents.userAgent;
    const userAgents = {
      mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.6723.152 Safari/537.36',
      windows:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.6723.152 Safari/537.36',
      linux:
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.6723.152 Safari/537.36',
    };

    const updatedUserAgent = is.macOS()
      ? userAgents.mac
      : is.windows()
        ? userAgents.windows
        : userAgents.linux;

    win.webContents.userAgent = updatedUserAgent;
    app.userAgentFallback = updatedUserAgent;

    // Filtered so other requests skip the round trip through this process
    win.webContents.session.webRequest.onBeforeSendHeaders(
      { urls: ['https://accounts.google.com/*'] },
      (details, cb) => {
        // This will only happen if login failed, and "retry" was pressed
        if (
          win.webContents.getURL().startsWith('https://accounts.google.com')
        ) {
          details.requestHeaders['User-Agent'] = originalUserAgent;
        }

        cb({ requestHeaders: details.requestHeaders });
      },
    );
  }

  setupSongInfo(win);
  setupAppControls();

  win.webContents.on(
    'did-fail-load',
    (
      _event,
      errorCode,
      errorDescription,
      validatedURL,
      isMainFrame,
      frameProcessId,
      frameRoutingId,
    ) => {
      const log = JSON.stringify(
        {
          error: 'did-fail-load',
          errorCode,
          errorDescription,
          validatedURL,
          isMainFrame,
          frameProcessId,
          frameRoutingId,
        },
        null,
        '\t',
      );
      if (is.dev()) {
        console.log(log);
      }

      if (
        isMainFrame &&
        errorCode !== -3 &&
        // Workaround for #2435
        !URL.parse(validatedURL)?.hostname?.includes('doubleclick.net')
      ) {
        // -3 is a false positive
        win.webContents.send('log', log);
        win.webContents.loadFile(ErrorHtmlAsset);
      }
    },
  );

  win.webContents.on('will-prevent-unload', (event) => {
    event.preventDefault();
  });

  const customWindowTitle = config.get('options.customWindowTitle');

  if (customWindowTitle) {
    win.on('page-title-updated', (event) => {
      event.preventDefault();
      win.setTitle(customWindowTitle);
    });
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }

  // Unregister all shortcuts.
  globalShortcut.unregisterAll();
});

app.on('activate', async () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (mainWindow === null) {
    mainWindow = await createMainWindow();
  } else if (!mainWindow.isVisible()) {
    mainWindow.show();
  }
});

const getDefaultLocale = (locale: string) =>
  availableLanguages.includes(locale) ? locale : null;

app.whenReady().then(async () => {
  if (!config.get('options.language')) {
    const locale = getDefaultLocale(app.getLocale());
    if (locale) {
      config.set('options.language', locale);
    }
  }

  await loadI18n().then(async () => {
    await setLanguage(config.get('options.language') ?? 'en');
    console.log(LoggerPrefix, t('main.console.i18n.loaded'));
  });

  if (config.get('options.autoResetAppCache')) {
    // Clear cache after 20s
    const clearCacheTimeout = setTimeout(() => {
      if (is.dev()) {
        console.log(
          LoggerPrefix,
          t('main.console.when-ready.clearing-cache-after-20s'),
        );
      }

      session.defaultSession.clearCache();
      clearTimeout(clearCacheTimeout);
    }, 20_000);
  }

  // Register appID on windows
  if (is.windows()) {
    const appID = 'com.github.vvkamivv.baiser-music-player';
    app.setAppUserModelId(appID);
    const appLocation = process.execPath;
    const appData = app.getPath('appData');
    // Check shortcut validity if not in dev mode / running portable app
    if (
      !is.dev() &&
      !portableExe &&
      !appLocation.startsWith(path.join(appData, '..', 'Local', 'Temp'))
    ) {
      const shortcutPath = path.join(
        appData,
        'Microsoft',
        'Windows',
        'Start Menu',
        'Programs',
        `${APPLICATION_NAME}.lnk`,
      );
      try {
        // Check if shortcut is registered and valid
        const shortcutDetails = shell.readShortcutLink(shortcutPath); // Throw error if it doesn't exist yet
        if (
          shortcutDetails.target !== appLocation ||
          shortcutDetails.appUserModelId !== appID
        ) {
          // oxlint-disable-next-line typescript/only-throw-error
          throw 'needUpdate';
        }
      } catch (error) {
        // If not valid -> Register shortcut
        shell.writeShortcutLink(
          shortcutPath,
          error === 'needUpdate' ? 'update' : 'create',
          {
            target: appLocation,
            cwd: path.dirname(appLocation),
            description: APPLICATION_NAME,
            appUserModelId: appID,
          },
        );
      }
    }
  }

  ipcMain.on('get-renderer-script', (event) => {
    // Inject index.html file as string using insertAdjacentHTML
    // In dev mode, get string from process.env.VITE_DEV_SERVER_URL, else use fs.readFileSync
    if (is.dev() && process.env.ELECTRON_RENDERER_URL) {
      // HACK: to make vite work with electron renderer (supports hot reload)
      event.returnValue = [
        null,
        `
        console.log('${LoggerPrefix}', 'Loading vite from dev server');
        (async () => {
          await new Promise((resolve) => {
            if (document.readyState === 'loading') {
              console.log('${LoggerPrefix}', 'Waiting for DOM to load');
              document.addEventListener('DOMContentLoaded', () => resolve(), { once: true });
            } else {
              resolve();
            }
          });
          const viteScript = document.createElement('script');
          viteScript.type = 'module';
          viteScript.src = '${process.env.ELECTRON_RENDERER_URL}/@vite/client';
          const rendererScript = document.createElement('script');
          rendererScript.type = 'module';
          rendererScript.src = '${process.env.ELECTRON_RENDERER_URL}/renderer.ts';
          document.body.appendChild(viteScript);
          document.body.appendChild(rendererScript);
        })();
        0
      `,
      ];
    } else {
      const rendererPath = path.join(__dirname, '..', 'renderer');
      const indexHTML = parse(
        fs.readFileSync(path.join(rendererPath, 'index.html'), 'utf-8'),
      );
      const scriptSrc = indexHTML.querySelector('script')!;
      const scriptPath = path.join(
        rendererPath,
        scriptSrc.getAttribute('src')!,
      );
      const scriptString = fs.readFileSync(scriptPath, 'utf-8');
      event.returnValue = [
        url.pathToFileURL(scriptPath).toString(),
        scriptString + ';0',
      ];
    }
  });

  setupLastSong();
  mainWindow = await createMainWindow();
  await setApplicationMenu(mainWindow);
  await refreshMenu(mainWindow);
  await setupSettings(mainWindow, () => refreshMenu(mainWindow!));
  setupFind(mainWindow);
  setUpTray(app, mainWindow);
  if (config.isFirstStart) openWelcome(mainWindow, true);

  setupProtocolHandler(mainWindow);

  // BMP was started by a link: run it once the player can do something with it
  const firstCommand = commandFromLink(process.argv);
  if (firstCommand) {
    ipcMain.once('peard:player-api-loaded', () =>
      handleProtocol(...firstCommand),
    );
  }

  app.on('second-instance', (_, commandLine) => {
    const command = commandFromLink(commandLine);
    if (command) {
      if (is.dev()) {
        console.debug(
          LoggerPrefix,
          t('main.console.second-instance.receive-command', {
            command: command.join(' '),
          }),
        );
      }

      handleProtocol(...command);
      return;
    }

    if (!mainWindow) {
      return;
    }

    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }

    if (!mainWindow.isVisible()) {
      mainWindow.show();
    }

    mainWindow.focus();
  });

  // Autostart at login
  app.setLoginItemSettings({
    openAtLogin: config.get('options.startAtLogin'),
    path: portableExe,
  });

  if (portableExe) {
    removeLeftovers(process.execPath, originalFs.promises);
  }

  if (!is.dev()) {
    const checkForUpdates = () => {
      if (config.get('options.autoUpdates')) {
        electronUpdater.autoUpdater.checkForUpdatesAndNotify();
      }
    };
    setTimeout(checkForUpdates, 2000);
    // BMP may stay open for days
    setInterval(checkForUpdates, 24 * 60 * 60 * 1000);
    let shownVersion: string | undefined;
    electronUpdater.autoUpdater.on('update-available', ({ version }) => {
      if (version === shownVersion) return;
      shownVersion = version;
      const canInstall = isInstalledCopy(process.execPath);
      const downloadLink =
        'https://github.com/vVKamiVv/BaiserMusicPlayer/releases/latest';
      const dialogOptions: Electron.MessageBoxOptions = {
        type: 'info',
        buttons: [
          canInstall
            ? t('main.dialog.update-ready.buttons.later')
            : t('main.dialog.update-available.buttons.ok'),
          canInstall
            ? t('main.dialog.update-available.buttons.update')
            : t('main.dialog.update-available.buttons.download'),
          t('main.dialog.update-available.buttons.disable'),
        ],
        title: t('main.dialog.update-available.title'),
        message: t('main.dialog.update-available.message'),
        detail: canInstall
          ? t('main.dialog.update-available.detail-install', { version })
          : t('main.dialog.update-available.detail', { downloadLink }),
        defaultId: 1,
        cancelId: 0,
      };

      let dialogPromise: Promise<Electron.MessageBoxReturnValue>;
      if (mainWindow) {
        dialogPromise = dialog.showMessageBox(mainWindow, dialogOptions);
      } else {
        dialogPromise = dialog.showMessageBox(dialogOptions);
      }

      dialogPromise.then((dialogOutput) => {
        switch (dialogOutput.response) {
          // Download
          case 1: {
            if (canInstall) downloadUpdate(mainWindow, downloadLink);
            else shell.openExternal(downloadLink);
            break;
          }

          // Disable updates
          case 2: {
            config.set('options.autoUpdates', false);
            if (mainWindow) refreshMenu(mainWindow);
            break;
          }

          case 0: {
            break;
          }
        }
      });
    });
  }

  if (config.get('options.hideMenu') && !config.get('options.hideMenuWarned')) {
    dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: t('main.dialog.hide-menu-enabled.title'),
      message: t('main.dialog.hide-menu-enabled.message'),
      detail: t('main.dialog.hide-menu-enabled.detail'),
    });
    config.set('options.hideMenuWarned', true);
  }

  // Optimized for Mac OS X
  if (is.macOS() && !config.get('options.appVisible')) {
    app.dock?.hide();
  }

  let forceQuit = false;
  app.on('before-quit', () => {
    forceQuit = true;
  });

  mainWindow.on('close', (event) => {
    // Hide the window instead of quitting (quit is available in tray options)
    if (!forceQuit && (is.macOS() || hasTray())) {
      event.preventDefault();
      mainWindow!.hide();
    }
  });
});

function showCrashDialog(
  win: BrowserWindow,
  details: Electron.RenderProcessGoneDetails,
) {
  console.error(
    LoggerPrefix,
    t('main.console.unresponsive.details', {
      error: JSON.stringify(details, null, '\t'),
    }),
  );

  dialog
    .showMessageBox(win, {
      type: 'error',
      title: t('main.dialog.crashed.title'),
      message: t('main.dialog.crashed.message'),
      detail: t('main.dialog.crashed.detail'),
      buttons: [
        t('main.dialog.crashed.buttons.relaunch'),
        t('main.dialog.crashed.buttons.quit'),
      ],
      cancelId: 1,
    })
    .then(({ response }) => {
      if (response === 0) restart();
      else app.quit();
    });
}

function removeContentSecurityPolicy(
  betterSession: BetterSession = session.defaultSession as BetterSession,
) {
  // Allows defining multiple "onHeadersReceived" listeners
  // by enhancing the session.
  // Some plugins (e.g. adblocker) also define a "onHeadersReceived" listener
  enhanceWebRequest(betterSession);

  // Custom listener to tweak the content security policy
  betterSession.webRequest.onHeadersReceived((details, callback) => {
    details.responseHeaders ??= {};

    // prettier-ignore
    if (URL.parse(details.url)?.protocol === 'https:') {
      // Remove the content security policy
      delete details.responseHeaders['content-security-policy-report-only'];
      delete details.responseHeaders['Content-Security-Policy-Report-Only'];
      delete details.responseHeaders['content-security-policy'];
      delete details.responseHeaders['Content-Security-Policy'];

      if (
        !details.responseHeaders['access-control-allow-origin'] &&
        !details.responseHeaders['Access-Control-Allow-Origin']
      ) {
        details.responseHeaders['access-control-allow-origin'] = ['https://music.\u0079\u006f\u0075\u0074\u0075\u0062\u0065.com'];
      }
    }

    // Podcast/RSS audio streams from third-party hosts that omit CORS headers,
    // so the renderer's Web Audio graph silences it. Media is fetched in anonymous
    // (credential-less) CORS mode, so "*" is valid here, and it covers the whole
    // redirect chain since every hop passes through this listener.
    if (details.resourceType === 'media') {
      delete details.responseHeaders['Access-Control-Allow-Origin'];
      details.responseHeaders['access-control-allow-origin'] = ['*'];
    }

    callback({ cancel: false, responseHeaders: details.responseHeaders });
  });

  // When multiple listeners are defined, apply them all
  betterSession.webRequest.setResolver(
    'onHeadersReceived',
    async (listeners) => {
      return listeners.reduce(
        async (accumulator, listener) => {
          const acc = await accumulator;
          if (acc.cancel) {
            return acc;
          }

          const result = await listener.apply();
          return { ...acc, ...result };
        },
        Promise.resolve({ cancel: false }),
      );
    },
  );
}
