# Changelog

What changed for people who use BaiserMusicPlayer, grouped as in
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Version numbers follow
[Semantic Versioning](https://semver.org/). Older changes are in
[Pear Desktop's changelog](https://github.com/pear-devs/pear-desktop/blob/master/changelog.md).

## v0.2.1 — 2026-12-24

### Changed

- **Restart notes:** options that only work after a restart now say so, also the general ones such as the proxy and the
  like buttons.
- **Tray, Start at login, Discord, Disable Autoplay, Video Toggle, Precise Volume, Picture-in-picture and Audio
  Compressor:** more of their options work at once, without a restart.
- **Interactive Notifications:** the buttons show their text unless you switch on "Hide button text".
- **Synced Lyrics:** the option "Make the lyrics perfectly synced" is gone. It did nothing any more.

### Fixed

- **Menu in the title bar:** options keep working after you choose a language or another option that changes the menu.
  Until now every later click did nothing, and only a restart helped.
- **Settings:** a question that an option asks opens in front of the settings window. It could hide behind it and lock
  the main window.
- **Settings:** clearing an option, such as the ListenBrainz token or the Downloader's folder, is saved.
- **API Server and Auth Proxy Adapter:** an empty hostname no longer opens them to your whole network. Now they stay on
  this PC.
- **Auth Proxy Adapter:** switching it off or changing its port no longer cuts off YouTube Music until the restart.
- **API Server:** volume, repeat and shuffle are right as soon as you switch it on, and you get a message when the HTTPS
  certificate can't be used.
- **Discord:** changing the inactivity time no longer undoes other options, "Clear activity" stays cleared, and the menu
  shows when the connection is lost.
- **Downloader:** options you change one after another no longer overwrite each other, and choosing a folder no longer
  freezes BMP.
- **Mini Player:** the menu follows when you open or close it.
- **Picture-in-picture:** BMP stays on top afterwards if "Always on top" is on, and a hotkey it doesn't know no longer
  removes its buttons.
- **Scrobbler:** its options work when Last.fm can't be reached.
- **Shortcuts:** the full stop works in key combinations, and you get a message when a combination can't be set.
- **Synced Lyrics:** "Show lyrics even if inexact" also applies to the current song.
- **Visualizer:** starts at once when you switch it on while a song plays.
- **Ambient Mode:** a cover fills the window in full screen without being stretched.
- **Ad Blocker:** stops changing YouTube Music's data when you switch it off.
- **Music Together and Video Quality Changer:** no error any more when you switch them off.

## v0.2.0 — 2026-12-24

### Added

- **Synced Lyrics:** lyrics for nightcore, sped up and slowed songs. BMP looks for the original song in the video's
  description and title, and adjusts the lines to the other speed. If it can't tell the speed, it shows only the text.
- **Synced Lyrics:** search for lyrics yourself with the magnifying glass above the lyrics. BMP remembers what you pick
  for that video.
- **Synced Lyrics:** if the lines come too early or too late, press the stopwatch and click a line when you hear it,
  then another one later in the song. BMP remembers that too.
- **Skip Silences:** you can choose to skip only the silence at the start of a song.
- **Synced Lyrics:** can show a translation under each line, in a language you choose. Translations made by people on
  Genius come first, and Google fills in the missing lines, or you can use only Genius. It is off at first, because
  Google gets the lines that Genius has no translation for.
- **Synced Lyrics:** can show furigana, the small kana above the kanji in Japanese lyrics.
- **Synced Lyrics:** the words of a line light up as they are sung, for songs whose lyrics have times for the words.
- **Synced Lyrics:** four text sizes, and lyrics on the left, in the middle or on the right.
- **Now Playing:** a new plugin that shows the song in full screen, with a large cover, the lyrics of Synced Lyrics, a
  progress bar and the playback buttons. A button in the top bar opens it, and Escape closes it.
- **Repeat a Part:** a new plugin. A button in the player bar marks the start and the end of a part of the song, which
  then plays again and again.
- **Playback Speed:** buttons in the song menu for Nightcore, Slowed and Normal, and a light or strong reverb.
- **Playlist Tools:** a new plugin that adds a button to your own playlists. It finds duplicates, songs that can't be
  played in YouTube Music and music videos that also exist as a song. It removes or replaces the ones you tick, after
  asking you once more.
- **Listening Stats:** a new plugin that counts what you listen to, only on this PC. It shows your hours, plays, top
  songs, top artists and days in a row. You can export everything as CSV, or delete it.
- **Pause When Headphones Are Unplugged:** a new plugin that pauses the song when the sound output in use disappears.
- **Themes:** make your own theme with **Create theme…** under Options > Visual Tweaks > Theme. Choose the colors, how
  round the corners are, a font and a background picture, and see every change at once in YouTube Music. You can edit it
  again later, and BMP warns you when the text would be hard to read.
- **Downloader:** songs can be sorted into folders per artist, per artist and album, or by a pattern of your own. File
  names can follow a pattern too, such as the track number and the title.
- **Downloader:** can save the lyrics in the file, with their times where the format allows it.
- **Downloader:** can download only the new songs of a playlist. It remembers the songs you download while this is
  switched on, even if you rename or delete the files.
- **Start:** the last song goes on at the second where it stopped. You can switch this off in the Options menu.
- **Start:** a new option opens the last song without playing it.
- **Start:** the first start shows a welcome window with a few switches for plugins, the tray icon and the theme. You
  can open it again with About > Welcome.
- **Tray:** a new option hides the window in the tray when you minimise it.
- **Find in page:** Ctrl+F opens a small bar that finds text on the page and counts the matches.

### Changed

- **Baiser Nocturne:** also colours the settings, the quick menu, the mini player, the menus in the title bar, the
  downloads and the Sleep Timer.
- **Settings:** thinner scrollbars.
- **Video Toggle:** shows more clearly whether the song or the video is on.
- **Precise Volume:** the number is easier to read on a bright cover.
- **Downloader:** file names keep the full title of the song. A song you saved before under a shorter name is downloaded
  once more.
- **Amuse:** only this PC can reach it now, and you get a message when its port is already in use.
- **Updates:** BMP also looks for a new version once a day while it stays open.
- **Playback Speed:** speed, pitch and reverb are remembered for each song, and other songs start at normal speed. Switch
  off "Remember for each song" in the plugin's options to keep one speed for everything, as before.
- **Links:** links to other websites open in your normal browser instead of a BMP window.

### Fixed

- **Synced Lyrics:** Escape and a click next to the language menu always close it, also while the lyrics move.
- **Synced Lyrics:** the last line lights up again when you go back to a song.
- **Synced Lyrics:** lines with times for each word no longer lose letters after an apostrophe or in other scripts.
- **Synced Lyrics:** in Japanese songs, lines with only kanji are no longer romanized as Chinese.
- **Playback Speed:** the mouse wheel changes the speed in steps of 0.01 without jumping, and the slider no longer shows
  up in the menus of other songs.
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
- **Window:** keeps its size and place after full screen, and when you close it right after moving it.
- **Window:** when the player crashes, BMP offers to start again. A crash in a small window no longer does that.
- **Links:** a BMP link also works when BMP isn't running yet.
- **Play/Pause:** plays the last song again when the queue has ended.
- **Tray:** a click on the icon does what you chose under Notifications, also right after a start. "Open/Close on tray
  click" there is off at first now, so a click opens and closes the window unless you switch it on.
- **Updates:** the portable version tells you about new versions. The portable 0.1.0 never did, so replace it by hand.
- **Hide Menu:** the message at the start says how to show the menu again, and names the right key.
- **Song titles:** the title of the next song no longer waits for the cover of a song you skipped.
- **Plugins:** switching a plugin off and on again no longer starts it twice when it needs a restart.
- **Equalizer:** several bands together no longer make the sound louder and muddy.
- **Crossfade:** a length of 0 works.
- **Ambient Mode, Video Toggle and Precise Volume:** can be switched off and on without a restart and leave nothing
  behind.
- **Album Actions:** shows "Like all" when songs aren't liked yet, and "Unlike all" when they are. It was the other way
  round.
- **Album Actions:** on an album opened from an artist's page, the buttons change the album's songs. They changed the
  artist's top songs instead.
- **Album Actions:** in a long list, the buttons change every song, including those that weren't loaded yet.
- **Album Actions:** the buttons follow when you like a song yourself, and a double click no longer undoes the first
  click.
- **Downloader:** different versions of a song, such as a live one, no longer overwrite or skip each other.
- **Downloader:** a connection error while a long playlist loads is shown, and a full disk leaves no damaged file.
- **Notifications:** songs with "&" or "<" in their name show their interactive notification, and skipping quickly
  doesn't close the next one too early.
- **Scrobbler:** songs are sent with the time they started. When your Last.fm login has expired, BMP asks you to log in
  again.
- **Discord:** switching the plugin on while BMP runs works right away and shows the current song.
- **Music Together:** guests can no longer change the song or end the session when only the host has control.
- **Music Together:** hosting or joining no longer hangs while offline, and you can try again after a failed join.
- **Music Together:** after you leave a session, your own setting for guests is back.
- **Music Together:** someone whose connection breaks no longer stays in the list.
- **Google Cast:** a device that gets a new network address is found again without a restart.
- **API Server:** switching it off disconnects all programs, and two programs you allow at the same time both stay.
- **API Server:** requests no longer wait forever when the player gives no answer, and the highest port is 65535.
- **Auth Proxy Adapter:** names and passwords with special characters work, and the password isn't written to the log.
- **LumiaStream:** pausing and resuming a song is reported as such.
- **Shortcuts:** on Linux, the Next button of the media controls is off at the last song of the queue.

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
