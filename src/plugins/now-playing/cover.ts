/** The covers of songs come in any size asked for. Pictures of videos don't. */
export const largeCover = (url: string) =>
  url.replace(/=w\d+-h\d+/, '=w1200-h1200');
