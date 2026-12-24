<p align="center">
  <img src="docs/readme/hero.svg" alt="BaiserMusicPlayer: YouTube Music on your desktop, with plugins and themes. Based on Pear Desktop." width="100%">
</p>

<p align="center">
  <a href="https://github.com/vVKamiVv/BaiserMusicPlayer/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/vVKamiVv/BaiserMusicPlayer?label=release&style=flat-square&color=e5c07b&labelColor=0b0e1a"></a>
  <img alt="System: Windows 10 and 11" src="https://img.shields.io/badge/system-Windows_10_and_11-d92b6b?style=flat-square&labelColor=0b0e1a">
  <a href="https://github.com/pear-devs/pear-desktop"><img alt="Based on: Pear Desktop" src="https://img.shields.io/badge/based_on-Pear_Desktop-e5c07b?style=flat-square&labelColor=0b0e1a"></a>
  <a href="license"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-d92b6b?style=flat-square&labelColor=0b0e1a"></a>
</p>

<h1 align="center">BaiserMusicPlayer</h1>

<p align="center"><b>A desktop player for YouTube Music with lyrics, an equalizer, downloads, ad blocking and a mini player.</b></p>

<p align="center">
  <a href="https://github.com/vVKamiVv/BaiserMusicPlayer/releases/latest"><b>Download</b></a> ·
  <a href="CHANGELOG.md"><b>Changelog</b></a> ·
  <a href="docs/plugins.md"><b>Write a plugin</b></a> ·
  <a href="https://github.com/vVKamiVv/BaiserMusicPlayer/issues/new/choose"><b>Report a problem</b></a>
</p>

