/* The plugin list, the falling sky and the working theme editor.
   Plugin names, pages and what they do come from the README and the app's own texts. VERSION is the only place that names the release: the page fills in the rest. */
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const REPO = "https://github.com/vVKamiVv/BaiserMusicPlayer";
const VERSION = "0.2.1";

/* [page in the settings, kanji, [name, what it does, 1 when it is new in BMP]] */
const PAGES = [
  ["Playback", "再", [
    ["Ad Blocker", "Blocks ads. Its blocklists also block tracking."],
    ["Artist Blocklist", "Skips songs by artists you block. Songs you start yourself still play.", 1],
    ["Crossfade", "Fades one song into the next. In beta."],
    ["Disable Autoplay", "Songs open paused."],
    ["Pause When Headphones Are Unplugged", "Pauses the song when the headphones or speakers in use are unplugged or switched off.", 1],
    ["Playback Speed", "A speed slider, reverb, and buttons for nightcore and slowed. Remembered for each song."],
    ["Prefer Song", "Plays the song instead of the music video when an album track is a video.", 1],
    ["Remember Shuffle and Repeat", "Keeps both the way you left them, also after a restart.", 1],
    ["Repeat a Part", "Mark a start and an end in the player bar, and that part plays again and again.", 1],
    ["Skip AI Music", "Skips artists that Zoundhub lists as AI-generated. The list can be wrong.", 1],
    ["Skip Disliked Songs", "Songs you disliked don't come back."],
    ["Skip Silences", "Skips the silent parts of songs, or only the one at the start."],
    ["Sleep Timer", "Pauses the music after a while, or at the end of a song.", 1],
    ["SponsorBlock", "Skips intros, outros and other parts of a video without music."],
  ]],
  ["Sound", "音", [
    ["Always Show Volume Slider", "The volume slider stays visible instead of only showing on hover.", 1],
    ["Audio Compressor", "Lowers the loudest parts and raises the softest ones."],
    ["Custom Output Device", "Sends the music to the speakers or headphones you choose."],
    ["Equalizer", "Adds an equalizer to the player."],
    ["Exponential Volume", "Makes low volumes easier to set."],
    ["Normalize Volume", "Every song plays about equally loud.", 1],
    ["Precise Volume", "Volume by mouse wheel and hotkeys, in steps you choose."],
  ]],
  ["Lyrics and video", "詞", [
    ["Captions Selector", "Choose the captions of a video."],
    ["Synced Lyrics", "Lines light up as they are sung, with furigana and a translation if you want them."],
    ["Video Quality Changer", "A button on the video for its quality."],
    ["Video Toggle", "A button that switches between the song and the video."],
    ["Visualizer", "Adds a visualizer to the player."],
  ]],
  ["Look", "彩", [
    ["Album Color Theme", "The whole app takes its colours from the cover."],
    ["Ambient Mode", "The video casts a soft light into the background."],
    ["Blur Navigation Bar", "Makes the navigation bar see-through and blurred."],
    ["Clock", "A clock in the navigation bar."],
    ["In-App Menu", "Gives the menu bar a dark look, or the colours of the album."],
    ["Navigation", "Back and forward arrows, like in a browser."],
    ["Now Playing", "The song in full screen: a large cover, the controls and the lyrics.", 1],
    ["Transparent Player", "Makes the app window see-through."],
    ["Unobtrusive Player", "The player page doesn't pop up when a song starts."],
  ]],
  ["Windows and controls", "窓", [
    ["Mini Player", "A small window on top of the others, with the controls and the lyrics.", 1],
    ["Notifications", "A notification when a song starts, with buttons on Windows."],
    ["Picture-in-picture", "Switches the app to picture-in-picture."],
    ["Shortcuts", "Global hotkeys for play, pause, next and previous."],
    ["Taskbar Media Control", "Controls in the Windows taskbar."],
    ["TouchBar", "A TouchBar widget for macOS. Not used on Windows."],
  ]],
  ["Downloads and playlists", "蔵", [
    ["Album Actions", "Like or dislike every song of an album or playlist at once."],
    ["Downloader", "Saves songs and playlists as MP3 or in the original format, in folders the way you like."],
    ["Listening Stats", "Your hours, top songs and top artists, counted only on your PC.", 1],
    ["Playlist Tools", "Finds duplicates and songs that can't be played. You choose which ones go.", 1],
  ]],
  ["Connections", "繋", [
    ["Amuse", "Works with the Amuse now playing widget by 6K Labs."],
    ["API Server", "Lets other programs control the player. In beta."],
    ["Auth Proxy Adapter", "For proxies that ask for a name and a password."],
    ["Discord Rich Presence", "Shows your friends what you listen to."],
    ["Google Cast", "Plays on Google Cast devices. An early version, not tried with a real device yet.", 1],
    ["Lumia Stream", "Sends the song to Lumia Stream. In beta."],
    ["Music Together", "Everyone in the session hears what the host plays. In beta."],
    ["Scrobbler", "Sends what you play to Last.fm and ListenBrainz."],
    ["Tuna OBS", "Shows the song in OBS, through its plugin Tuna."],
  ]],
  ["Other", "他", [
    ["Dismiss Multidevice Popup", "Closes the \"Listen on this device\" popup for you.", 1],
    ["Performance improvement", "Turns on experimental scripts that speed the app up. In beta."],
  ]],
];
const PLUGINS = PAGES.flatMap(([page, kanji, list]) => list.map(([name, does, fresh]) => ({ name, does, fresh: !!fresh, page, kanji })));

