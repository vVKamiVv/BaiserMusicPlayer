// Takes the place of electron-is in the preload script (see electron.vite.config.mts):
// that one needs Node's os module, which doesn't exist in a sandboxed window.
const on = (platform: NodeJS.Platform) => () => process.platform === platform;

export default {
  dev: () => /node_modules[\\/]electron[\\/]/.test(process.execPath),
  freebsd: on('freebsd'),
  linux: on('linux'),
  macOS: on('darwin'),
  osx: on('darwin'),
  windows: on('win32'),
};
