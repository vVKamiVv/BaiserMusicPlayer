// The page of the theme editor. As in the settings window, it runs as the
// window's preload script, so the page itself needs no script.
import { ipcRenderer } from 'electron';

import style from './style.css?inline';

import settingsStyle from '../../settings/style.css?inline';
import {
  appFonts,
  colors,
  findProblems,
  isFontName,
  limits,
  maxPicture,
  presets,
} from '../made';

import type { EditorState } from './window';

const el = <Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  props: Partial<HTMLElementTagNameMap[Tag]> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[Tag] => {
  const element = document.createElement(tag);
  Object.assign(element, props);
  element.append(...children);
  return element;
};

/** A page can't ask for the list of fonts, so these are tried out */
const systemFonts = [
  'Arial',
  'Avenir Next',
  'Bahnschrift',
  'Calibri',
  'Cambria',
  'Candara',
  'Cantarell',
  'Cascadia Code',
  'Century Gothic',
  'Comic Sans MS',
  'Consolas',
  'Constantia',
  'Corbel',
  'Courier New',
  'DejaVu Sans',
  'Franklin Gothic Medium',
  'Futura',
  'Garamond',
  'Georgia',
  'Gill Sans',
  'Helvetica Neue',
  'Impact',
  'Liberation Sans',
  'Lucida Console',
  'Malgun Gothic',
  'Meiryo',
  'Menlo',
  'Microsoft YaHei',
  'Noto Sans',
  'Optima',
  'Palatino Linotype',
  'Segoe UI',
  'Sitka Text',
  'Tahoma',
  'Times New Roman',
  'Trebuchet MS',
  'Ubuntu',
  'Verdana',
  'Yu Gothic',
];

/** Text is as wide as in the fallback font if the first one doesn't exist */
const findInstalled = (fonts: string[]) => {
  const context = el('canvas').getContext('2d');
  if (!context) return [];
  const measure = (font: string) => {
    context.font = `72px ${font}`;
    return context.measureText('mmwwlli 0123 Baiser').width;
  };
  return fonts.filter((font) =>
    ['monospace', 'serif'].some(
      (fallback) => measure(`"${font}", ${fallback}`) !== measure(fallback),
    ),
  );
};

/** Made small enough for the CSS of a theme */
const toDataUrl = async (file: File) => {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 2560 / Math.max(image.width, image.height));
  const canvas = el('canvas', {
    width: Math.max(1, Math.round(image.width * scale)),
    height: Math.max(1, Math.round(image.height * scale)),
  });
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  for (const quality of [0.85, 0.6, 0.3]) {
    const data = canvas.toDataURL('image/jpeg', quality);
    if (data.length <= maxPicture) return data;
  }
  throw new Error('The picture is too large');
};

const OTHER_FONT = 'other';

