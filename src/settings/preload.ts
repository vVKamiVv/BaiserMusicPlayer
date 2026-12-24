// The page of the settings window and of the quick menu. It runs as the
// window's preload script, so the page itself needs no script and no access
// to the app.
import { ipcRenderer } from 'electron';

import style from './style.css?inline';

import type { Row } from './rows';
import type { PageId, PluginState, SettingsState } from './window';

type Props = Partial<
  Pick<
    HTMLButtonElement & HTMLInputElement,
    'className' | 'disabled' | 'hidden' | 'onclick'
  > & { type: string }
>;

const el = <Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  props: Props = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[Tag] => {
  const element = document.createElement(tag);
  Object.assign(element, props);
  element.append(...children);
  return element;
};

let texts: SettingsState['texts'];

const switchBox = () => {
  const input = el('input', { type: 'checkbox' });
  input.role = 'switch';
  return input;
};

const pinButton = (plugin: string | null, path: number[]) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  const shape = document.createElementNS(svg.namespaceURI, 'path');
  // "Push pin" from the Material icons
  shape.setAttribute(
    'd',
    'M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z',
  );
  svg.append(shape);

  const button = el(
    'button',
    {
      type: 'button',
      className: 'pin',
      onclick: () => ipcRenderer.send('settings:pin', plugin, path),
    },
    svg,
  );
  button.dataset.key = `pin-${keyOf(plugin, path)}`;
  return {
    button,
    update(name: string, pinned = false) {
      button.title = texts.pin;
      button.ariaLabel = `${texts.pin}: ${name}`;
      button.ariaPressed = String(pinned);
    },
  };
};

const keyOf = (plugin: string | null, path: number[]) =>
  [plugin, ...path].join('-');

/** Everything about the rows except what is chosen */
const shapeOf = (rows: Row[]) =>
  JSON.stringify(rows, (key, value: unknown) =>
    key === 'checked' || key === 'pinned' ? undefined : value,
  );

/** Switches, lists and buttons that follow the menu of the app */
class Rows {
  readonly element = el('div', { className: 'rows' });
  private shape = '';
  private updates: ((row: Row) => void)[] = [];

  render(rows: Row[]) {
    const shape = shapeOf(rows);
    if (shape !== this.shape) {
      this.shape = shape;
      this.updates = [];
      const focused = (document.activeElement as HTMLElement | null)?.dataset
        .key;
      this.element.replaceChildren(...rows.map((row) => this.create(row)));
      if (focused) {
        this.element
          .querySelector<HTMLElement>(`[data-key="${focused}"]`)
          ?.focus();
      }
    }
    // In the order in which `create` made them
    const inOrder = rows.flatMap(function flat(row): Row[] {
      return row.type === 'group' ? row.rows.flatMap(flat) : [row];
    });
    inOrder.forEach((row, index) => this.updates[index](row));
  }

  private create(row: Row): HTMLElement {
    if (row.type === 'group') {
      return el(
        'fieldset',
        {},
        el('legend', {}, row.label),
        ...row.rows.map((inside) => this.create(inside)),
      );
    }

    const { plugin, path } = row;
    const press = (entry: Pick<Row, 'path' | 'names'>) =>
      ipcRenderer.send('settings:press', plugin, entry.path, entry.names);
    // A list without a name of its own has the one of its group
    const name = row.label || (row.names.at(-1) ?? '');
    const text = el('span', { className: 'text' }, row.label);
    if (row.hint) text.append(el('small', {}, row.hint));
    const pin = pinButton(plugin, path);

    let line: HTMLElement;
    let control: HTMLButtonElement | HTMLInputElement | HTMLSelectElement;
    let update = (_now: Row) => {};

    if (row.type === 'button') {
      control = el(
        'button',
        {
          type: 'button',
          className: 'row',
          onclick: () => press(row),
        },
        text,
      );
      line = control;
    } else if (row.type === 'choice') {
      const select = el(
        'select',
        {},
        ...row.options.map(({ label }) => el('option', {}, label)),
      );
      select.ariaLabel = name;
      select.onchange = () => press(row.options[select.selectedIndex]);
      // Else every arrow key would choose the next one at once
      select.onkeydown = (event) => {
        if (!event.key.startsWith('Arrow')) return;
        event.preventDefault();
        select.showPicker();
      };
      update = (now) => {
        if (now.type !== 'choice') return;
        select.selectedIndex = now.options.findIndex(({ checked }) => checked);
      };
      control = select;
      line = el('label', { className: 'row' }, text, select);
    } else {
      const input = switchBox();
      input.onchange = () => {
        if (path.length) press(row);
        else ipcRenderer.send('settings:toggle', plugin, input.checked);
      };
      update = (now) => {
        if (now.type === 'switch') input.checked = now.checked;
      };
      control = input;
      line = el('label', { className: 'row' }, text, input);
    }

    control.disabled = row.disabled;
    control.dataset.key = keyOf(plugin, path);
    this.updates.push((now) => {
      update(now);
      pin.update(name, now.pinned);
    });
    return el(
      'div',
      { className: 'line' },
      line,
      ...(row.disabled ? [] : [pin.button]),
    );
  }
}

