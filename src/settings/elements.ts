type Props = Partial<
  Pick<
    HTMLButtonElement & HTMLInputElement,
    'className' | 'disabled' | 'hidden' | 'onclick'
  > & { type: string }
>;

export const el = <Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  props: Props = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[Tag] => {
  const element = document.createElement(tag);
  Object.assign(element, props);
  element.append(...children);
  return element;
};

export const switchBox = () => {
  const input = el('input', { type: 'checkbox' });
  input.role = 'switch';
  return input;
};
