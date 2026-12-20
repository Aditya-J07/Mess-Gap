import fs from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import type Database from 'better-sqlite3';
import type { AppConfig } from './config.js';
import { seedDemoCatalog } from './db/seed.js';
import { attachSessionMiddleware } from './middleware/session.js';
import { errorHandler } from './middleware/errorHandler.js';
import { DemoFoodProvider } from './services/demoFoodProvider.js';
import { SwiggyFoodProvider } from './services/swiggyFoodProvider.js';
import { createApiRouter } from './routes/api.js';

export function createApp(config: AppConfig, db: Database.Database): Express {
  const app = express();
  app.set('trust proxy', 1);

  seedDemoCatalog(db);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'https://images.unsplash.com'],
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

  app.use(attachSessionMiddleware(db, config));

  const demoProvider = new DemoFoodProvider(db);
  const swiggyProvider = new SwiggyFoodProvider(config);

  app.use('/api', createApiRouter(db, config, demoProvider, swiggyProvider));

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
