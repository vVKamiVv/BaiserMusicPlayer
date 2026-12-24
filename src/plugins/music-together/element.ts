import { ElementFromHtml } from '@/plugins/utils/renderer';

import itemHTML from './templates/item.html?raw';
import popupHTML from './templates/popup.html?raw';

type Placement =
  | 'top'
  | 'bottom'
  | 'right'
  | 'left'
  | 'center'
  | 'middle'
  | 'center-middle'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right';
type PopupItem =
  | (ItemRendererProps & { type: 'item' })
  | { type: 'divider' }
  | { type: 'custom'; element: HTMLElement };

type PopupProps = {
  data: PopupItem[];
  anchorAt?: Placement;
  popupAt?: Placement;
};
export const Popup = (options: PopupProps) => {
  const popup = ElementFromHtml(popupHTML);
  const container = popup.querySelector<HTMLElement>(
    '.music-together-popup-container',
  )!;
  const items = options.data
    .map((item) => {
      if (item.type === 'item')
        return {
          type: 'item' as const,
          ...ItemRenderer(item),
        };
      if (item.type === 'divider')
        return {
          type: 'divider' as const,
          element: ElementFromHtml(
            '<div class="music-together-divider horizontal"></div>',
          ),
        };
      if (item.type === 'custom')
        return {
          type: 'custom' as const,
          element: item.element,
        };

      return null;
    })
    .filter(Boolean);

  container.append(...items.map(({ element }) => element));
  popup.style.setProperty('opacity', '0');
  popup.style.setProperty('pointer-events', 'none');

  document.body.append(popup);

  return {
    element: popup,
    container,
    items,

    show(x: number, y: number, anchor?: HTMLElement) {
      let left = x;
      let top = y;

      if (anchor) {
        if (options.anchorAt?.includes('right')) left += anchor.clientWidth;
        if (options.anchorAt?.includes('bottom')) top += anchor.clientHeight;
        if (options.anchorAt?.includes('center'))
          left += anchor.clientWidth / 2;
        if (options.anchorAt?.includes('middle'))
          top += anchor.clientHeight / 2;
      }

      if (options.popupAt?.includes('right')) left -= popup.clientWidth;
      if (options.popupAt?.includes('bottom')) top -= popup.clientHeight;
      if (options.popupAt?.includes('center')) left -= popup.clientWidth / 2;
      if (options.popupAt?.includes('middle')) top -= popup.clientHeight / 2;

      popup.style.setProperty('left', `${left}px`);
      popup.style.setProperty('top', `${top}px`);
      popup.style.setProperty('opacity', '1');
      popup.style.setProperty('pointer-events', 'unset');

      setTimeout(() => {
        const onClose = (event: MouseEvent) => {
          const isPopupClick = event
            .composedPath()
            .some((element) => element === popup);
          if (!isPopupClick) {
            this.dismiss();
            document.removeEventListener('click', onClose);
          }
        };
        document.addEventListener('click', onClose);
      }, 16);
    },
    showAtAnchor(anchor: HTMLElement) {
      const { x, y } = anchor.getBoundingClientRect();
      this.show(x, y, anchor);
    },

    isShowing() {
      return popup.style.getPropertyValue('opacity') === '1';
    },

    dismiss() {
      popup.style.setProperty('opacity', '0');
      popup.style.setProperty('pointer-events', 'none');
    },
  };
};

type ItemRendererProps = {
  id?: string;
  icon?: Element;
  text: string;
  onClick?: () => void;
};
export const ItemRenderer = (options: ItemRendererProps) => {
  const element = ElementFromHtml(itemHTML);
  const iconContainer = element.querySelector<HTMLElement>('div.icon')!;
  const textContainer = element.querySelector<HTMLElement>('div.text')!;
  if (options.icon) iconContainer.appendChild(options.icon);
  textContainer.append(options.text);

  if (options.onClick) {
    element.addEventListener('click', () => {
      options.onClick?.();
    });
  }
  if (options.id) element.id = options.id;

  return {
    element,
    setIcon(icon: Element) {
      iconContainer.replaceChildren(icon);
    },
    setText(text: string) {
      textContainer.replaceChildren(text);
    },
    id: options.id,
  };
};
