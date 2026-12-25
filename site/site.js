/* The sky and the cards are one thing: every switch on this page is a star, and `lit` holds the lit ones. */
{
  const $ = (id) => document.getElementById(id);
  const all = (q, from = document) => [...from.querySelectorAll(q)];
  const sky = fallingSky($("sky"), 1.2);
  const root = document.documentElement;

  /* Nothing moves by itself for visitors who asked their system for that, or who paused the sky */
  const STILL = "bmp-still";
  let still = false;
  try { still = localStorage.getItem(STILL) === "1"; } catch { /* the sky moves then */ }
  const calm = () => REDUCED || still;

  /* The effects. Each card names the colours that show on its ground in --fx. */
  const fx = starlight($("fx"));
  const NIGHT = ["#e5c07b", "#ffffff", "#f2619a"], OUT = "cubic-bezier(.2,.8,.2,1)";
  const inks = (el) => getComputedStyle(el.closest(".scene")).getPropertyValue("--fx").trim().split(/\s+/);
  const middle = (el) => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
  const onScreen = ([x, y]) => x > 0 && x < innerWidth && y > 40 && y < innerHeight;
  const born = performance.now();
  const cues = new Set(); // what is still to come, so that a pause can call it off
  const later = (what, ms) => { const id = setTimeout(() => { cues.delete(id); what(); }, ms); cues.add(id); };
  const hush = () => { cues.forEach(clearTimeout); cues.clear(); fx.clear(); all(".fell, .stamp").forEach((el) => el.remove()); $("sky").classList.remove("fall"); };

  all("[data-v]").forEach((el) => { el.textContent = VERSION; });
  all("[data-file]").forEach((a) => {
    const file = `BaiserMusicPlayer-${a.dataset.file}-${VERSION}-x64.exe`;
    a.href = `${REPO}/releases/download/v${VERSION}/${file}`;
    a.querySelector("code").textContent = file;
  });

  /* Each page of BMP's settings is a constellation in the shape of what it does.
     p: its stars in a box from 0 to 1, in the order of the list. e: the lines between them. k: its kanji.
     wide and tall: where its centre sits on a wide and on a narrow screen, and how big it is.
     card: the title card it leads to. */
  const ring = (n) => Array.from({ length: n }, (_, i) => [i, (i + 1) % n]);
  const chain = (n) => Array.from({ length: n - 1 }, (_, i) => [i, i + 1]);
  const SHAPES = [
    { card: "playback", p: [[0.08, 0], [0.27, 0.12], [0.47, 0.21], [0.66, 0.33], [0.84, 0.42], [1, 0.52], [0.8, 0.63], [0.62, 0.7], [0.44, 0.82], [0.25, 0.9], [0.06, 1], [0.1, 0.76], [0.05, 0.5], [0.1, 0.25]], e: ring(14), k: [0.36, 0.53], wide: [0.15, 0.27, 1.2], tall: [0.27, 0.11, 1] }, // play
    { card: "sound", p: [[0, 0.62], [0.17, 0.22], [0.33, 0.8], [0.5, 0], [0.66, 1], [0.83, 0.3], [1, 0.56]], e: chain(7), k: [0.86, 0.04], wide: [0.43, 0.18, 0.95], tall: [0.74, 0.12, 0.95] }, // a wave
    { card: "words", p: [[0.1, 0.92], [0.42, 0.8], [0.42, 0.02], [0.92, 0.2], [0.86, 0.56]], e: chain(5), k: [0.67, 0.45], wide: [0.67, 0.26, 0.86], tall: [0.25, 0.375, 0.85] }, // a note
    { card: "look", p: [[0.5, 0], [0.64, 0.36], [1, 0.5], [0.64, 0.64], [0.5, 1], [0.36, 0.64], [0, 0.5], [0.36, 0.36], [0.5, 0.5]], e: ring(8), k: [0.9, 0.12], wide: [0.92, 0.23, 0.96], tall: [0.74, 0.385, 1.2] }, // the star
    { card: "windows", p: [[0, 0.08], [1, 0], [1, 0.3], [0.97, 0.94], [0.03, 1], [0, 0.34]], e: [...ring(6), [2, 5]], k: [0.5, 0.65], wide: [0.11, 0.78, 0.86], tall: [0.25, 0.61, 0.85] }, // a window
    { card: "keep", p: [[0.5, 0], [0.12, 0.58], [0.5, 1], [0.88, 0.58]], e: [[0, 2], [1, 2], [3, 2]], k: [0.88, 0.16], wide: [0.64, 0.8, 0.72], tall: [0.76, 0.62, 0.75] }, // an arrow down
    { card: "connect", p: [[0.5, 0.5], [0.3, 0.2], [0.1, 0.24], [0, 0.55], [0.22, 0.84], [0.72, 0.18], [0.96, 0.32], [0.94, 0.7], [0.7, 0.82]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [0, 5], [5, 6], [6, 7], [7, 8], [8, 0]], k: [0.5, 0.02], wide: [0.38, 0.75, 1.1], tall: [0.29, 0.892, 1.05] }, // two links
    { card: "connect", p: [[0.15, 0.75], [0.85, 0.3]], e: [[0, 1]], k: [0.18, 0.22], wide: [0.88, 0.76, 0.6], tall: [0.76, 0.87, 0.6] },
  ];
  const STAR = "M0-7 1.7-1.7 7 0 1.7 1.7 0 7-1.7 1.7-7 0-1.7-1.7z";
  const HALO = '<defs><radialGradient id="halo"><stop offset="0" stop-color="#f2619a" stop-opacity=".85"/><stop offset=".35" stop-color="#d92b6b" stop-opacity=".3"/><stop offset="1" stop-color="#d92b6b" stop-opacity="0"/></radialGradient></defs>';
  const first = PAGES.map((_, c) => PAGES.slice(0, c).reduce((a, p) => a + p[2].length, 0));
  const find = (name) => PLUGINS.findIndex((p) => p.name === name);

  const SETS = {
    "No interruptions": ["Ad Blocker", "SponsorBlock", "Skip Silences", "Skip Disliked Songs", "Artist Blocklist", "Skip AI Music"],
    "Sing along": ["Synced Lyrics", "Now Playing", "Repeat a Part", "Playback Speed", "Video Toggle"],
    "Fall asleep": ["Sleep Timer", "Normalize Volume", "Crossfade", "Skip Silences", "Exponential Volume"],
    "On stream": ["Tuna OBS", "Amuse", "Lumia Stream", "Discord Rich Presence", "Notifications"],
    "New in BMP": PLUGINS.filter((p) => p.fresh).map((p) => p.name),
  };
  const whole = (set) => SETS[set].every((name) => lit.has(find(name)));

  /* What is lit is kept in the browser, where the browser allows it */
  const KEY = "bmp-sky";
  const kept = () => { try { return JSON.parse(localStorage.getItem(KEY)).map(find).filter((n) => n >= 0); } catch { return null; } };
  const keep = () => { own = true; try { localStorage.setItem(KEY, JSON.stringify([...lit].map((n) => PLUGINS[n].name))); } catch { /* it is only kept for this visit then */ } };
  let own = kept() !== null; // false while the sky is still the example below
  const lit = new Set(kept() ?? ["Ad Blocker", "Equalizer", "Synced Lyrics", "Now Playing", "Mini Player", "Downloader", "Discord Rich Presence"].map(find));
  let pick = find("Synced Lyrics"), byHand = 0, told = pick;

  /* ---- the cards' own constellations and switches ---- */
  const lines = (s, to = 100) => s.e.map(([a, b], i) => `<line class="edge" pathLength="1" style="--i:${i}" x1="${s.p[a][0] * to}" y1="${s.p[a][1] * to}" x2="${s.p[b][0] * to}" y2="${s.p[b][1] * to}"/>`).join("");
  const about = (c) => `Settings page: ${PAGES[c][0]}`;
  all("[data-plugin]").forEach((b) => { b.dataset.n = find(b.dataset.plugin); });
  all(".strip").forEach((el) => {
    const c = Number(el.dataset.c), s = SHAPES[c], done = all("[data-n]", el.closest(".scene")).map((b) => Number(b.dataset.n));
    const chips = PAGES[c][2].map((p, i) => [first[c] + i, p]).filter(([n]) => !done.includes(n));
    const fig = el.classList.contains("bare") ? '<i class="star"></i>' : `<svg class="fig" viewBox="-8 -8 116 116" aria-hidden="true">${lines(s)}${s.p.map(([x, y], i) => `<g data-star="${first[c] + i}" transform="translate(${x * 100} ${y * 100})"><path class="pt" d="${STAR}"/></g>`).join("")}</svg>`;
    el.innerHTML = `<a class="back" href="#night" data-c="${c}">${fig}<span>Back to the sky</span></a>
      <div><div class="chips" role="group" aria-label="${PAGES[c][0]}">${chips.map(([n, [name, , fresh]]) => `<button class="chip" type="button" role="switch" data-n="${n}"><i class="star"></i>${name}${fresh ? "<small>new</small>" : ""}</button>`).join("")}</div>
      <p class="does">${about(c)}</p></div>`;
  });
  {
    const c = 6, s = SHAPES[c];
    $("map").innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines(s)}</svg>` + s.p.map(([x, y], i) => { const [name, , fresh] = PAGES[c][2][i]; return `<button class="node" type="button" role="switch" data-n="${first[c] + i}" style="--n:${i};left:${x * 100}%;top:${y * 100}%"><i class="star"></i><span class="nm">${name}${fresh ? " · new" : ""}</span></button>`; }).join("");
    $("map").insertAdjacentHTML("afterend", `<p class="does">${about(c)}</p>`);
  }
  { // the mini player, framed by the constellation of the windows
    const c = 4, s = { ...SHAPES[c], p: SHAPES[c].p.map(([x, y]) => [x, y > 0.2 && y < 0.5 ? y * 0.62 : y]) }; // with a lower title bar
    $("peek").insertAdjacentHTML("beforeend", `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines(s)}</svg>${s.p.map(([x, y], i) => `<i class="star" data-star="${first[c] + i}" style="left:${x * 100}%;top:${y * 100}%"></i>`).join("")}`);
  }
  { // what each plugin does, for screen readers
    const notes = document.createElement("div");
    notes.hidden = true;
    notes.append(...PLUGINS.map((p, n) => Object.assign(document.createElement("span"), { id: "does-" + n, textContent: p.does })));
    document.body.append(notes);
  }
  const line = (el) => (el.closest("#map") ? $("map").nextElementSibling : el.closest(".scene").querySelector(".strip .does"));
  const tell = (el) => { const p = PLUGINS[el.dataset.n]; line(el).textContent = `${p.name}: ${p.does}`; };
  all("main button[data-n]").forEach((b) => {
    if (b.id === "s-flip") return;
    b.setAttribute("aria-describedby", "does-" + b.dataset.n);
    b.addEventListener("click", () => { tell(b); flip(Number(b.dataset.n), line(b), b); });
    b.addEventListener("pointerenter", () => tell(b));
    b.addEventListener("focus", () => tell(b));
  });

  /* ---- the sky, drawn for the room there is ---- */
  function draw() {
    const { width: w, height: h } = $("chart").getBoundingClientRect(), wide = innerWidth > 1000, top = $("bar").offsetTop + $("bar").offsetHeight + 12;
    const area = wide ? { x: w * 0.38, y: top, w: w * 0.59, h: h - 178 - top } : { x: 10, y: 10, w: w - 20, h: h - 40 };
    const unit = wide ? Math.min(area.w / 4.7, area.h / 2.35) : Math.min(area.w / 2.6, area.h / 5.4);
    $("chart").setAttribute("viewBox", `0 0 ${w} ${h}`);
    $("chart").style.setProperty("--gone", `${Math.round(performance.now() - born)}ms`); // the opening goes on where it was when this is drawn again
    $("chart").innerHTML = HALO + '<path class="line" id="mine" pathLength="1"/><path class="line" id="run" pathLength="1"/>' + SHAPES.map((s, c) => {
      const [cx, cy, k] = wide ? s.wide : s.tall, size = unit * k, x0 = area.x + area.w * cx - size / 2, y0 = area.y + area.h * cy - size / 2;
      const at = s.p.map(([x, y]) => [x0 + x * size, y0 + y * size]), low = Math.max(...at.map((p) => p[1]));
      return `<g class="con" data-c="${c}" data-x="${x0 + size / 2}" data-y="${y0 + size / 2}">${s.e.map(([a, b]) => `<line class="edge" x1="${at[a][0]}" y1="${at[a][1]}" x2="${at[b][0]}" y2="${at[b][1]}"/>`).join("")}
        <g class="to"><rect x="${x0 + size / 2 - 80}" y="${low + 14}" width="160" height="34" fill="transparent"/>${["name under", "name"].map((k) => `<text class="${k}" text-anchor="middle" x="${x0 + size / 2}" y="${low + 36}">${PAGES[c][0]}</text>`).join("")}
        <text class="sign" text-anchor="middle" x="${x0 + size * s.k[0]}" y="${y0 + size * s.k[1] + 12}">${PAGES[c][1]}</text></g>
        ${at.map(([x, y], i) => { const n = first[c] + i; return `<g class="st${PLUGINS[n].fresh ? " new" : ""}${n % 3 ? "" : " tw"}" data-star="${n}" style="--i:${n % 7};--at:${Math.round((x / w) * 700)}ms" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle class="halo" r="26"/><circle class="hit" r="${wide ? 15 : 19}"/><path class="pt" d="${STAR}"/></g>`; }).join("")}</g>`;
    }).join("") + '<text class="tip" id="tip" text-anchor="middle"></text>';
    paint();
  }
  const star = (n) => $("chart").querySelector(`[data-star="${n}"]`);
  const place = (n) => star(n).getAttribute("transform").match(/[\d.]+/g).map(Number);

  /* One short line through every lit star: on to the nearest one left, then untangled by turning
     a stretch around wherever that makes the line shorter. */
  function way() {
    const left = [...lit].map((n) => ({ n, at: place(n) })).sort((a, b) => a.at[0] - b.at[0]), path = left.splice(0, 1);
    const gap = (a, b) => (a && b ? Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) : 0);
    while (left.length) {
      const far = left.map((p) => gap(p, path.at(-1)));
      path.push(...left.splice(far.indexOf(Math.min(...far)), 1));
    }
    for (let better = true; better;) {
      better = false;
      for (let i = 0; i < path.length - 1; i += 1) for (let k = i + 1; k < path.length; k += 1) {
        if (gap(path[i - 1], path[k]) + gap(path[i], path[k + 1]) < gap(path[i - 1], path[i]) + gap(path[k], path[k + 1]) - 0.01) {
          path.splice(i, k - i + 1, ...path.slice(i, k + 1).reverse());
          better = true;
        }
      }
    }
    return path;
  }
  function tip(n) {
    const [x, y] = place(n), w = $("chart").clientWidth, half = PLUGINS[n].name.length * 4.3, t = $("tip");
    t.textContent = PLUGINS[n].name;
    t.setAttribute("x", Math.max(half + 6, Math.min(w - half - 6, x)));
    t.setAttribute("y", y - 24);
  }

  /* The card with only your stars on it, and where to find them in the app */
  function yours(path) {
    const { width: w, height: h } = $("mine-big").getBoundingClientRect(), pad = 46;
    const xs = path.map((p) => p.at[0]), ys = path.map((p) => p.at[1]);
    const [x0, y0, wide, high] = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs) || 1, Math.max(...ys) - Math.min(...ys) || 1];
    const k = Math.min((w - pad * 2) / wide, (h - pad * 2) / high, 2.4);
    const at = path.map(({ at: [x, y] }) => [(w - wide * k) / 2 + (x - x0) * k, (h - high * k) / 2 + (y - y0) * k]);
    $("mine-big").setAttribute("viewBox", `0 0 ${w || 1} ${h || 1}`);
    $("mine-big").innerHTML = (path.length ? `<path class="line" pathLength="1" d="M${at.map((p) => p.map((v) => v.toFixed(1))).join("L")}"/>` : "")
      + path.map(({ n }, i) => `<g class="st${PLUGINS[n].fresh ? " new" : ""}" style="--at:${(i / path.length).toFixed(3)}" transform="translate(${at[i][0].toFixed(1)} ${at[i][1].toFixed(1)})"><circle class="halo" r="34"/><path class="pt" d="${STAR}" transform="scale(2.3)"/></g>`).join("")
      + (path.length <= 8 && innerWidth > 760 ? path.map(({ n }, i) => { const half = PLUGINS[n].name.length * 4.2; return `<text style="--at:${(i / path.length).toFixed(3)}" text-anchor="middle" x="${Math.max(half, Math.min(w - half, at[i][0])).toFixed(1)}" y="${(at[i][1] - 26).toFixed(1)}">${PLUGINS[n].name}</text>`; }).join("") : "");
    const groups = PAGES.map(([page, kan], c) => ({ page, kan, names: PAGES[c][2].map(([name]) => name).filter((_, i) => lit.has(first[c] + i)) })).filter((g) => g.names.length);
    // Japanese names a constellation with 座 at the end. This one goes by its three brightest parts.
    const top = [...groups].sort((a, b) => b.names.length - a.names.length).slice(0, 3);
    const name = lit.size === PLUGINS.length ? "全天" : top.map((g) => g.kan).join("") + "座";
    $("y-kan").textContent = top[0]?.kan ?? "星";
    $("y-name").innerHTML = lit.size ? `<b lang="ja">${name}</b>${lit.size === 1 ? "One star" : lit.size + " stars"}${own ? "" : ", lit as an example. Change any of them and it is yours"}. In BMP, open the settings with Ctrl and comma and switch these on:` : "The sky is dark. Light a star on any card, and it shows up here.";
    $("y-title").innerHTML = own ? "Your own <em>constellation</em>" : "A first <em>constellation</em>";
    $("y-go").hidden = !lit.size;
    $("y-back").classList.toggle("quiet", lit.size > 0);
    $("picks").innerHTML = groups.map((g) => `<div><b aria-hidden="true">${g.kan}</b><dt>${g.page}</dt><dd>${g.names.join(", ")}</dd></div>`).join("");
  }

  /* Everything that shows what is lit */
  function paint() {
    const p = PLUGINS[pick];
    all("[data-star]").forEach((el) => { const n = Number(el.dataset.star); el.classList.toggle("on", lit.has(n)); el.classList.toggle("sel", n === pick); });
    all("main button[data-n]").forEach((b) => b.setAttribute("aria-checked", String(lit.has(Number(b.dataset.n)))));
    const has = PAGES.map((page, c) => page[2].filter((_, i) => lit.has(first[c] + i)).length);
    all(".con").forEach((el, c) => el.classList.toggle("full", has[c] === PAGES[c][2].length));
    all("#rail [data-c]").forEach((a) => a.classList.toggle("lit", has[a.dataset.c] > 0 || (a.dataset.c === "6" && has[7] > 0)));
    const path = way(), d = path.length ? "M" + path.map((s) => s.at).join("L") : "";
    $("mine").setAttribute("d", d); $("run").setAttribute("d", d);
    $("tally").textContent = lit.size || "";
    tip(pick); yours(path);
    $("s-name").textContent = `${p.page} // ${p.name}`;
    $("s-does").textContent = p.does + (p.fresh ? " New in BMP." : "");
    if (told !== pick && !calm()) {
      $("s-name").animate({ clipPath: ["inset(-1px 100% -1px -1px)", "inset(-1px)"] }, { duration: 260, easing: OUT });
      $("s-does").animate({ translate: ["-14px 0", "0 0"], opacity: [0.1, 1] }, { duration: 320, easing: OUT });
    }
    told = pick;
    $("s-flip").dataset.n = pick;
    $("s-flip").setAttribute("aria-checked", String(lit.has(pick)));
    $("s-flip").setAttribute("aria-label", p.name);
    $("s-word").textContent = lit.has(pick) ? "On" : "Off";
    all("button", $("sets")).forEach((b) => { if (SETS[b.textContent]) b.setAttribute("aria-pressed", String(whole(b.textContent))); });
    level(lit.has(find("Normalize Volume")));
  }

  /* ---- what is seen when a star is lit or put out ---- */
  /* A glint runs along your constellation. With `anew` the whole line is drawn again. */
  function trace(anew) {
    if (calm() || !lit.size) return;
    if (anew) $("mine").animate({ strokeDasharray: ["0 1", "1 0"] }, { duration: 900, easing: "cubic-bezier(.6,0,.2,1)" });
    $("run").animate({ strokeDashoffset: [0.14, -1] }, { duration: 1200, delay: anew ? 500 : 0, easing: "cubic-bezier(.5,0,.4,1)" });
  }
  function shineInSky(n, wait = 0) {
    const el = star(n), at = middle(el.querySelector(".pt"));
    el.querySelector(".halo").animate({ transform: ["scale(.1)", "scale(2.1)", "scale(1)"], opacity: [0, 1, 1] }, { duration: 560, delay: wait * 1000, easing: OUT, fill: "backwards" });
    if (!onScreen(at)) return;
    const colours = PLUGINS[n].fresh ? ["#e5c07b", "#ffe0a3", "#ffffff"] : NIGHT;
    fx.burst(...at, { colours, wait, n: 22, speed: 340, r: 8 }); fx.ring(...at, { colour: colours[0], wait, r: 84 });
  }
  /* A star lit on a card flies to your constellation in the rail */
  function send(at, colour) {
    const mine = $("tally").parentElement;
    if (!mine.offsetWidth) return;
    const to = middle(mine);
    fx.comet(...at, ...to, { colour, bend: at[1] > to[1] ? -0.2 : 0.2, end() {
      fx.ring(...to, { colour: "#e5c07b", r: 46 }); fx.burst(...to, { colours: NIGHT, n: 9, speed: 170 });
      mine.querySelector("b").animate({ scale: [1.7, 1], color: ["#e5c07b", "#e5c07b", "#8590ab"] }, { duration: 620, easing: OUT });
    } });
  }
  /* A word that is struck out falls apart along the cut */
  function strike(b, colours) {
    const word = b.querySelector("span"), { left, right, top, height, width } = word.getBoundingClientRect(), y = top + height * 0.54, tilt = width * 0.011;
    fx.slash(left - 26, y + tilt, right + 34, y - tilt, { colour: colours[0], width: 12 });
    fx.burst(right + 14, y - tilt, { colours, wait: 0.1, n: 24, speed: 340, r: 8 });
    word.animate({ color: ["transparent", "transparent", "#7d818d"] }, { duration: 640 });
    [["polygon(-5% 0, 105% 0, 105% 50%, -5% 57%)", `${height * -0.2}px ${height * -0.34}px`, "-2.4deg"], ["polygon(-5% 57%, 105% 50%, 105% 110%, -5% 110%)", `${height * 0.25}px ${height * 0.38}px`, "2deg"]].forEach(([clipPath, translate, rotate]) => {
      const half = document.createElement("b");
      half.className = "half"; half.ariaHidden = "true"; half.textContent = word.firstChild.textContent; half.style.clipPath = clipPath;
      word.append(half);
      half.animate({ translate: ["0 0", translate], rotate: ["0deg", rotate], opacity: [1, 0.9, 0] }, { duration: 520, delay: 70, easing: "cubic-bezier(.15,.7,.3,1)", fill: "both" }).finished.finally(() => half.remove());
    });
    return [right + 14, y - tilt];
  }
  function shine(n, b) {
    const on = lit.has(n);
    if (b.closest("#night")) {
      if (on) { shineInSky(n); trace(); } else { const at = middle(star(n)); if (onScreen(at)) fx.drop(...at, { colour: "#c9d1e6" }); }
      return;
    }
    const colours = inks(b), at = middle(b.querySelector(".star") ?? b);
    if (!on) { if (!b.closest(".skips")) fx.drop(...at, { colour: colours[0] }); return; }
    const from = b.closest(".skips") ? strike(b, colours) : at;
    if (from === at) { fx.burst(...at, { colours, n: 20, speed: 320, r: 7 }); fx.ring(...at, { colour: colours[0], r: 66 }); }
    send(from, colours[0]);
  }
  /* A whole constellation, stamped on the page with its kanji */
  function stamp(kan, text) {
    const el = document.createElement("div");
    el.className = "stamp"; el.ariaHidden = "true";
    el.innerHTML = `<b lang="ja">${kan}</b><span>${text}</span>`;
    document.body.append(el);
    fx.ring(innerWidth / 2, innerHeight / 2, { colour: "#e5c07b", r: Math.max(innerWidth, innerHeight) * 0.42, life: 0.7, wait: 0.2 });
    fx.burst(innerWidth / 2, innerHeight / 2, { colours: NIGHT, n: 46, speed: 900, gravity: 300, wait: 0.2, r: 12 });
    later(() => el.remove(), 1900);
  }
  /* The hub's phrase as title cards, the first time. Then the sky comes down, each time. */
  let vowed = false;
  function starsFall() {
    const lead = vowed ? 0 : 1750;
    if (!vowed) {
      const el = document.createElement("div");
      el.className = "fell"; el.ariaHidden = "true";
      el.innerHTML = "<b>I've decided.</b><b>I'll make those stars...</b><b>Fall~</b>";
      document.body.append(el);
      later(() => el.remove(), 3700);
    }
    vowed = true;
    later(() => {
      $("sky").classList.add("fall"); sky.shower(); fx.rain(Math.round(24 + innerWidth / 30), NIGHT);
      document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest(".scene")?.animate({ translate: ["0 0", "-8px 6px", "7px -5px", "-4px 3px", "2px -1px", "0 0"] }, { duration: 420, delay: 420 });
      later(() => $("sky").classList.remove("fall"), 2600);
    }, lead);
  }

  /* Light a star, or put it out. `b` is what was pressed. What happened is said after what is in `where`:
     a constellation that is complete now, and with four stars in a row the hub's phrase. */
  function flip(n, where = $("s-does"), b = star(n)) {
    const c = PAGES.findIndex((p) => p[0] === PLUGINS[n].page), say = (text) => where.insertAdjacentHTML("beforeend", ` <b class="vow">${text}</b>`);
    pick = n;
    if (lit.delete(n)) byHand = 0; else { lit.add(n); byHand += 1; }
    keep(); paint();
    if (!calm()) shine(n, b.isConnected ? b : star(n));
    const full = lit.has(n) && PAGES[c][2].every((_, i) => lit.has(first[c] + i)), fourth = byHand === 4;
    if (full) say(lit.size === PLUGINS.length ? "The whole sky is lit." : `Every star of ${PAGES[c][0]} is lit.`);
    if (fourth) { byHand = 0; say("“I've decided. I'll make those stars... Fall~”"); }
    if (calm()) return;
    if (full && lit.size === PLUGINS.length) { stamp("全天", "The whole sky"); vowed = true; starsFall(); }
    else if (fourth) starsFall();
    else if (full) later(() => stamp(PAGES[c][1], `${PAGES[c][0]}, all ${PAGES[c][2].length} stars`), 260);
  }

  /* A set adds its stars to yours, one after another. Pressed again it takes them back, but not those another
     lit set needs. */
  $("sets").innerHTML = [...Object.keys(SETS), "Clear sky"].map((n) => `<button type="button">${n}</button>`).join("");
  $("sets").addEventListener("click", (e) => {
    const name = e.target.closest("button")?.textContent, names = SETS[name], before = new Set(lit);
    if (!name) return;
    byHand = 0;
    if (!names) lit.clear();
    else if (whole(name)) {
      const needed = Object.keys(SETS).filter((o) => o !== name && whole(o)).flatMap((o) => SETS[o]);
      names.filter((n) => !needed.includes(n)).forEach((n) => lit.delete(find(n)));
    } else { names.forEach((n) => lit.add(find(n))); pick = find(names[0]); }
    keep(); paint();
    if (calm()) return;
    [...lit].filter((n) => !before.has(n)).forEach((n, i) => shineInSky(n, i * 0.07));
    [...before].filter((n) => !lit.has(n)).forEach((n, i) => { const at = middle(star(n)); if (onScreen(at)) fx.drop(...at, { colour: PLUGINS[n].fresh ? "#e5c07b" : "#c9d1e6", wait: i * 0.03 }); });
    trace(lit.size > before.size);
  });
  $("s-flip").addEventListener("click", () => flip(pick));

  /* A constellation's name flies you into it, and its card opens on the other side. The small constellation
     on a card flies you back out. */
  const con = (c) => $("chart").querySelector(`.con[data-c="${c}"]`);
  const jump = (id, by = 0) => {
    root.style.scrollBehavior = "auto";
    location.hash = id; $(id).scrollIntoView();
    if (by) scrollBy(0, by);
    root.style.scrollBehavior = "";
  };
  /* Every way to another card on this page is a cut */
  const goTo = (id, by = 0, then = () => {}) => {
    const go = () => { jump(id, by); then(); };
    if (calm()) { go(); return Promise.resolve(); }
    fx.slash(innerWidth * 0.63, -10, innerWidth * 0.37, innerHeight + 10, { colour: "#ffffff", width: 16, life: 0.34 });
    return cutTo(go, $(id));
  };
  const zoom = (c, frames, options) => {
    $("chart").style.transformOrigin = `${con(c).dataset.x}px ${con(c).dataset.y}px`;
    return $("chart").animate(frames, options);
  };
  const centre = (c) => { const { left, top } = $("chart").getBoundingClientRect(); return [left + Number(con(c).dataset.x), top + Number(con(c).dataset.y)]; };
  function fly(c, from = centre(c)) {
    const go = SHAPES[c].card;
    if (calm()) return jump(go);
    fx.warp(...from, { colours: NIGHT });
    const way = zoom(c, { transform: ["none", "scale(7)"] }, { duration: 480, easing: "cubic-bezier(.6,0,.9,.5)", fill: "forwards" });
    setTimeout(() => goTo(go).finally(() => way.cancel()), 330); // the cut comes while the stars still rush past
  }
  function flyBack(c) {
    const mine = PAGES[c][2].map((_, i) => first[c] + i);
    if (!mine.includes(pick)) pick = mine.find((n) => lit.has(n)) ?? mine[0];
    paint();
    // on a narrow screen the sky is taller than the screen: stop at the constellation
    const chart = $("chart").getBoundingClientRect(), night = $("night").getBoundingClientRect();
    goTo("night", innerWidth > 1000 ? 0 : Math.max(0, chart.top - night.top + Number(con(c).dataset.y) - innerHeight * 0.38), () => {
      if (calm()) return;
      fx.warp(...centre(c), { colours: NIGHT, back: true, n: 110, life: 0.62 });
      zoom(c, { transform: ["scale(5)", "none"], opacity: [0, 1] }, { duration: 760, easing: "cubic-bezier(.1,.7,.2,1)" });
    });
  }
  const plain = (e) => !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey);
  $("chart").addEventListener("click", (e) => {
    const st = e.target.closest(".st"), to = e.target.closest(".to");
    if (st) flip(Number(st.dataset.star)); else if (to) fly(Number(to.closest(".con").dataset.c));
  });
  $("chart").addEventListener("pointerover", (e) => { const st = e.target.closest(".st"); if (st) tip(Number(st.dataset.star)); });
  $("chart").addEventListener("pointerout", () => tip(pick));
  $("peek").addEventListener("click", (e) => { if (plain(e)) { e.preventDefault(); fly(4, middle($("peek"))); } });
  all(".back").forEach((a) => a.addEventListener("click", (e) => { if (plain(e)) { e.preventDefault(); flyBack(Number(a.dataset.c)); } }));
  all('.rail a, .top a[href^="#"], .btn[href^="#"]').forEach((a) => a.addEventListener("click", (e) => { if (plain(e)) { e.preventDefault(); goTo(a.hash.slice(1)); } }));

  /* The night leans a little with the pointer */
  $("night").addEventListener("pointermove", (e) => {
    if (calm() || e.pointerType !== "mouse") return;
    const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
    $("night").firstElementChild.style.transform = `translate(${(x * -34).toFixed(1)}px, ${(y * -24).toFixed(1)}px)`;
    sky.lean((x * 16).toFixed(1), (y * 12).toFixed(1));
  });

  /* ---- 詞: the lyric sheet lights words, or whole lines when furigana is on. It sings only while it is in
     view. When nothing may move, a button goes through it line by line. ---- */
  let speed = 1, at = 0, timer = 0, onStage = false;
  const verses = [...$("sheet").children];
  const pressed = (b) => b.getAttribute("aria-pressed") === "true";
  const press = (b) => { b.setAttribute("aria-pressed", String(!pressed(b))); return pressed(b); };
  const steps = () => verses.flatMap((p, l) => (pressed($("ruby")) || calm() ? [{ l, n: all("i", p).length }] : all("i", p).map((_, w) => ({ l, w, n: 1 }))));
  /* A star goes down the line with the voice */
  const voice = document.createElement("b");
  voice.className = "star voice"; voice.ariaHidden = "true";
  $("sheet").append(voice);
  function follow({ l, w, n }) {
    voice.hidden = !onStage || calm();
    if (voice.hidden) return;
    const sheet = $("sheet").getBoundingClientRect(), words = all("i", verses[l]), a = words[w ?? 0].getBoundingClientRect(), b = words[w ?? n - 1].getBoundingClientRect();
    const x = a.left - sheet.left - 13, y = a.top - sheet.top;
    voice.animate({ translate: [`${x}px ${y}px`, `${x}px ${y + b.bottom - a.top}px`] }, { duration: (n * 620) / speed, fill: "forwards" });
  }
  function sing() {
    const beats = steps();
    if (at >= beats.length) at = 0;
    const now = beats[at];
    verses.forEach((p, l) => all("i", p).forEach((el, w) => el.classList.toggle("lit", l === now.l && (now.w === undefined || w <= now.w))));
    at += 1;
    follow(now);
    clearTimeout(timer);
    if (onStage && !calm()) timer = setTimeout(sing, (now.n * 620) / speed);
  }
  all("[data-speed]").forEach((b) => b.addEventListener("click", () => {
    speed = Number(b.dataset.speed);
    all("[data-speed]").forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
    at = 0; sing();
  }));
  $("next").addEventListener("click", sing);
  $("ruby").addEventListener("click", (e) => { const on = press(e.currentTarget); verses.forEach((p) => p.classList.toggle("no-ruby", !on)); at = 0; sing(); });
  $("trans").addEventListener("click", (e) => { const on = press(e.currentTarget); all("small", $("sheet")).forEach((s) => { s.hidden = !on; }); });

  /* ---- 音: seven songs under the seven stars of this card, a wave until Normalize Volume is lit ---- */
  const WAVE = SHAPES[1].p.map(([, y]) => 18 + (1 - y) * 64), heights = [...WAVE];
  $("bars").innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline/></svg>' + WAVE.map((_, i) => `<i><b class="star" data-star="${first[1] + i}"></b></i>`).join("");
  const bars = all("i", $("bars")), wave = $("bars").querySelector("polyline");
  let even, frame = 0, risen = false;
  const target = () => WAVE.map((h, i) => (even ? 52 + (i % 3) * 2 : h));
  const put = (list) => {
    list.forEach((h, i) => { heights[i] = h; bars[i].style.setProperty("--h", h.toFixed(2)); });
    wave.setAttribute("points", list.map((h, i) => `${(((i + 0.5) / 7) * 100).toFixed(2)},${(100 - h).toFixed(2)}`).join(" "));
  };
  /* to where they belong, one after another and a little too far at first */
  function grow(lag, time) {
    const from = [...heights], to = target(), start = performance.now();
    cancelAnimationFrame(frame);
    const step = (t) => {
      const k = to.map((_, i) => Math.min(1, Math.max(0, (t - start - i * lag) / time)));
      put(to.map((h, i) => from[i] + (h - from[i]) * (1 + 2.6 * (k[i] - 1) ** 3 + 1.6 * (k[i] - 1) ** 2)));
      if (k.at(-1) < 1) frame = requestAnimationFrame(step);
    };
    step(start);
  }
  function rise() { if (!risen) { risen = true; grow(70, 700); } }
  function level(on) {
    if (on === even) return;
    even = on;
    $("bars").setAttribute("aria-label", on ? "Seven songs as bars of about the same loudness" : "Seven songs as bars of different loudness");
    if (risen && !calm()) grow(40, 700); else put(risen || calm() ? target() : WAVE.map(() => 2));
  }

  /* ---- 彩 ---- */
  themeEditor($("editor"), { calm });

  /* ---- 蔵: the folder patterns are the ones in the app's Downloader menu, and a name turns safe for Windows
     the way it does there (song-path.ts, with filenamify) ---- */
  const FIELD = /\{(artist|album|title|year|track|playlist)\}/gi;
  const safe = (name) => {
    const text = [...name].slice(0, 80).join("").replace(/[. ]+$/, "").replace(/[<>:"/\\|?*]+/g, "_") || "_";
    return text.replace(/^(con|prn|aux|nul|com\d|lpt\d)(?= *(\.|$))/i, "$1_");
  };
  const SONGS = [
    { artist: "Yoru Radio", album: "Window Seat", year: "2024", track: "01", title: "Last Train", playlist: "Night drive" },
    { artist: "Yoru Radio", album: "Window Seat", year: "2024", track: "02", title: "Lamplight", playlist: "Night drive" },
    { artist: "Yoru Radio", album: "Paper Moon", year: "2026", track: "01", title: "Tidewater", playlist: "Night drive" },
    { artist: "Slow Comet", album: "Four Stars", year: "2025", track: "03", title: "Afterglow", playlist: "Night drive" },
    { artist: "Slow Comet", album: "Four Stars", year: "2025", track: "04", title: "Long Way Down", playlist: "Night drive" },
  ];
  function tree(pattern) {
    const top = { dirs: new Map(), files: [] };
    SONGS.forEach((s) => {
      let here = top;
      pattern.split(/[\\/]+/).map((part) => part.replace(FIELD, (_, key) => s[key.toLowerCase()]).trim()).filter(Boolean).map(safe).forEach((name) => {
        if (!here.dirs.has(name)) here.dirs.set(name, { dirs: new Map(), files: [] });
        here = here.dirs.get(name);
      });
      here.files.push(`${s.artist} - ${s.title}.mp3`);
    });
    const rows = [];
    const row = (text, d, dir) => { const el = document.createElement("div"); el.textContent = text; el.style.setProperty("--d", d); el.style.setProperty("--n", rows.length); if (dir) el.className = "dir"; rows.push(el); };
    const walk = (node, d) => { node.dirs.forEach((sub, name) => { row(name, d, true); walk(sub, d + 1); }); node.files.forEach((f) => row(f, d)); };
    row("Downloads", 0, true); walk(top, 1);
    $("tree").replaceChildren(...rows);
    all("button", $("folders")).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pattern === pattern)));
  }
  $("folders").addEventListener("click", (e) => { if (e.target.dataset.pattern !== undefined) { $("own").value = e.target.dataset.pattern; tree($("own").value); $("tree").classList.remove("typed"); } });
  $("own").addEventListener("input", () => { $("tree").classList.add("typed"); tree($("own").value); });
  tree($("own").value);

  $("people").textContent = PEOPLE.join(", ");

  /* ---- 繋: the song goes round both links, and what is lit answers it ---- */
  const ROUND = [0, 1, 2, 3, 4, 0, 5, 6, 7, 8], nodes = all(".node"), songs = [0, 1, 2].map((i) => { const b = document.createElement("b"); b.className = "star song"; b.style.setProperty("--i", i); $("map").append(b); return b; });
  let leg = 0, round = 0, onAir = false;
  function pass() {
    clearTimeout(round);
    const { clientWidth: w, clientHeight: h } = $("map"), go = onAir && !calm() && innerWidth > 760;
    songs.forEach((b) => { b.hidden = !go; });
    if (!go) return;
    const [a, b] = [ROUND[leg], ROUND[(leg + 1) % ROUND.length]].map((i) => [SHAPES[6].p[i][0] * w, SHAPES[6].p[i][1] * h]), ms = Math.hypot(a[0] - b[0], a[1] - b[1]) * 2.3;
    songs.forEach((el, i) => el.animate({ translate: [a, b].map(([x, y]) => `${x}px ${y}px`) }, { duration: ms, delay: i * 75, fill: "both" }));
    leg = (leg + 1) % ROUND.length;
    round = setTimeout(() => {
      const node = nodes[ROUND[leg]];
      if (lit.has(Number(node.dataset.n))) {
        const at = middle(node.querySelector(".star"));
        if (onScreen(at)) fx.ring(...at, { colour: "#ffffff", r: 58, life: 0.8 });
        node.querySelector(".star").animate({ scale: [2.3, 1.6] }, { duration: 500, easing: OUT });
      }
      pass();
    }, ms);
  }

  /* ---- 得: a download leaves with a few stars ---- */
  all("[data-file]").forEach((a) => a.addEventListener("click", () => { if (!calm()) { const at = middle(a.querySelector("b")); fx.burst(...at, { colours: inks(a), n: 30, speed: 420 }); fx.ring(...at, { colour: "#d92b6b", r: 110 }); } }));

  /* The rail follows the card in view, and a constellation draws itself when its card arrives */
  const links = all(".rail a");
  const watch = new IntersectionObserver((seen) => seen.forEach((s) => {
    if (!s.isIntersecting) return;
    links.forEach((a) => { const on = a.hash === "#" + s.target.id; a.classList.toggle("on", on); if (on) { a.setAttribute("aria-current", "true"); $("mark").style.translate = `0 ${a.offsetTop}px`; $("mark").style.height = `${a.offsetHeight}px`; } else a.removeAttribute("aria-current"); });
    s.target.classList.add("seen");
  }), { rootMargin: "-45% 0px -50% 0px" });
  all(".scene").forEach((s) => watch.observe(s));
  /* and what is on a card comes in when the card does. Your constellation draws itself each time. */
  const arrive = new IntersectionObserver((seen) => seen.forEach((s) => {
    if (s.isIntersecting) s.target.classList.add("in"); else if (s.target.id === "yours") s.target.classList.remove("in");
    if (s.isIntersecting && s.target.id === "sound") rise();
  }), { rootMargin: "0px 0px -18% 0px" });
  all(".scene").forEach((s) => arrive.observe(s));

  /* What moves by itself moves only while it can be seen, and not at all once it is paused */
  const inView = new Set();
  const stage = () => sky.run(!calm() && all(".night").some((s) => inView.has(s)));
  const eye = new IntersectionObserver((seen) => {
    seen.forEach((s) => (s.isIntersecting ? inView.add(s.target) : inView.delete(s.target)));
    stage();
    const now = inView.has($("words"));
    if (now !== onStage) { onStage = now; if (now && !calm()) sing(); else clearTimeout(timer); }
    if (inView.has($("connect")) !== onAir) { onAir = !onAir; pass(); }
  }, { rootMargin: "-78px 0px -8px 0px" }); // what is only behind the header is out of view
  [...all(".night"), $("words"), $("connect")].forEach((s) => eye.observe(s));
  function settle() {
    root.classList.toggle("still", calm()); root.classList.toggle("fx", !calm());
    if (calm()) { hush(); cancelAnimationFrame(frame); risen = true; put(target()); }
    $("hold").classList.toggle("play", still);
    $("hold").lastElementChild.textContent = still ? "Move the sky" : "Pause the sky";
    $("speeds").hidden = calm(); $("next").hidden = !calm();
    stage(); at = 0; sing(); pass();
  }
  $("hold").hidden = REDUCED;
  $("hold").addEventListener("click", () => { still = !still; try { localStorage.setItem(STILL, still ? "1" : "0"); } catch { /* only for this visit then */ } settle(); });

  const room = new ResizeObserver(draw);
  room.observe($("chart")); room.observe($("mine-big")); room.observe($("bar"));
  setTimeout(() => root.classList.remove("dawn"), 2800);
  draw(); settle();
}