class Card {
  private readonly name = el('span', { className: 'name' });
  private readonly about = el('small');
  private readonly input = switchBox();
  private readonly pin: ReturnType<typeof pinButton>;
  private readonly summary = el('summary');
  private readonly rows = new Rows();
  private readonly options = el('details', {}, this.summary, this.rows.element);
  readonly element = el('article');

  constructor(readonly id: string) {
    this.pin = pinButton(id, []);
    this.input.onchange = () =>
      ipcRenderer.send('settings:toggle', id, this.input.checked);
    this.element.append(
      el(
        'div',
        { className: 'line' },
        el(
          'label',
          { className: 'row' },
          el('span', { className: 'text' }, this.name, this.about),
          this.input,
        ),
        this.pin.button,
      ),
      this.options,
    );
  }

  render(plugin: PluginState) {
    this.name.replaceChildren(plugin.name);
    if (plugin.isNew) {
      this.name.append(el('span', { className: 'tag new' }, texts.new));
    }
    if (plugin.restartNeeded) {
      this.name.append(el('span', { className: 'tag' }, texts['restart-tag']));
    }
    this.about.textContent = plugin.description;
    this.input.checked = plugin.enabled;
    this.pin.update(plugin.name, plugin.pinned);
    this.summary.textContent = texts.options;
    this.options.hidden = !plugin.rows.length;
    this.rows.render(plugin.rows);
  }

  /**
   * Shows the card if it has all the words. Opens its options if a word is
   * only there, but not again after they were closed.
   */
  filter(words: string[], isNew: boolean) {
    const head = `${this.name.textContent} ${this.about.textContent} ${this.id}`;
    const inHead = hasAll(head, words);
    const found =
      inHead || hasAll(`${head} ${this.rows.element.textContent}`, words);
    if (found && !inHead && (isNew || this.element.hidden)) {
      this.options.open = true;
    }
    this.element.hidden = !found;
  }
}

const hasAll = (text: string, words: string[]) => {
  const lower = text.toLowerCase();
  return words.every((word) => lower.includes(word));
};

const restartText = el('span');
const restartButton = el('button', {
  type: 'button',
  onclick: () => ipcRenderer.send('settings:restart'),
});
const restartBar = el('footer', { hidden: true }, restartText, restartButton);
restartBar.role = 'status';

const quick = new Rows();
const nothingPinned = el('p');

const renderCommon = (state: SettingsState) => {
  texts = state.texts;
  document.documentElement.lang = state.language;
  restartText.textContent = state.restartText;
  restartButton.textContent = texts['restart-now'];
  restartBar.hidden = !state.restartText;
  quick.render(state.quick);
  quick.element.hidden = !state.quick.length;
  nothingPinned.textContent = texts['nothing-pinned'];
  nothingPinned.hidden = state.quick.length > 0;
};

