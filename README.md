<div align="center">

<img src="assets/generated/icons/png/256x256.png" width="128" alt="" />

# BaiserMusicPlayer

</div>

BaiserMusicPlayer (BMP) is a desktop player for YouTube Music with built-in plugins, such as lyrics, an equalizer,
downloads and ad blocking. It is based on [Pear Desktop](https://github.com/pear-devs/pear-desktop) and keeps its own
settings, so both can be installed at the same time.

> [!NOTE]
> **Mostly made for my own use.** Most of the credit goes to the original creators of Pear Desktop, and to the people whose
> pull requests to it are built in here. [CREDITS.md](CREDITS.md) names them.
>
> **Early stage.** BMP is Pear Desktop 3.12.1 with many fixes and new plugins, such as a mini player, equal volume for all
> songs and a sleep timer. The [changelog](CHANGELOG.md) lists them.

> [!IMPORTANT]
> ⚠️ Disclaimer
>
> **No Affiliation**
>
> This project, and its contributors, are not affiliated with, authorized by, endorsed by, or in any way officially connected with Google LLC, YouTube, or any of their subsidiaries or affiliates. **This is an independent, non-profit and unofficial project.**
>
> **Trademarks**
>
> The names "Google" and "YouTube Music", as well as related names, marks, emblems, and images, are registered trademarks of their respective owners. Any use of these trademarks is for identification and reference purposes only and does not imply any association with the trademark holder. We have no intention of infringing upon these trademarks or causing harm to the trademark holders.
>
> **Limitation of Liability**
>
> This application (extension) is provided "AS IS", and you use it at your own risk. In no event shall the developers or contributors be liable for any claim, damages, or other liability, including any legal consequences, arising from, out of, or in connection with the software or the use or other dealings in the software. The responsibility for any and all outcomes of using this software rests entirely with the user.

## Content

- [Download](#download)
- [Settings](#settings)
- [Lyrics](#lyrics)
- [Ad blocking](#ad-blocking)
- [Themes](#themes)
- [Dev](#dev)
- [Build your own plugins](#build-your-own-plugins)
  - [Creating a plugin](#creating-a-plugin)
  - [Common use cases](#common-use-cases)
- [Build](#build)
- [Production Preview](#production-preview)
- [Tests](#tests)
- [Credits](#credits)
- [License](#license)
- [FAQ](#faq)

## Download

Get the newest version from the [releases page](https://github.com/vVKamiVv/BaiserMusicPlayer/releases/latest), for
Windows 10 and 11, x64:

- `BaiserMusicPlayer-Setup-…-x64.exe` is the installer. This version can update itself.
- `BaiserMusicPlayer-Portable-…-x64.exe` needs no installation and keeps its data in a folder next to it. That folder holds
  your sign-in, so don't share it.

The files are not signed, so Windows may show a blue warning. "More info" and then "Run anyway" starts them.

For macOS and Linux, [build it](#build) yourself. BMP has not been tried there.

## Settings

Ctrl+, opens the settings window. It has a switch for every plugin, their options, and a search.

The quick menu holds only the settings you pick: press the pin next to a setting to add it or take it out. Open the quick
menu with Ctrl+. or the button in the top bar.

## Lyrics

The **Synced Lyrics** plugin shows the lines of a song as they are sung. It is off at first. Turn it on in the settings
under Lyrics and video.

It also works for nightcore, sped up and slowed songs: BMP looks up the original song and estimates the timing. If it
can't tell the timing, it shows only the text. Two buttons above the lyrics help when something is wrong:

- The magnifying glass searches for other lyrics.
- The stopwatch matches the lines to the song: click a line when you hear it, then another one later in the song. It is
  there when LRCLib's lyrics with timed lines are shown.

BMP remembers both for each video. Choosing another language for the lyrics clears them.

## Ad blocking

The **Ad Blocker** plugin is off at first. Turn it on in the settings under Playback.

## Themes

Themes change the look of the app. Switch each one on or off under Options > Visual Tweaks > Theme. BMP comes with
**Baiser Nocturne**, a dark one with gold and magenta. You can import your own CSS files there too: they change the main
window, not the settings, the quick menu or the mini player. If two themes change the same thing, the one you switched
on last wins.

BMP keeps a copy of every imported theme. "Open the themes folder" shows them, to edit or delete them. An edited theme
applies when you switch it off and on again.

Some themes to start with: https://github.com/kerichdev/themes-for-ytmdesktop-player.

## Dev

```bash
git clone https://github.com/vVKamiVv/BaiserMusicPlayer
cd BaiserMusicPlayer
pnpm install --frozen-lockfile
pnpm dev
```

Instead of installing pnpm on your system, you can also use [devcontainers](https://containers.dev/). You can use devcontainers either as a development environment in VS Code, or as a way to easily build the project without installing dependencies on your host system.

Note that this has it's own limitations (for example, GUI doesn't work on, at least some, Linux hosts).

## Build your own plugins

Using plugins, you can:

- manipulate the app - the `BrowserWindow` from electron is passed to the plugin handler
- change the front by manipulating the HTML/CSS

### Creating a plugin

Create a folder in `src/plugins/YOUR-PLUGIN-NAME`, and add that name to a page of the settings window in
`src/settings/groups.ts`:

- `index.ts`: the main file of the plugin
```typescript
import style from './style.css?inline'; // import style as inline

import { createPlugin } from '@/utils';

export default createPlugin({
  name: 'Plugin Label',
  restartNeeded: true, // if value is true, ytmusic show restart dialog
  config: {
    enabled: false,
  }, // your custom config
  stylesheets: [style], // your custom style,
  menu: async ({ getConfig, setConfig }) => {
    // All *Config methods are wrapped Promise<T>
    const config = await getConfig();
    return [
      {
        label: 'menu',
        submenu: [1, 2, 3].map((value) => ({
          label: `value ${value}`,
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

      // you can communicate with renderer plugin
      ipc.handle('some-event', () => {
        return 'hello';
      });
    },
    // it fired when config changed
    onConfigChange(newConfig) { /* ... */ },
    // it fired when plugin disabled
    stop(context) { /* ... */ },
  },
  renderer: {
    async start(context) {
      console.log(await context.ipc.invoke('some-event'));
    },
    // Only renderer available hook
    onPlayerApiReady(api, context) {
      // set plugin config easily
      context.setConfig({ myConfig: api.getVolume() });
    },
    onConfigChange(newConfig) { /* ... */ },
    stop(_context) { /* ... */ },
  },
  preload: {
    async start({ getConfig }) {
      const config = await getConfig();
    },
    onConfigChange(newConfig) {},
    stop(_context) {},
  },
});
```

### Common use cases

- injecting custom CSS: create a `style.css` file in the same folder then:

```typescript
// index.ts
import style from './style.css?inline'; // import style as inline

import { createPlugin } from '@/utils';

export default createPlugin({
  name: 'Plugin Label',
  restartNeeded: true, // if value is true, BMP will show a restart dialog
  config: {
    enabled: false,
  }, // your custom config
  stylesheets: [style], // your custom style
  renderer() {} // define renderer hook
});
```

- If you want to change the HTML:

```typescript
import { createPlugin } from '@/utils';

export default createPlugin({
  name: 'Plugin Label',
  restartNeeded: true, // if value is true, ytmusic will show the restart dialog
  config: {
    enabled: false,
  }, // your custom config
  renderer() {
    console.log('hello from renderer');
  } // define renderer hook
});
```

- communicating between the front and back: can be done using the ipcMain module from electron. See `index.ts` file and
  example in `sponsorblock` plugin. The YouTube page can only send the commands listed in `src/page-access.ts`, so add the
  name of yours there. A plugin that calls `setConfig` in its `renderer` part goes on the list in the same file.

## Build

1. Clone the repo
2. Follow [this guide](https://pnpm.io/installation) to install `pnpm`
3. Run `pnpm install --frozen-lockfile` to install dependencies
4. Run the command for your system. The result is in the `pack` folder.

- `pnpm dist:win` - Windows
- `pnpm dist:linux` - Linux (amd64)
- `pnpm dist:linux:deb-arm64` - Linux (arm64 for Debian)
- `pnpm dist:linux:rpm-arm64` - Linux (arm64 for Fedora)
- `pnpm dist:mac` - macOS (amd64)
- `pnpm dist:mac:arm64` - macOS (arm64)

Builds the app for macOS, Linux, and Windows,
using [electron-builder](https://github.com/electron-userland/electron-builder).

### Building in devcontainer

1. Clone the repo;
2. Open the folder in VS Code;
3. Reopen in container when prompted;
4. Run `pnpm build` as above (choosing the desired target);
5. Collect the built files from the `dist` folder.

Since devcontainer uses a mount for the workspace, the built files will be available on the host system as well.

## Production Preview

```bash
pnpm start
```

## Tests

```bash
pnpm test       # everything, needs the internet
pnpm test:unit  # without starting the app
```

Uses [Playwright](https://playwright.dev/) to test the app. One test plays a song on the live site, muted, and checks that
each player control works. Build the app first (`pnpm build`), and close BMP before running the tests.

## Credits

BMP is built on the work of th-ch and the [Pear Desktop](https://github.com/pear-devs/pear-desktop) contributors, including
all translations. [CREDITS.md](CREDITS.md) lists whose changes were ported.

## License

MIT, see [license](license).

## FAQ

### Why apps menu isn't showing up?

If `Hide Menu` option is on - you can show the menu with the <kbd>alt</kbd> key (or <kbd>\`</kbd> [backtick] if using
the in-app-menu plugin)