/* People whose pull requests are built in, from CREDITS.md */
const PEOPLE = "Aarón Rodríguez, Aashish, Adriel Lopez, Alpar Torok, Alper Dogan, Chaganti-Reddy, Eyad Mohammed, Gabe Chai, h0tp-ftw, Igor Stadnyk, Jirafey, Jon Uleis, junxiangzhan, Mykhailo Balaker, Nicholas Miyasato, Nissyaniss, omarcinkonis, oolaa, PauloDand, Pranjol Das, pumpkinfadly, Space, TheAirBlow, Thomas, Triliaxy, vimholic, WoWfff, xToast, Yar, ~$ sudo++".split(", ");

/* The hub's falling sky. shower() brings the stars down, run(false) stops the drawing until run(true). */
function fallingSky(canvas, density = 1) {
  const g = canvas.getContext("2d");
  const colours = ["#e5c07b", "#c9d1e6", "#f2619a"];
  let w = 0, h = 0, motes = [], last = 0, rush = 0, wanted = true, busy = false;
  const born = (top) => {
    const near = Math.random();
    return { x: Math.random() * w, y: top ? -10 : Math.random() * h, s: 0.6 + near * 1.7, v: 5 + near * 20, c: colours[Math.floor(Math.random() * 3)], fixed: Math.random() < 0.55 };
  };
  const size = () => {
    const d = Math.min(2, devicePixelRatio || 1);
    w = innerWidth; h = innerHeight;
    canvas.width = w * d; canvas.height = h * d;
    g.setTransform(d, 0, 0, d, 0, 0);
    motes = Array.from({ length: Math.round(Math.min(130, (w * h) / 11000) * density) }, () => born(false));
    draw(0);
  };
  function draw(dt) {
    g.clearRect(0, 0, w, h);
    motes.forEach((m, i) => {
      if (!m.fixed || rush > 0) {
        const v = m.v * (1 + rush * 45);
        m.y += v * dt; m.x += v * dt * 0.12;
        if (m.y > h + 20) motes[i] = born(true);
        const tail = 5 + m.v * 0.35 + rush * 70;
        g.globalAlpha = 0.35; g.strokeStyle = m.c; g.lineWidth = m.s * 0.7;
        g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x - tail * 0.12, m.y - tail); g.stroke();
      }
      g.globalAlpha = m.fixed ? 0.45 : 0.85; g.fillStyle = m.c;
      g.beginPath(); g.arc(m.x, m.y, m.s * (m.fixed ? 0.55 : 0.8), 0, 7); g.fill();
    });
    g.globalAlpha = 1;
  }
  function tick(t) {
    const dt = Math.max(0, Math.min(0.05, (t - last) / 1000));
    last = t;
    rush = Math.max(0, rush - dt * 0.55);
    draw(dt);
    busy = wanted || rush > 0;
    if (busy) requestAnimationFrame(tick);
  }
  const go = () => { if (busy || REDUCED) return; busy = true; last = performance.now(); requestAnimationFrame(tick); };
  addEventListener("resize", size);
  size(); go();
  return { lean(x, y) { canvas.style.translate = `${x}px ${y}px`; }, shower() { if (!REDUCED) { rush = 1; go(); } }, run(on) { wanted = on; if (on) go(); } };
}

