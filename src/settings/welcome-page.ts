import { ipcRenderer } from 'electron';

import { el, switchBox } from './elements';

import type { WelcomeState } from './welcome';

/** The window of the first start: a few switches that only "Start" applies */
export const showWelcome = async () => {
  const { language, texts, choices } = (await ipcRenderer.invoke(
    'welcome:get',
  )) as WelcomeState;
  document.documentElement.lang = language;
  document.title = texts.title;
  document.body.className = 'welcome';

  const inputs = choices.map(({ isOn }) => {
    const input = switchBox();
    input.checked = isOn;
    return input;
  });
  const rows = choices.map(({ name, hint }, index) =>
    el(
      'label',
      { className: 'row' },
      el(
        'span',
        { className: 'text' },
        el('span', { className: 'name' }, name),
        el('small', {}, hint),
      ),
      inputs[index],
    ),
  );
  const start = el(
    'button',
    {
      type: 'button',
      onclick: () =>
        ipcRenderer.send(
          'welcome:start',
          inputs.map(({ checked }) => checked),
        ),
    },
    texts.start,
  );

  document.body.append(
    el('header'),
    el(
      'main',
      {},
      el('h2', {}, texts.title),
      el('p', {}, texts.text),
      el(
        'section',
        {},
        el(
          'div',
          { className: 'rows' },
          ...rows.map((row) => el('div', { className: 'line' }, row)),
        ),
      ),
    ),
    el('footer', {}, el('small', {}, texts.later), start),
  );
  document.addEventListener('keydown', ({ key }) => {
    if (key === 'Escape') window.close();
  });
};
