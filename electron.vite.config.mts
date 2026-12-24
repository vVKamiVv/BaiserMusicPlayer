import { copyFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import builtinModules from 'builtin-modules';
import {
  defineConfig,
  type MainViteConfig,
  type PreloadViteConfig,
  type RendererViteConfig,
} from 'electron-vite';
import { withFilter } from 'vite';
import Inspect from 'vite-plugin-inspect';
import viteResolve from 'vite-plugin-resolve';
import solidPlugin from 'vite-plugin-solid';

import { i18nImporter } from './vite-plugins/i18n-importer.mjs';
import { pluginVirtualModuleGenerator } from './vite-plugins/plugin-importer.mjs';
import pluginLoader from './vite-plugins/plugin-loader.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));

const resolveAlias = {
  '@': resolve(__dirname, './src'),
  '@assets': resolve(__dirname, './assets'),
};

export default defineConfig(({ mode }) => {
  const isDev = mode === 'development';
  // The notices of all bundled packages. electron-builder.yml puts them next to the app
  const license = { fileName: 'licenses.md' };

  const mainAndPreloadExcludes = ['electron', 'original-fs', 'custom-electron-prompt', ...builtinModules];
  const mainConfig: MainViteConfig = {
    plugins: [
      {
        name: 'copy-cast-proto',
        closeBundle() {
          const castPackageEntry = fileURLToPath(import.meta.resolve('castv2'));
          copyFileSync(
            join(dirname(castPackageEntry), 'lib', 'cast_channel.proto'),
            join(__dirname, 'dist', 'main', 'cast_channel.proto'),
          );
        },
      },
      pluginLoader('backend'),
      viteResolve({
        'virtual:i18n': i18nImporter(),
        'virtual:plugins': pluginVirtualModuleGenerator('main'),
      }),
    ],
    publicDir: 'assets',
    define: {
      __dirname: 'import.meta.dirname',
      __filename: 'import.meta.filename',
    },
    build: {
      lib: {
        entry: 'src/index.ts',
        formats: ['es'],
      },
      outDir: 'dist/main',
      rolldownOptions: {
        external: mainAndPreloadExcludes,
        input: './src/index.ts',
        output: {
          comments: {
            jsdoc: true,
            annotation: false,
            legal: true,
          },
        },
      },
      minify: !isDev,
      cssMinify: !isDev,
      sourcemap: isDev ? 'inline' : undefined,
      license,
      externalizeDeps: false,
    },
    resolve: {
      alias: {
        ...resolveAlias,
        fflate: 'fflate/browser',
      },
    },
  };

  const preloadConfig: PreloadViteConfig = {
    plugins: [
      pluginLoader('preload'),
      viteResolve({
        // Only for messages in the console
        'virtual:i18n': i18nImporter('en'),
        'virtual:plugins': pluginVirtualModuleGenerator('preload'),
      }),
    ],
    build: {
      outDir: 'dist/preload',
      commonjsOptions: {
        ignoreDynamicRequires: true,
      },
      rolldownOptions: {
        external: mainAndPreloadExcludes,
        input: {
          preload: './src/preload.ts',
          settings: './src/settings/preload.ts',
          'listening-stats': './src/plugins/listening-stats/preload.ts',
          'theme-editor': './src/themes/editor/preload.ts',
        },
        output: {
          format: 'cjs',
          entryFileNames: '[name].cjs',
          // A sandboxed preload script can't load other files
          codeSplitting: false,
        },
      },
      isolatedEntries: true,
      minify: !isDev,
      cssMinify: !isDev,
      sourcemap: isDev ? 'inline' : undefined,
      license,
      externalizeDeps: false,
    },
    resolve: {
      alias: {
        ...resolveAlias,
        'electron-is': resolve(__dirname, './src/utils/is-in-window.ts'),
      },
    },
  };

  const rendererExcludes = ['electron', ...builtinModules];
  const rendererConfig: RendererViteConfig = {
    plugins: [
      pluginLoader('renderer'),
      viteResolve({
        'virtual:i18n': i18nImporter(),
        'virtual:plugins': pluginVirtualModuleGenerator('renderer'),
      }),
      withFilter(solidPlugin(), {
        load: { id: [/\.(tsx|jsx)$/, '/@solid-refresh'] },
      }),
    ],
    root: './src/',
    build: {
      lib: {
        entry: 'src/index.html',
        formats: ['iife'],
        name: 'renderer',
      },
      outDir: 'dist/renderer',
      rolldownOptions: {
        external: rendererExcludes,
        input: './src/index.html',
      },
      minify: !isDev,
      cssMinify: !isDev,
      sourcemap: isDev ? 'inline' : undefined,
      license,
    },
    resolve: {
      alias: resolveAlias,
    },
    server: {
      cors: {
        origin: 'https://music.\u0079\u006f\u0075\u0074\u0075\u0062\u0065.com',
      },
    },
  };

  if (isDev) {
    mainConfig.plugins?.push(
      Inspect({
        build: true,
        outputDir: join(__dirname, '.vite-inspect/backend'),
      }),
    );
    preloadConfig.plugins?.push(
      Inspect({
        build: true,
        outputDir: join(__dirname, '.vite-inspect/preload'),
      }),
    );
    rendererConfig.plugins?.push(
      Inspect({
        build: true,
        outputDir: join(__dirname, '.vite-inspect/renderer'),
      }),
    );
  }

  return {
    main: mainConfig,
    preload: preloadConfig,
    renderer: rendererConfig,
  };
});
