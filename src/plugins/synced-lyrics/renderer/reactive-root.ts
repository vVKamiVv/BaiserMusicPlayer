import { createRoot, getOwner } from 'solid-js';

/** Never disposed: the plugin runs on until the restart */
export const reactiveOwner = createRoot(() => getOwner()!);
