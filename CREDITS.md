# Credits

BaiserMusicPlayer is built on [Pear Desktop](https://github.com/pear-devs/pear-desktop) 3.12.1 by
[th-ch](https://github.com/th-ch) and its contributors, under the [MIT license](license). The app itself, most plugins
and all translations are their work. BMP is mostly made for its author's own use, and most of the credit goes to them and
to the people below.

These changes were proposed to Pear Desktop and ported from there. Some were changed on the way.

| By | What |
|---|---|
| Aarón Rodríguez | The lyrics picker no longer covers the lyrics<br>Better LRCLib results and a lyrics language per song |
| Aashish | Send Amuse every field it expects<br>Log in to Last.fm from the menu<br>Always show the volume slider<br>Close the listen on this device popup |
| Adriel Lopez | Player controls on YouTube's new player |
| Alpar Torok | Chromecast |
| Alper Dogan | Dark scrollbars with the in-app menu |
| Chaganti-Reddy | Show real app info in the About window |
| Eyad Mohammed | Volume hotkeys follow their setting |
| Gabe Chai | YouTube's lyrics load again |
| h0tp-ftw | Make "Override media keys" work on Windows<br>Artist blocklist |
| Igor Stadnyk | Like and dislike in the tray |
| Jirafey | Wait a second before skipping a disliked song |
| Jon Uleis | Let podcasts from other hosts be heard |
| junxiangzhan | Crossfade that plays both songs<br>Keep submenus on screen in narrow windows<br>Keep the sidebar below the title bar<br>Use the title YouTube Music shows |
| Mykhailo Balaker | Do not repeat the navigation arrows |
| Nicholas Miyasato | Show the window without waiting for the page<br>Load only the active language at startup<br>Self-contained Windows installer |
| Nissyaniss | Keep a hidden, maximised window hidden at start |
| omarcinkonis | Prefer the song over the music video on albums |
| oolaa | Faster clicks in long playlists |
| PauloDand | Skip forward and backward shortcuts |
| Pranjol Das | Time offsets apply to whole lyrics |
| pumpkinfadly | Mini player with synced lyrics |
| Space | Show the artist in Discord, not a video tag |
| TheAirBlow | Fix lag with large playlists |
| Thomas | One failing plugin no longer stops the others<br>Less work per frame in ambient mode |
| Triliaxy | Smooth scrolling in large playlists<br>Play next keeps working after reopening the menu |
| vimholic | Drag the mini player by its picture<br>Keep the mini player's position and size<br>Keep the "open mini player" button working<br>Hide the player bar in fullscreen again |
| WoWfff | Precise volume on YouTube's new player |
| xToast | Download panel, queue, cancel and retry |
| Yar | Precise volume works in slider numbers<br>Reliable output device choice<br>Skip invalid saved shortcuts<br>Stop the player bar from jumping |
| ~$ sudo++ | Ask YouTube directly for its lyrics before using the relay<br>Block ads inside YouTube's page |

The Chromecast plugin also uses code from [Venipa/ytmdesktop2](https://github.com/Venipa/ytmdesktop2), see
[THIRD_PARTY_CAST.md](THIRD_PARTY_CAST.md). The Skip AI Music plugin uses the artist list of
[Zoundhub](https://zoundhub.com).

The app also contains many open source packages. Their licenses are in the `licenses` folder of an installed BMP, and
their source code is on [npm](https://www.npmjs.com) under the same names. The Downloader converts songs with FFmpeg, in
the build [@ffmpeg.wasm/core-mt](https://www.npmjs.com/package/@ffmpeg.wasm/core-mt). BMP doesn't contain it, and
downloads it from there when it is first needed.
