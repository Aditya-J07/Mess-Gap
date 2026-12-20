import fs from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import type Database from 'better-sqlite3';
import type { AppConfig } from './config.js';
import { createApp as createDemoApp } from '../messgap/messgap/server/app.js';
import { openDatabase as openDemoDatabase } from '../messgap/messgap/server/db/database.js';
import type { AppConfig as DemoAppConfig } from '../messgap/messgap/server/config.js';
import { attachSessionMiddleware } from './middleware/session.js';
import { errorHandler } from './middleware/errorHandler.js';
import { SwiggyFoodProvider } from './services/swiggyFoodProvider.js';
import { createApiRouter } from './routes/api.js';

export function createApp(
  config: AppConfig,
  db: Database.Database,
  swiggyProvider = new SwiggyFoodProvider(config, db)
): Express {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", 'data:'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          scriptSrc: ["'self'"],
          connectSrc: ["'self'"]
        }
      }
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  if (config.nodeEnv !== 'test') {
    app.use(
      '/api',
      rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 400,
        standardHeaders: true,
        legacyHeaders: false
      })
    );
  }

  const demoDatabasePath = config.nodeEnv === 'test'
    ? ':memory:'
    : path.join(path.dirname(config.databasePath), 'mess-gap-demo.sqlite');
  const demoDb = openDemoDatabase(demoDatabasePath);
  const demoConfig: DemoAppConfig = {
    nodeEnv: config.nodeEnv,
    port: config.port,
    databasePath: demoDatabasePath,
    demoMode: true,
    swiggyMcpEnabled: false,
    swiggyMcpEndpoint: 'https://mcp.swiggy.com/food',
    swiggyOauthBaseUrl: 'https://mcp.swiggy.com',
    swiggyOauthClientId: '',
    swiggyOauthRedirectUri: config.swiggyOauthRedirectUri,
    sessionSecret: `${config.sessionSecret}:demo-mode`
  };
  const demoPublicDir = path.resolve(
    process.cwd(),
    'messgap',
    'messgap',
    'dist',
    'public'
  );
  const demoApp = createDemoApp(demoConfig, demoDb, demoPublicDir);
  app.locals.demoDb = demoDb;
  app.use('/demo', demoApp);

  app.use(attachSessionMiddleware(db, config));

  app.use('/api', createApiRouter(db, config, swiggyProvider));

  // Serve built React frontend in production or whenever dist/public exists
  const publicDir = path.resolve(process.cwd(), 'dist/public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(publicDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
