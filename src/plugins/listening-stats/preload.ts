// The page of the stats window. It runs as the window's preload script, so the
// page itself needs no script and no access to the app.
import { ipcRenderer } from 'electron';

import settingsStyle from '@/settings/style.css?inline';

import style from './style.css?inline';

import type { Period } from './stats';
import type { StatsState } from './window';

const el = <Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  className = '',
  ...children: (Node | string)[]
): HTMLElementTagNameMap[Tag] => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...children);
  return element;
};

const button = (onclick: () => void, className = '') => {
  const element = el('button', className);
  element.type = 'button';
  element.onclick = onclick;
  return element;
};

/** Only about this many names fit under the bars */
const MAX_LABELS = 8;

const createChart = ({ name, bars }: StatsState['chart']) => {
  const top = bars.reduce((most, bar) =>
    bar.seconds > most.seconds ? bar : most,
  );
  // Says the bar under the mouse, else the longest one
  const about = el('span', 'about');
  const show = (bar: (typeof bars)[number]) =>
    (about.textContent = `${bar.name}: ${bar.value}`);
  show(top);

  const step = Math.ceil(bars.length / MAX_LABELS);
  const list = el(
    'ol',
    'bars',
    ...bars.map((bar, index) => {
      const fill = el('span', 'bar');
      fill.style.height = `${(bar.seconds / (top.seconds || 1)) * 100}%`;
      const label = el('span', 'label', index % step ? '' : bar.label);
      const item = el('li', '', el('span', 'track', fill), label);
      for (const part of item.children) part.ariaHidden = 'true';
      item.append(el('span', 'spoken', `${bar.name}: ${bar.value}`));
      item.onmouseenter = () => show(bar);
      return item;
    }),
  );
  list.onmouseleave = () => show(top);
  about.ariaHidden = 'true';
  return el('div', 'chart', el('h2', '', name), about, list);
};

const createSongs = ({ name, list }: StatsState['songs']) =>
  el(
    'div',
    '',
    el('h2', '', name),
    el(
      'ol',
      'ranking',
      ...list.map((song) => {
        const cover = el('span', 'cover');
        if (song.cover) {
          const image = el('img');
          image.alt = '';
          image.loading = 'lazy';
          image.src = song.cover;
          cover.append(image);
        }
        const play = button(() =>
          ipcRenderer.send('listening-stats:play', song.videoId),
        );
        play.title = song.play;
        play.dataset.key = song.videoId;
        play.append(
          cover,
          el(
            'span',
            'text',
            el('span', 'name', song.title),
            el('small', '', song.artist),
            el('small', '', song.detail),
          ),
        );
        return el('li', '', play);
      }),
    ),
  );

const createArtists = ({ name, list }: StatsState['artists']) =>
  el(
    'div',
    '',
    el('h2', '', name),
    el(
      'ol',
      'ranking',
      ...list.map(({ artist, detail }) =>
        el(
          'li',
          '',
          el(
            'span',
            'text',
            el('span', 'name', artist),
            el('small', '', detail),
          ),
        ),
      ),
    ),
  );

document.addEventListener('DOMContentLoaded', () => {
  // Never on a website
  if (location.protocol !== 'data:') return;

  let period: Period = 'week';
  const title = el('header');
  const nav = el('nav');
  const content = el('main');
  const privacy = el('span', 'text');
  const exportButton = button(() => ipcRenderer.send('listening-stats:export'));
  const deleteButton = button(
    () => ipcRenderer.send('listening-stats:delete'),
    'quiet',
  );
  document.head.append(el('style', '', settingsStyle, style));
  document.body.append(
    title,
    nav,
    content,
    el('footer', '', privacy, deleteButton, exportButton),
  );

  const update = async () => {
    const asked = period;
    const state = (await ipcRenderer.invoke(
      'listening-stats:get',
      asked,
    )) as StatsState;
    // Another one was chosen in the meantime
    if (asked !== period) return;

    document.documentElement.lang = state.language;
    document.title = state.title;
    title.textContent = state.title;
    privacy.textContent = state.texts.privacy;
    exportButton.textContent = state.texts.export;
    deleteButton.textContent = state.texts.delete;
    exportButton.disabled = state.isEmpty;
    deleteButton.disabled = state.isEmpty;

    const focused = (document.activeElement as HTMLElement | null)?.dataset.key;
    nav.replaceChildren(
      ...state.periods.map(({ id, name }) => {
        const choose = button(() => {
          period = id;
          content.scrollTop = 0;
          update();
        });
        choose.textContent = name;
        choose.dataset.key = id;
        if (id === period) choose.ariaCurrent = 'true';
        return choose;
      }),
    );
    content.replaceChildren(
      ...(state.songs.list.length
        ? [
            el(
              'div',
              'tiles',
              ...state.tiles.map(({ name, value }) =>
                el('p', '', el('strong', '', value), name),
              ),
            ),
            createChart(state.chart),
            el(
              'div',
              'rankings',
              createSongs(state.songs),
              createArtists(state.artists),
            ),
          ]
        : [el('p', 'empty', state.texts.empty)]),
    );
    if (focused) {
      document
        .querySelector<HTMLElement>(`[data-key="${focused}"]`)
        ?.focus({ preventScroll: true });
    }
  };

  ipcRenderer.on('listening-stats:changed', update);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') window.close();
  });
  update();
});
