import { readFileSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';

import { serve, upgradeWebSocket } from '@hono/node-server';
import { swaggerUI } from '@hono/swagger-ui';
import { OpenAPIHono as Hono } from '@hono/zod-openapi';
import { dialog, ipcMain } from 'electron';
import { cors } from 'hono/cors';
import { jwt } from 'hono/jwt';
import { WebSocketServer } from 'ws';

import { APPLICATION_NAME, t } from '@/i18n';
import { requestFromRenderer } from '@/providers/renderer-request';
import { getSongInfo, registerCallback } from '@/providers/song-info';
import { createBackend } from '@/utils';

import { API_VERSION } from './api-version';
import { closeServer } from './close-server';
import { registerAuth, registerControl, registerWebsocket } from './routes';
import { JWTPayloadSchema } from './scheme';

import {
  type APIServerConfig,
  AuthStrategy,
  defaultAPIServerConfig,
} from '../config';

import type { BackendType } from './types';
import type {
  LikeType,
  RepeatMode,
  VolumeState,
} from '@/types/datahost-get-state';
import type { MiddlewareHandler } from 'hono';

const LIKE_STATUS_TIMEOUT_MS = 1000;

export const backend = createBackend<BackendType, APIServerConfig>({
  cleanups: [],

  async start(ctx) {
    const config = await ctx.getConfig();
    // Otherwise the first allowed client restarts the server, which cuts off
    // the answer it is waiting for
    this.oldConfig = config;

    this.init(ctx);
    this.songInfo = getSongInfo() ?? undefined;
    this.cleanups.push(
      registerCallback((songInfo) => {
        this.songInfo = songInfo;
      }),
    );

    const setupListeners = () => {
      ctx.ipc.send('peard:setup-seeked-listener');
      ctx.ipc.send('peard:setup-time-changed-listener');
      ctx.ipc.send('peard:setup-repeat-changed-listener');
      ctx.ipc.send('peard:setup-volume-changed-listener');
      ctx.ipc.send('peard:setup-shuffle-changed-listener');
    };
    ctx.ipc.on('peard:player-api-loaded', setupListeners);

    ctx.ipc.on(
      'peard:repeat-changed',
      (mode: RepeatMode) => (this.currentRepeatMode = mode),
    );

    ctx.ipc.on(
      'peard:volume-changed',
      (newVolumeState: VolumeState) => (this.volumeState = newVolumeState),
    );
    setupListeners(); // Switched on while the player runs

    this.run(config);
  },
  stop() {
    this.end();
    this.cleanups.forEach((cleanup) => cleanup());
    this.cleanups = [];
  },
  onConfigChange(config) {
    const old = this.oldConfig;
    if (
      old?.hostname === config.hostname &&
      old?.port === config.port &&
      old?.useHttps === config.useHttps &&
      old?.certPath === config.certPath &&
      old?.keyPath === config.keyPath
    ) {
      this.oldConfig = config;
      return;
    }

    this.end();
    this.run(config);
    this.oldConfig = config;
  },

  // Custom
  init(backendCtx) {
    this.app = new Hono();

    this.app.use('*', cors());

    // for web remote control
    this.app.use('*', async (ctx, next) => {
      ctx.header('Access-Control-Allow-Private-Network', 'true');
      await next();
    });

    // middlewares
    const jwtGuard: MiddlewareHandler = async (ctx, next) => {
      if (ctx.req.path.endsWith(`${API_VERSION}/ws`)) {
        return await next();
      }

      const config = await backendCtx.getConfig();

      if (config.authStrategy !== AuthStrategy.NONE) {
        return await jwt({
          secret: config.secret,
          alg: 'HS256',
        })(ctx, next);
      }
      return await next();
    };
    this.app.use('/api/*', jwtGuard);
    this.app.use('/api/*', async (ctx, next) => {
      if (ctx.req.path.endsWith(`${API_VERSION}/ws`)) {
        return await next();
      }

      const result = await JWTPayloadSchema.spa(await ctx.get('jwtPayload'));
      const config = await backendCtx.getConfig();

      const isAuthorized =
        config.authStrategy === AuthStrategy.NONE ||
        (result.success && config.authorizedClients.includes(result.data.id));
      if (!isAuthorized) {
        ctx.status(401);
        return ctx.body('Unauthorized');
      }

      return await next();
    });

    // routes
    registerControl(
      this.app,
      backendCtx,
      () => this.songInfo,
      () => this.currentRepeatMode,
      () =>
        requestFromRenderer<LikeType>(
          ipcMain,
          () => backendCtx.window.webContents.send('peard:get-like-status'),
          'peard:get-like-status-response',
          LIKE_STATUS_TIMEOUT_MS,
        ),
      () => this.volumeState,
    );
    registerAuth(this.app, backendCtx);
    this.cleanups.push(
      registerWebsocket(this.app, backendCtx, upgradeWebSocket),
    );

    // swagger
    this.app.openAPIRegistry.registerComponent(
      'securitySchemes',
      'bearerAuth',
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    );
    this.app.doc('/doc', {
      openapi: '3.1.0',
      info: {
        version: '1.0.0',
        title: `${APPLICATION_NAME} API Server`,
        description:
          'Note: You need to get an access token using the `/auth/{id}` endpoint first to call any API endpoints under `/api`.',
      },
      security: [
        {
          bearerAuth: [],
        },
      ],
    });

    this.app.get('/swagger', swaggerUI({ url: '/doc' }));
  },
  run(config) {
    if (!this.app) return;

    // An empty hostname would open the server to the whole network
    const hostname = config.hostname || defaultAPIServerConfig.hostname;
    const port = Number(config.port) || defaultAPIServerConfig.port;

    try {
      const wss = new WebSocketServer({ noServer: true });
      this.wss = wss;
      const serveOptions =
        config.useHttps && config.certPath && config.keyPath
          ? {
              fetch: this.app.fetch.bind(this.app),
              port,
              hostname,
              createServer: createHttpsServer,
              serverOptions: {
                key: readFileSync(config.keyPath),
                cert: readFileSync(config.certPath),
              },
              websocket: { server: wss },
            }
          : {
              fetch: this.app.fetch.bind(this.app),
              port,
              hostname,
              createServer: createHttpServer,
              websocket: { server: wss },
            };

      this.server = serve(serveOptions);
      // For example a port in use or a mistyped hostname
      this.server.on('error', (err: Error) =>
        dialog.showErrorBox(t('plugins.api-server.name'), String(err)),
      );
    } catch (err) {
      console.error(err);
      // For example a file that is not a certificate
      dialog.showErrorBox(t('plugins.api-server.name'), String(err));
    }
  },
  end() {
    closeServer(this.server, this.wss);
    this.server = undefined;
    this.wss = undefined;
  },
});