/** Only the pinned settings, in a small window as high as they need */
const createQuickMenu = () => {
  const title = el('h1');
  const edit = el('button', {
    type: 'button',
    onclick: () => ipcRenderer.send('settings:edit'),
  });
  document.body.className = 'popup';
  document.body.append(
    el('header', {}, title, edit),
    quick.element,
    nothingPinned,
    restartBar,
  );
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') window.close();
  });

  return (state: SettingsState) => {
    renderCommon(state);
    document.title = texts.quick;
    title.textContent = texts.quick;
    edit.textContent = texts.edit;
  };
};

const createSettings = (firstPage: PageId) => {
  const title = el('header');
  const search = el('input', { type: 'search' });
  const nav = el('nav');
  const pages = el('main');
  const quickHint = el('p');
  const nothingFound = el('p', { hidden: true });
  const general = new Rows();
  const cards = new Map<string, Card>();
  const sections = new Map<
    PageId,
    { button: HTMLButtonElement; heading: HTMLElement; element: HTMLElement }
  >();
  let current = firstPage;

  const show = (newSearch = false) => {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    const searching = words.length > 0;

    for (const row of general.element.children) {
      (row as HTMLElement).hidden = !hasAll(row.textContent, words);
    }
    for (const card of cards.values()) card.filter(words, newSearch);

    let found = !searching;
    for (const [id, { button, element }] of sections) {
      const hasResult = !!element.querySelector(
        ':is(article, .general > .rows > *):not([hidden])',
      );
      element.hidden = searching ? !hasResult : id !== current;
      found ||= hasResult;
      button.ariaCurrent = id === current && !searching ? 'page' : null;
    }
    nothingFound.hidden = found;
  };

  const openPage = (id: PageId) => {
    current = id;
    search.value = '';
    show();
    pages.scrollTop = 0;
  };

  const sectionFor = (id: PageId) => {
    const known = sections.get(id);
    if (known) return known;

    const heading = el('h2');
    const element = el('section', { className: id }, heading);
    const button = el('button', {
      type: 'button',
      onclick: () => openPage(id),
    });
    if (id === 'general') element.append(general.element);
    if (id === 'quick') element.append(quickHint, quick.element, nothingPinned);
    nav.append(button);
    pages.append(element);
    const section = { button, heading, element };
    sections.set(id, section);
    return section;
  };

  document.body.append(title, el('aside', {}, search, nav), pages, restartBar);
  search.oninput = () => show(true);
  search.focus();
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (search.value) {
        search.value = '';
        show();
      } else window.close();
    } else if ((event.ctrlKey || event.metaKey) && event.key === 'f') {
      search.focus();
      search.select();
    }
  });
  ipcRenderer.on('settings:page', (_, page: PageId) => openPage(page));

  return (state: SettingsState) => {
    renderCommon(state);
    document.title = texts.title;
    title.textContent = texts.title;
    search.placeholder = texts.search;
    search.ariaLabel = texts.search;
    quickHint.textContent = texts['quick-hint'];
    nothingFound.textContent = texts['nothing-found'];

    for (const { id, name } of state.pages) {
      const { button, heading } = sectionFor(id);
      button.textContent = name;
      heading.textContent = name;
    }
    general.render(state.general);
    for (const plugin of state.plugins) {
      let card = cards.get(plugin.id);
      if (!card) {
        card = new Card(plugin.id);
        cards.set(plugin.id, card);
        sectionFor(plugin.group).element.append(card.element);
      }
      card.render(plugin);
    }
    pages.append(nothingFound);
    show();
  };
};

document.addEventListener('DOMContentLoaded', async () => {
  // Never on a website
  if (location.protocol !== 'data:') return;
  document.head.append(el('style', {}, style));
  const page = process.argv
    .find((argument) => argument.startsWith('--page='))
    ?.slice('--page='.length);
  const render =
    page === 'popup' ? createQuickMenu() : createSettings(page as PageId);

  ipcRenderer.on('settings:state', (_, state: SettingsState) => render(state));
  render((await ipcRenderer.invoke('settings:get')) as SettingsState);

  if (page === 'popup') {
    // The second click of a double click on a website must not press anything here
    document.body.inert = true;
    setTimeout(() => (document.body.inert = false), 500);
    new ResizeObserver(() =>
      ipcRenderer.send('settings:height', document.body.offsetHeight),
    ).observe(document.body);
  }
});