BaiserMusicPlayer (BMP) opens YouTube Music in a window of its own and adds plugins to it. It is based on
[Pear Desktop](https://github.com/pear-devs/pear-desktop) 3.12.1 and keeps its own settings, so both can be installed at
the same time.

> [!NOTE]
> **Mostly made for my own use.** Most of the credit goes to the original creators of Pear Desktop, and to the people
> whose pull requests to it are built in here. [CREDITS.md](CREDITS.md) names them.
>
> BMP is at an early stage. It is not affiliated with Google or YouTube, see the [disclaimer](#disclaimer).

<p align="center">
  <img src="docs/readme/player.webp" alt="The player page with the theme Baiser Nocturne: the cover of the song on the left, the queue on the right." width="100%">
</p>

## What it does

Almost all of this comes from [plugins](#plugins). Switch on the ones you want in the [settings](#settings).

- **Shows the lyrics in time.** Lines light up as they are sung, also for many nightcore, sped up and slowed songs. See
  [Lyrics](#lyrics).
- **Helps you read along.** Lyrics can show furigana and a translation, and light up word by word.
- **Fills the screen.** Now Playing shows the cover, the controls and the lyrics in full screen.
- **Stays out of the way.** The mini player is a small window on top of the others, with the controls and the lyrics.
- **Evens out the sound.** Every song plays about equally loud, and there is an equalizer and a crossfade.
- **Plays it your way.** One click for nightcore or slowed, and any part of a song can repeat.
- **Skips what you don't want.** Ads, silences, parts without music, disliked songs, artists you block and artists known
  for AI-made music.
- **Carries on.** BMP starts the last song where it stopped.
- **Tidies your playlists.** It finds duplicates and songs that can't be played, and you choose which ones go.
- **Keeps your listening stats.** See which songs and artists you play most. They stay on your PC.
- **Downloads songs and playlists,** as MP3 or in the original format, sorted into folders the way you like.
- **Tells other apps what plays.** Discord, Last.fm, ListenBrainz, OBS and more.
- **Changes its look.** Choose the dark theme Baiser Nocturne, make your own in the theme editor, or import one. See [Themes](#themes).
- **Puts everything in one place.** The settings window has a switch for every plugin, and a search.

<p align="center">
  <img src="docs/readme/now-playing.webp" alt="Now Playing in full screen: a large cover, the title, the progress bar and the playback buttons." width="62%">
  <img src="docs/readme/mini-player.webp" alt="The mini player: a small window with the cover, the title, the buttons and the progress bar." width="36%">
</p>

## Plugins

Every plugin can be switched on or off by itself. Most are off at first. The ones in bold are new in BMP and not in Pear
Desktop 3.12.1.

| Page in the settings | Plugins |
|---|---|
| Playback | Ad Blocker, **Artist Blocklist**, Crossfade, Disable Autoplay, **Pause When Headphones Are Unplugged**, Playback Speed, **Prefer Song**, **Remember Shuffle and Repeat**, **Repeat a Part**, **Skip AI Music**, Skip Disliked Songs, Skip Silences, **Sleep Timer**, SponsorBlock |
| Sound | **Always Show Volume Slider**, Audio Compressor, Custom Output Device, Equalizer, Exponential Volume, **Normalize Volume**, Precise Volume |
| Lyrics and video | Captions Selector, Synced Lyrics, Video Quality Changer, Video Toggle, Visualizer |
| Look | Album Color Theme, Ambient Mode, Blur Navigation Bar, Clock, In-App Menu, Navigation, **Now Playing**, Transparent Player, Unobtrusive Player |
| Windows and controls | **Mini Player**, Notifications, Picture-in-picture, Shortcuts, Taskbar Media Control, TouchBar (macOS) |
| Downloads and playlists | Album Actions, Downloader, **Listening Stats**, **Playlist Tools** |
| Connections | Amuse, API Server, Auth Proxy Adapter, Discord Rich Presence, **Google Cast**, Lumia Stream, Music Together, Scrobbler (Last.fm and ListenBrainz), Tuna OBS |
| Other | **Dismiss Multidevice Popup**, Performance improvement |

**Google Cast** is an early version and has not been tried with a real device yet.

## Get it

You need 64-bit Windows 10 or 11 on an x64 PC. Open the
[latest release](https://github.com/vVKamiVv/BaiserMusicPlayer/releases/latest) and take one of these files under
**Assets**:

| File | What it is |
|---|---|
| `BaiserMusicPlayer-Setup-…-x64.exe` | The installer. It needs no admin rights, and this version can update itself. |
| `BaiserMusicPlayer-Portable-…-x64.exe` | Runs without installing. It keeps its data in the folder `BaiserMusicPlayer Data` next to it. That folder holds your sign-in, so don't share it. |

For macOS and Linux, [build it yourself](docs/building.md). BMP has not been tried there.

### If Windows shows a warning

The files are not signed, so Windows may show a blue window on the first start. Click **More info**, then **Run anyway**.

To check first that your file is the one from the release page, open a Command Prompt in the folder with the download and
type this, with the name of your file:

```
certutil -hashfile BaiserMusicPlayer-Setup-0.2.0-x64.exe SHA256
```

Compare the result with the line for that file in `SHA256SUMS.txt`, which is under **Assets** too. If they differ, delete
the file and download it again.

### Updating

BMP looks for a new version when it starts and once a day while it stays open, and tells you when there is one. The
installed version can then download and install it. The portable version opens the download page instead. To stop this,
switch off **Auto Update** in the Options menu.

## Settings

On the first start, a welcome window helps you choose the first plugins and a theme.

**Ctrl+,** opens the settings window. It has a switch for every plugin, their options, and a search.

The quick menu holds only the settings you pick: press the pin next to a setting to add it or take it out. Open the quick
menu with **Ctrl+.** or the button in the top bar.

<p align="center">
  <img src="docs/readme/settings.webp" alt="The settings window: the pages on the left, switches with a pin next to each on the right." width="75%">
</p>

## Lyrics

The **Synced Lyrics** plugin shows the lines of a song as they are sung. It is off at first. Turn it on in the settings
under **Lyrics and video**.

It also works for nightcore, sped up and slowed songs: BMP looks up the original song and estimates the timing. If it
can't tell the timing, it shows only the text. Two buttons above the lyrics help when something is wrong:

- The magnifying glass searches for other lyrics.
- The stopwatch matches the lines to the song: click a line when you hear it, then another one later in the song. It is
  there when LRCLib's lyrics with timed lines are shown.

BMP remembers both for each video. Choosing another language for the lyrics clears them.

Where the lyrics have times for single words, these light up as they are sung. Two more options are off at first:

- **Furigana** above Japanese text. Lines with furigana light up as a whole.
- **A translation** under each line. Translations made by people on [Genius](https://genius.com) come first, and Google
  fills in the missing lines, or you can use only Genius.

The plugin sends the names of the song and the artist to the websites it gets lyrics from, Genius among them. Google only
gets the lines that Genius has no translation for, and only if you switch the translation on.

## Themes

Themes change the look of the app. Switch each one on or off under **Options > Visual Tweaks > Theme**. BMP comes with
**Baiser Nocturne**, a dark one with gold and magenta.

The **theme editor** makes a theme without CSS: choose **Create theme…** there, pick the colours, and save it. It then
appears in the list with the others.

<p align="center">
  <img src="docs/readme/theme-editor.webp" alt="The theme editor: colours, round corners, a font, a background picture and a name." width="40%">
</p>

You can also import your own CSS files: they change the main window, not the settings, the quick menu or the mini player.
If two themes change the same thing, the one you switched on last wins.

BMP keeps a copy of every imported theme. **Open the themes folder** shows them, to edit or delete them. An edited theme
applies when you switch it off and on again.

Some themes to start with: [themes-for-ytmdesktop-player](https://github.com/kerichdev/themes-for-ytmdesktop-player).

## Questions

**How do I block ads?** The welcome window offers it on the first start. Later, turn on the **Ad Blocker** plugin in the
settings under **Playback**.

**Where did the menu go?** The option **Hide Menu** hides it. Press <kbd>Alt</kbd> to show it, or <kbd>`</kbd> (backtick)
with the In-App Menu plugin.

**How do I search in a page?** Press **Ctrl+F**.

**Can I keep Pear Desktop?** Yes. BMP has its own settings, and both can be installed at the same time.

**Something doesn't work. What now?** [Report it](https://github.com/vVKamiVv/BaiserMusicPlayer/issues/new/choose) here,
not to Pear Desktop.

## For developers

You need [Git](https://git-scm.com), [Node.js](https://nodejs.org) 22 or newer and [pnpm](https://pnpm.io/installation) 12
or newer.

```bash
git clone https://github.com/vVKamiVv/BaiserMusicPlayer
cd BaiserMusicPlayer
pnpm install --frozen-lockfile
pnpm dev
```

- [docs/building.md](docs/building.md): build the app for Windows, macOS and Linux, and run the tests.
- [docs/plugins.md](docs/plugins.md): write your own plugin.

<details>
<summary><b>Where things are</b></summary>

| Place | What it holds |
|---|---|
| `src/index.ts`, `src/menu.ts`, `src/tray.ts` | The app's window, menu and tray icon |
| `src/renderer.ts`, `src/preload.ts` | The parts that run in the YouTube Music page |
| `src/plugins/` | The plugins, one folder each |
| `src/settings/` | The settings window and the quick menu |
| `src/themes/` | Baiser Nocturne, and the import of other themes |
| `src/config/` | The saved settings and their defaults |
| `src/providers/` | Code that several plugins share, such as the song that plays and its controls |
| `src/page-access.ts` | What the YouTube Music page may ask of the app |
| `src/i18n/resources/` | The translations |
| `tests/` | The tests. Some plugins also have their own next to their code |

</details>

## Credits

- **[Pear Desktop](https://github.com/pear-devs/pear-desktop)** by th-ch and its contributors: the app itself, most
  plugins and all translations.
- **The authors of pull requests** to Pear Desktop that were ported to BMP.
- **[Venipa/ytmdesktop2](https://github.com/Venipa/ytmdesktop2)**: code for Google Cast, see
  [THIRD_PARTY_CAST.md](THIRD_PARTY_CAST.md).
- **[Zoundhub](https://zoundhub.com)**: the artist list of Skip AI Music.

The full list, with names, is in [CREDITS.md](CREDITS.md).

## License

BMP is under the [MIT license](license), like Pear Desktop. The open source packages in it keep their own licenses, which
are in the `licenses` folder of an installed BMP.

## Disclaimer

**No Affiliation**

This project, and its contributors, are not affiliated with, authorized by, endorsed by, or in any way officially connected with Google LLC, YouTube, or any of their subsidiaries or affiliates. **This is an independent, non-profit and unofficial project.**

**Trademarks**

The names "Google" and "YouTube Music", as well as related names, marks, emblems, and images, are registered trademarks of their respective owners. Any use of these trademarks is for identification and reference purposes only and does not imply any association with the trademark holder. We have no intention of infringing upon these trademarks or causing harm to the trademark holders.

**Limitation of Liability**

This application (extension) is provided "AS IS", and you use it at your own risk. In no event shall the developers or contributors be liable for any claim, damages, or other liability, including any legal consequences, arising from, out of, or in connection with the software or the use or other dealings in the software. The responsibility for any and all outcomes of using this software rests entirely with the user.
