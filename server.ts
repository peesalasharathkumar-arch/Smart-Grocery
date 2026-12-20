import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './server/config/env.ts';
import { connectDatabase, getDbMode } from './server/config/db.ts';
import { seedDatabase } from './server/seed.ts';
import { AppError, sanitizeBodyMiddleware } from './server/utils/helpers.ts';

import authRoutes from './server/routes/auth.ts';
import shopRoutes from './server/routes/shops.ts';
import productRoutes from './server/routes/products.ts';
import cartRoutes from './server/routes/cart.ts';
import orderRoutes from './server/routes/orders.ts';
import paymentRoutes from './server/routes/payments.ts';
import adminRoutes from './server/routes/admin.ts';
import reportRoutes from './server/routes/reports.ts';
import miscRoutes from './server/routes/misc.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  await connectDatabase();
  await seedDatabase();

  const app = express();
  app.set('trust proxy', 1);

  // Security headers (relaxed CSP for Vite dev/iframe & Google Fonts)
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );

  // Scoped CORS policy
  const allowedOrigins = new Set<string>([
    env.appUrl,
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);
  if (env.webOrigin) allowedOrigins.add(env.webOrigin);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin) || origin.endsWith('.run.app')) {
          callback(null, true);
        } else if (!env.isProd) {
          callback(null, true);
        } else {
          callback(new Error('Origin not allowed by CORS'));
        }
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(sanitizeBodyMiddleware);

  // Rate limiting for auth & API
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please try again later.' },
  });
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.use('/api/auth', authLimiter);
  app.use('/api', apiLimiter);

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, stack: 'MERN', dbMode: getDbMode() });
  });

  // Mount REST API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/shops', shopRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/cart', cartRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api', miscRoutes);

  // Unknown API routes -> 404
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Serve frontend (Vite dev middleware in dev, dist/ in production)
  const isProd = env.isProd && fs.existsSync(path.resolve(__dirname, '../dist/index.html'));
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, '../dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Centralized error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    console.error('Server error:', err.message);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  });

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`Smart Grocery MERN server running on http://localhost:${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Smart Grocery server:', err);
  process.exit(1);
});
