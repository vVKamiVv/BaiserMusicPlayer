import { ipcRenderer } from 'electron';

import { el } from './elements';

import type { FindState } from './find';

export const showFind = async () => {
  const { language, texts } = (await ipcRenderer.invoke(
    'find:get',
  )) as FindState;
  document.documentElement.lang = language;
  document.title = texts.title;
  document.body.className = 'find';

  const input = el('input', { type: 'search' });
  input.placeholder = texts.title;
  input.ariaLabel = texts.title;
  const count = el('output');

  const search = (forward: boolean, isNew = false) =>
    ipcRenderer.send('find:search', input.value, forward, isNew);
  const button = (label: string, symbol: string, onclick: () => void) => {
    const element = el('button', { type: 'button', onclick }, symbol);
    element.title = label;
    element.ariaLabel = label;
    return element;
  };
  const close = () => ipcRenderer.send('find:close');

  document.body.append(
    input,
    count,
    button(texts.previous, '↑', () => search(false)),
    button(texts.next, '↓', () => search(true)),
    button(texts.close, '✕', close),
  );
  input.oninput = () => {
    if (!input.value) count.textContent = '';
    search(true, true);
  };
  document.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    if (event.key === 'Escape') close();
    else if (event.key === 'Enter' && event.target === input) {
      search(!event.shiftKey);
    } else if ((event.ctrlKey || event.metaKey) && event.key === 'f') {
      input.select();
    }
  });
  ipcRenderer.on('find:select', () => {
    input.focus();
    input.select();
  });
  ipcRenderer.on('find:result', (_, current: number, total: number) => {
    count.textContent = `${current}/${total}`;
  });
  input.focus();
};
