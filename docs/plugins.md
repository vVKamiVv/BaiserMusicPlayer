# Writing a plugin

A plugin can:

- change the app: its `backend` part gets the `BrowserWindow` of Electron,
- change the page: its `renderer` part runs in YouTube Music's page, and its stylesheets are added there.

[building.md](building.md) shows how to run the app while you work on it.

## Creating a plugin

1. Create the folder `src/plugins/your-plugin-name` with an `index.ts`, the main file of the plugin.
2. Add `your-plugin-name` to a page of the settings window in `src/settings/groups.ts`. A test checks that every plugin is
   listed there.

This `index.ts` shows every part. Leave out what you don't need:

```typescript
import { createPlugin } from '@/utils';

import style from './style.css?inline'; // the text of the file

type Config = { enabled: boolean; value: number };

export default createPlugin({
  name: () => 'Plugin name',
  description: () => 'What it does, for the settings window',
  restartNeeded: true, // BMP asks to restart when the plugin is switched on or off
  config: {
    enabled: false,
    value: 1, // your own settings and their defaults
  } as Config,
  stylesheets: [style],
  // Also shown in the settings window
  menu: async ({ getConfig, setConfig }) => {
    const config = await getConfig();
    return [
      {
        label: 'Value',
        submenu: [1, 2, 3].map((value) => ({
          label: `Value ${value}`,
          type: 'radio',
          checked: config.value === value,
          click() {
            setConfig({ value });
          },
        })),
      },
    ];
  },
  backend: {
    start({ window, ipc }) {
      window.maximize();

      // Answers the renderer part
      ipc.handle('some-event', () => 'hello');
    },
    // When a setting of the plugin changes. All three parts can have this
    onConfigChange(newConfig) {
      console.log(newConfig.value);
    },
    // When the plugin is switched off
    stop({ ipc }) {
      ipc.removeHandler('some-event');
    },
  },
  preload: {
    async start({ getConfig }) {
      console.log(await getConfig());
    },
    stop() {},
  },
  renderer: {
    async start({ ipc }) {
      console.log(await ipc.invoke('some-event'));
    },
    // Only the renderer part has this one
    onPlayerApiReady(api, { setConfig }) {
      setConfig({ value: api.getVolume() });
    },
    stop() {},
  },
});
```

Names and descriptions of BMP's own plugins are in `src/i18n/resources/en.json`, so they can be translated. They use
`name: () => t('plugins.your-plugin-name.name')`.

## What the page may do

YouTube's own code runs in the same page as the renderer part, so the app accepts only what is listed in
`src/page-access.ts`:

- **Commands:** add the name of each event that your renderer part sends to the app, such as `some-event` above.
- **Settings:** if your renderer part calls `setConfig`, add your plugin to `pluginsSavingFromPage`.

## Common cases

### Change the look only

Create a `style.css` next to `index.ts`:

```typescript
import { createPlugin } from '@/utils';

import style from './style.css?inline';

export default createPlugin({
  name: () => 'Plugin name',
  config: {
    enabled: false,
  },
  stylesheets: [style],
});
```

### Change the page

```typescript
import { createPlugin } from '@/utils';

export default createPlugin({
  name: () => 'Plugin name',
  restartNeeded: true,
  config: {
    enabled: false,
  },
  renderer() {
    console.log('hello from the page');
  },
});
```

### Let the two sides talk

- **From the page to the app:** `ipc.invoke` or `ipc.send` in `renderer`, and `ipc.handle` or `ipc.on` in `backend`. See
  the plugin `quality-changer`.
- **From the app to the page:** `ipc.send` in `backend`, and `ipc.on` in `renderer`. See the plugin `sponsorblock`.