const createEditor = ({
  texts,
  title,
  name,
  values,
  hasPicture,
  hasAlbumColors,
}: EditorState) => {
  /** Dragging in the colour picker gives many values at once */
  let waiting: number | undefined;
  const send = () => {
    if (waiting !== undefined) cancelAnimationFrame(waiting);
    waiting = undefined;
    ipcRenderer.send('theme-editor:values', values);
  };

  const warnings = el('div', { className: 'warnings' });
  warnings.role = 'status';
  let warned = '';
  const warn = () => {
    const now = findProblems(values).map((problem) =>
      problem === 'light' ? texts.light : texts[`${problem}-unreadable`],
    );
    // Else a screen reader would read them again with every change
    if (now.join() === warned) return;
    warned = now.join();
    warnings.replaceChildren(...now.map((text) => el('p', {}, text)));
  };
  const change = (now: Partial<typeof values>) => {
    Object.assign(values, now);
    warn();
    waiting ??= requestAnimationFrame(send);
  };

  const row = (label: string, ...controls: HTMLElement[]) =>
    el(
      'label',
      { className: 'row' },
      el('span', { className: 'text' }, label),
      ...controls,
    );

  const colorInputs = colors.map((id) => {
    const input = el('input', { type: 'color' });
    input.oninput = () => change({ [id]: input.value });
    return { input, line: row(texts[id], input), id };
  });

  const ranges = (['radius', 'dim', 'blur'] as const).map((id) => {
    const input = el('input', { type: 'range', max: String(limits[id]) });
    const output = el('output');
    const show = () => {
      input.value = String(values[id]);
      output.value = `${values[id]} ${id === 'dim' ? '%' : 'px'}`;
      input.ariaValueText = output.value;
    };
    input.oninput = () => {
      change({ [id]: input.valueAsNumber });
      show();
    };
    return { line: row(texts[id], input, output), show };
  });
  const [radius, ...pictureRanges] = ranges;

  // The font: one of a list, or any other by its name
  const option = (label: string, value: string) =>
    el('option', { value }, label);
  const fontSelect = el(
    'select',
    {},
    option(texts['font-default'], ''),
    ...[...appFonts, ...findInstalled(systemFonts)].map((font) =>
      option(font, font),
    ),
    option(texts['font-other'], OTHER_FONT),
  );
  // Its label would have the names of all fonts in it
  fontSelect.ariaLabel = texts.font;
  const fontInput = el('input', { type: 'text', maxLength: 60 });
  const fontName = row(texts['font-name'], fontInput);
  const chooseFont = () => {
    const isOther = fontSelect.value === OTHER_FONT;
    const font = isOther ? fontInput.value.trim() : fontSelect.value;
    const isPossible = !font || isFontName(font);
    fontName.hidden = !isOther;
    fontInput.setCustomValidity(isPossible ? '' : texts['font-invalid']);
    change({ font: isPossible ? font : '' });
  };
  fontSelect.onchange = () => {
    chooseFont();
    if (!fontName.hidden) fontInput.focus();
  };
  fontInput.oninput = chooseFont;

  /** After something else than its own input has changed a value */
  const showValues = () => {
    for (const { id, input } of colorInputs) input.value = values[id];
    for (const { show } of ranges) show();
    fontSelect.value = values.font;
    // Not in the list
    if (fontSelect.selectedIndex < 0) {
      fontSelect.value = OTHER_FONT;
      fontInput.value = values.font;
    }
    chooseFont();
  };

  const startFrom = (label: string, id: keyof typeof presets) =>
    el(
      'button',
      {
        type: 'button',
        onclick: () => {
          const { dim, blur } = values;
          Object.assign(values, presets[id], { dim, blur });
          showValues();
        },
      },
      label,
    );

  const save = el('button', { type: 'submit' }, texts.save);
  const error = el('p', { className: 'error', hidden: true });
  error.role = 'alert';
  const showError = (text: string) => {
    error.textContent = text;
    error.hidden = !text;
  };

  // The picture
  let turn = 0;
  const picker = el('input', {
    type: 'file',
    accept: 'image/png,image/jpeg,image/webp,image/avif,image/gif,image/bmp',
    hidden: true,
  });
  const choosePicture = el(
    'button',
    { type: 'button', onclick: () => picker.click() },
    texts['choose-picture'],
  );
  const showPicture = (isThere: boolean) => {
    removePicture.hidden = !isThere;
    for (const { line } of pictureRanges) line.hidden = !isThere;
  };
  const setPicture = (data: string) => {
    ipcRenderer.send('theme-editor:picture', data);
    showPicture(!!data);
  };
  const removePicture = el(
    'button',
    {
      type: 'button',
      onclick: () => {
        // One that is still being read must not come after this
        turn++;
        save.disabled = false;
        setPicture('');
        choosePicture.focus();
      },
    },
    texts['remove-picture'],
  );
  picker.onchange = async () => {
    const file = picker.files?.[0];
    // So that the same file can be chosen again
    picker.value = '';
    if (!file) return;
    const own = ++turn;
    save.disabled = true;
    showError('');
    try {
      const data = await toDataUrl(file);
      if (own === turn) setPicture(data);
    } catch {
      if (own === turn) showError(texts['picture-failed']);
    }
    if (own === turn) save.disabled = false;
  };

  const section = (label: string, ...rows: HTMLElement[]) =>
    el(
      'section',
      {},
      el('h2', {}, label),
      el('div', { className: 'rows' }, ...rows),
    );
  const nameInput = el('input', {
    type: 'text',
    value: name,
    maxLength: 60,
    required: true,
  });
  const form = el(
    'form',
    {},
    el(
      'main',
      {},
      section(
        texts['start-from'],
        el(
          'div',
          { className: 'buttons' },
          startFrom(texts['preset-dark'], 'dark'),
          startFrom(texts['preset-nocturne'], 'nocturne'),
        ),
      ),
      section(
        texts.colors,
        ...colorInputs.map(({ line }) => line),
        ...(hasAlbumColors
          ? [el('small', { className: 'note' }, texts['album-colors'])]
          : []),
      ),
      warnings,
      section(texts.shape, radius.line, row(texts.font, fontSelect), fontName),
      section(
        texts.picture,
        el(
          'div',
          { className: 'buttons' },
          choosePicture,
          removePicture,
          picker,
        ),
        ...pictureRanges.map(({ line }) => line),
      ),
    ),
    el(
      'footer',
      {},
      row(texts.name, nameInput),
      ...(name ? [el('small', {}, texts['rename-hint'])] : []),
      error,
      el(
        'div',
        { className: 'buttons' },
        el(
          'button',
          {
            type: 'button',
            className: 'cancel',
            onclick: () => window.close(),
          },
          texts.cancel,
        ),
        save,
      ),
    ),
  );
  form.onsubmit = async (event) => {
    event.preventDefault();
    save.disabled = true;
    showError('');
    send();
    const problem = (await ipcRenderer.invoke(
      'theme-editor:save',
      nameInput.value.trim(),
    )) as string;
    if (!problem) {
      window.close();
      return;
    }
    save.disabled = false;
    showError(problem);
    nameInput.focus();
  };

  document.title = title;
  document.body.append(el('header', {}, title), form);
  showValues();
  showPicture(hasPicture);
};

document.addEventListener('DOMContentLoaded', async () => {
  // Never on a website
  if (location.protocol !== 'data:') return;
  document.head.append(el('style', {}, settingsStyle, style));
  const state = (await ipcRenderer.invoke('theme-editor:get')) as EditorState;
  document.documentElement.lang = state.language;
  createEditor(state);
});
