import fs from 'node:fs';
import path from 'node:path';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { ROOT, isProduction } from './config/env.js';
import { errorHandler, notFound } from './middleware/errors.js';
import routes from './routes/index.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (isProduction) app.set('trust proxy', 1);
  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } }, strictTransportSecurity: isProduction }));
  app.use(compression());
  app.use(cookieParser());
  app.use('/api/admin/import', express.json({ limit: '6mb' }));
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, routes);
  app.use('/api', () => { throw notFound('address'); });

  // The View layer: the compiled React app, served by the same process.
  const dist = path.join(ROOT, 'client/dist');
  if (fs.existsSync(dist)) {
    app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
    app.use(express.static(dist, { index: false }));
    app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: dist }));
  }
  app.use(errorHandler);
  return app;
}