/* The theme editor. The five colours, the two starting points and the warnings are the ones in the app
   (src/themes/made.ts): both texts need 4.5 to 1 on the background and on the surfaces, and so does white
   on the background, because YouTube Music has white icons.
   `paint(theme)` is told about every change. */
const THEMES = {
  Dark: { bg: "#0f0f0f", surface: "#212121", accent: "#ff0033", ink: "#f1f1f1", quiet: "#aaaaaa", round: 8 },
  "Baiser Nocturne": { bg: "#080a12", surface: "#111524", accent: "#d92b6b", ink: "#eef1f8", quiet: "#98a2b8", round: 0 },
};
function themeEditor(el, { paint = () => {}, calm = () => REDUCED } = {}) {
  const fields = [["bg", "Background"], ["surface", "Surfaces"], ["accent", "Accent"], ["ink", "Text"], ["quiet", "Quieter text"]];
  el.classList.add("te");
  el.innerHTML = `<form aria-label="Theme editor">
      <div class="from">${Object.keys(THEMES).map((n) => `<button type="button" data-theme-from="${n}">${n}</button>`).join("")}</div>
      ${fields.map(([k, n]) => `<label for="te-${k}">${n}<input type="color" id="te-${k}"></label>`).join("")}
      <label for="te-round">Round corners<input type="range" id="te-round" min="0" max="24"></label>
      <p class="warn" role="status"></p>
    </form>
    <div class="mock" aria-hidden="true">
      <div class="m-top"><b>Music</b><span>Search songs, albums, artists</span></div>
      <ul><li>Home</li><li>Explore</li><li>Library</li></ul>
      <div class="m-main"><div class="m-cover">夜</div><div class="m-q"><p>First song<small>An artist</small></p><p>Second song<small>Another artist</small></p><p>Third song<small>An artist</small></p></div></div>
      <div class="m-bar"><b>❚❚</b><span>First song<small>1:04 / 3:03</small></span></div>
    </div>`;
  const mock = el.querySelector(".mock"), warn = el.querySelector(".warn"), $ = (k) => el.querySelector("#te-" + k);
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const apply = () => {
    const t = Object.fromEntries(fields.map(([k]) => [k, $(k).value]));
    t.round = Number($("round").value);
    Object.entries(t).forEach(([k, v]) => (k === "round" ? mock.style.setProperty("--r", v + "px") : mock.style.setProperty("--t-" + k, v)));
    const reads = (text, ...under) => under.every((c) => ratio(text, c) >= 4.5);
    const problems = [
      reads(t.ink, t.bg, t.surface) ? "" : "The text is hard to read on the background or the surfaces.",
      reads(t.quiet, t.bg, t.surface) ? "" : "The quieter text is hard to read on the background or the surfaces.",
      reads("#ffffff", t.bg) ? "" : "YouTube Music is made for dark backgrounds. On this one, some icons and the window buttons are hard to see.",
    ].filter(Boolean);
    warn.classList.toggle("bad", problems.length > 0);
    warn.textContent = problems.join(" ") || "Everything is easy to read. When it isn't, BMP says so here.";
    paint(t);
  };
  /* The old colours stay on top for a moment and are wiped off along a slant */
  const wipe = () => {
    const old = mock.cloneNode(true);
    old.style.cssText += "; position: absolute; inset: 0; z-index: 2; padding: 0; border: 0; min-height: 0;";
    mock.append(old);
    old.animate({ clipPath: ["polygon(0 0, 130% 0, 100% 100%, -30% 100%)", "polygon(130% 0, 130% 0, 100% 100%, 100% 100%)"] }, { duration: 520, easing: "cubic-bezier(.7,0,.2,1)", fill: "both" }).finished.then(() => old.remove(), () => old.remove());
  };
  const from = (name, show) => {
    mock.querySelector(":scope > .mock")?.remove();
    if (show && !calm()) wipe();
    Object.entries(THEMES[name]).forEach(([k, v]) => ($(k).value = v));
    apply();
  };
  el.querySelectorAll("[data-theme-from]").forEach((b) => b.addEventListener("click", () => from(b.dataset.themeFrom, true)));
  el.querySelector("form").addEventListener("input", apply);
  el.querySelector("form").addEventListener("submit", (e) => e.preventDefault());
  from("Baiser Nocturne");
}
