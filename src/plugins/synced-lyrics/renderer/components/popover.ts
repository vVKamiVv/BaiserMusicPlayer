import { createEffect, createMemo, createSignal, onCleanup } from 'solid-js';

/**
 * A panel under a button of the picker. The picker clips and transforms its
 * content, so the panel is rendered on the body, positioned under the button
 * (and kept there while the lyrics scroll, since the picker is sticky).
 */
export const createPopover = () => {
  const [at, setAt] = createSignal<{ top: number; left: number } | null>(null);

  let button: HTMLElement | null = null;
  let panel: HTMLElement | null = null;

  const place = () => {
    if (!button?.isConnected) {
      setAt(null);
      return;
    }

    const rect = button.getBoundingClientRect();
    setAt({ top: rect.bottom + 4, left: rect.left + rect.width / 2 });
  };

  const close = () => setAt(null);
  const toggle = (target: HTMLElement) => {
    if (at()) {
      close();
      return;
    }

    button = target;
    place();
  };

  const isInPanel = (e: Event) => !!panel && e.composedPath().includes(panel);
  const onClick = (e: MouseEvent) => {
    if (!isInPanel(e)) close();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
    // The page has its own shortcuts, such as Space
    else if (isInPanel(e)) e.stopPropagation();
  };

  // A memo, so moving the panel doesn't attach the listeners again
  const isOpen = createMemo(() => at() !== null);
  createEffect(() => {
    if (!isOpen()) return;

    // Deferred so the click that opened the panel doesn't close it
    const timer = setTimeout(() => {
      document.addEventListener('click', onClick);
      // Before the page and the button's tooltip, which keeps Escape for itself
      window.addEventListener('keydown', onKeyDown, true);
      window.addEventListener('resize', place);
      document.addEventListener('scroll', place, true);
    });

    onCleanup(() => {
      clearTimeout(timer);
      document.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', place);
      document.removeEventListener('scroll', place, true);
    });
  });

  return {
    at,
    isOpen,
    close,
    toggle,
    setPanel: (element: HTMLElement) => (panel = element),
  };
};
