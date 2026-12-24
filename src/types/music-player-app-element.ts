export interface MusicPlayerAppElement extends HTMLElement {
  navigate(page: string): void;
  networkManager: {
    fetch: <ReturnType, Data>(url: string, data: Data) => Promise<ReturnType>;
    /** Pages are kept for some minutes */
    clearCache?: () => void;
  };
}
