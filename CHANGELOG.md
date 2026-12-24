# Changelog

What changed for people who use BaiserMusicPlayer, grouped as in
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Version numbers follow
[Semantic Versioning](https://semver.org/). Older changes are in
[Pear Desktop's changelog](https://github.com/pear-devs/pear-desktop/blob/master/changelog.md).

## Unreleased

### Added

- **Synced Lyrics:** lyrics for nightcore, sped up and slowed songs. BMP looks for the original song in the video's
  description and title, and adjusts the lines to the other speed. If it can't tell the speed, it shows only the text.
- **Synced Lyrics:** search for lyrics yourself with the magnifying glass above the lyrics. BMP remembers what you pick
  for that video.
- **Synced Lyrics:** if the lines come too early or too late, press the stopwatch and click a line when you hear it,
  then another one later in the song. BMP remembers that too.

### Changed

- **Baiser Nocturne:** also colours the settings, the quick menu, the mini player, the menus in the title bar, the
  downloads and the Sleep Timer.
- **Settings:** thinner scrollbars.
- **Video Toggle:** shows more clearly whether the song or the video is on.
- **Precise Volume:** the number is easier to read on a bright cover.

### Fixed

- **Synced Lyrics:** Escape and a click next to the language menu always close it, also while the lyrics move.
- **Synced Lyrics:** the last line lights up again when you go back to a song.
- **Song menu:** the Picture-in-picture entry no longer has a giant icon that covers the menu. In a low window there is
  no scrollbar at the bottom of the menu any more, and the first entry isn't hidden under the title bar.
- **Song menu:** the Blocklist and Sleep Timer entries line up with the others.
- **Mini Player:** its button in the top bar has the right size, and the drag mark no longer sits on the cover.
- **Clock:** no longer covers the search box. It is hidden where there is no room for it.
- **Top bar:** the names of BMP's buttons have a background and no longer hide under the title bar, and a button lights
  up under the mouse.
- **Start:** when BMP opens with the last song, the Previous button no longer has a frame around it, and the space bar
  doesn't press it.
- **Player page:** no white scrollbar in a small window any more.
- **Mini Player:** no empty frame when there is no cover.
- **Baiser Nocturne:** the menu at the top right, messages, the link to share, some headings and the big play button in a
  small window now fit the theme.
- **Baiser Nocturne:** with Album Color Theme, the player page, the title bar menus and the downloads take the colour of
  the cover too, small text is easier to read, and lists keep their square corners.
- **Baiser Nocturne:** Speed dial, the tabs and sorting in the library, the account menu, YouTube Music's own switch
  between song and video, and the scrollbars under a row now fit the theme.

## v0.1.0 — 2026-12-24

The first version, based on Pear Desktop 3.12.1. BMP keeps its own settings, so both can be installed at the same
time. New plugins are switched off at first.

### Added

- **Settings window:** all plugins and options in one place, with search. Open it with Ctrl+, or in the Options menu.
- **Quick menu:** a small menu with the settings you pin. Open it with Ctrl+. or the button in the top bar.
- **Baiser Nocturne:** a dark theme with gold and magenta, under Options > Visual Tweaks > Theme.
- **Mini Player:** a small window that stays on top, with controls and lyrics.
- **Normalize Volume:** plays every song about equally loud.
- **Sleep Timer:** pauses after some minutes or at the end of the song.
- **Remember Shuffle and Repeat:** keeps both for every new playlist.
- **Prefer Song:** plays the song instead of the music video in albums.
- **Artist Blocklist:** skips artists you block.
- **Skip AI Music:** skips artists that are known for AI-made music.
- **Chromecast:** plays on speakers and TVs. Early version, not tried with a real device yet.
- **Always Show Volume Slider** and **Dismiss Multidevice Popup**.
- **Tray:** like and dislike.
- **Shortcuts:** skip forward and back.
- **Downloader:** a panel with progress, cancel and retry.
- **Playback Speed:** the pitch can follow the speed.
- **Windows installer:** contains the whole app and needs no admin rights. The installed version updates itself.

### Changed

- **Themes:** switch each one on or off without a restart. An import adds to your themes instead of replacing them.
- **Ad Blocker:** has its name back and is off at first. Turn it on under Plugins > Ad Blocker.
- **Downloader:** gets FFmpeg, which converts the songs, with your first download (about 25 MB, once).
- **Portable version:** keeps its data in a folder next to it. That folder holds your sign-in, so don't share it.

### Fixed

- **New player:** the tray, shortcuts and plugins work on YouTube Music's new player too.
- **Big playlists:** no longer freeze the app or stop after the first batch.
- **Lyrics:** load again and match more often.
- **Downloader:** downloads no longer fail at random, and the button is in the right menus.
- **Ad Blocker:** "With blocklists" blocks ads again.
- **Crossfade, output device, speed slider and picture-in-picture:** work again.
- **Equalizer:** a preset can be switched off again.
- **Themes:** show from the start instead of after the page has loaded, and no longer vanish when you move the file.
- **Plugins:** can be switched off and on again without a restart.

### Security

- YouTube's page can no longer read files on your PC through the app.
- YouTube's page can no longer load itself into BMP's other windows.
- **API server:** only open to your own PC unless you change that.
- Electron 45.8.2, and updates for packages with known security holes.
