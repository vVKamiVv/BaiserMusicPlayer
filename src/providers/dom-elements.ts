// The new player keeps a menu of its own next to the one for songs, take the open one
export const getSongMenu = () => {
  const menus = [
    ...document.querySelectorAll<HTMLElement>(
      'ytmusic-menu-popup-renderer tp-yt-paper-listbox',
    ),
  ];
  return (
    menus.find(
      (menu) =>
        menu.closest<HTMLElement & { opened?: boolean }>('tp-yt-iron-dropdown')
          ?.opened,
    ) ??
    menus[0] ??
    null
  );
};
