# Building BaiserMusicPlayer

You need [Git](https://git-scm.com), [Node.js](https://nodejs.org) 22 or newer and [pnpm](https://pnpm.io/installation) 12
or newer.

```bash
git clone https://github.com/vVKamiVv/BaiserMusicPlayer
cd BaiserMusicPlayer
pnpm install --frozen-lockfile
```

## Run it while you work on it

```bash
pnpm dev
```

This starts BMP and builds it again when you change a file. To try it the way it is released, without packing it:

```bash
pnpm build
pnpm start
```

## Make an installer

Run the command for your system. [electron-builder](https://github.com/electron-userland/electron-builder) puts the result
in the `pack` folder.

| Command | For |
|---|---|
| `pnpm dist:win` | Windows |
| `pnpm dist:linux` | Linux, every format listed in `electron-builder.yml` |
| `pnpm dist:linux:deb-arm64` | Linux on arm64, as `.deb` |
| `pnpm dist:linux:rpm-arm64` | Linux on arm64, as `.rpm` |
| `pnpm dist:mac` | macOS (Intel) |
| `pnpm dist:mac:arm64` | macOS (Apple Silicon) |

BMP is released only for Windows. The other systems have not been tried.

## Tests

```bash
pnpm test       # everything, needs the internet
pnpm test:unit  # without starting the app
```

The tests use [Playwright](https://playwright.dev/). One of them plays a song on the live site, muted, and checks that each
player control works. Build the app first (`pnpm build`), and close BMP before running the tests.

`pnpm check` looks for lint, format and type errors.

## In a dev container

With [dev containers](https://containers.dev/) you don't have to install Node.js and pnpm on your own system:

1. Clone the repository and open its folder in VS Code.
2. Reopen it in the container when VS Code asks.
3. Run one of the commands above. The built files are also on your own system, because the container uses the same folder.

The app's window doesn't open from a container on some Linux systems.
