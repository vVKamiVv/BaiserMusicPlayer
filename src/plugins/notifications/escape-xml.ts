const entities: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

/** Makes a text safe inside of XML elements and attributes */
export const escapeXml = (text: string | null | undefined) =>
  (text ?? '').replaceAll(/[&<>"']/g, (character) => entities[character]);
