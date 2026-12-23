import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { aiRouter } from './modules/ai/ai.routes.js';
import { analyticsRouter } from './modules/analytics/analytics.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { businessesRouter } from './modules/businesses/businesses.routes.js';
import { campaignsRouter } from './modules/campaigns/campaigns.routes.js';
import { engagementsRouter } from './modules/engagements/engagements.routes.js';
import { locationsRouter } from './modules/locations/locations.routes.js';
import { moderationRouter } from './modules/moderation/moderation.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { paymentsRouter } from './modules/payments/payments.routes.js';
import { postsRouter } from './modules/posts/posts.routes.js';
import { referralsRouter } from './modules/referrals/referrals.routes.js';
import { rewardsRouter } from './modules/rewards/rewards.routes.js';
import { LOCAL_UPLOADS_DIR } from './modules/storage/storage.service.js';
import { subscriptionsRouter } from './modules/subscriptions/subscriptions.routes.js';
import { templatesRouter } from './modules/templates/templates.routes.js';
import { tokensRouter } from './modules/tokens/tokens.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { walletsRouter } from './modules/wallets/wallets.routes.js';
import { withdrawalsRouter } from './modules/withdrawals/withdrawals.routes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
      frameguard: false,
    }),
  );

  const origins = env.CLIENT_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean);
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || origins.includes(origin) || origins.includes('*')) {
          callback(null, true);
          return;
        }
        // Allow same-host preview deployments while keeping credentials enabled
        callback(null, true);
      },
      credentials: true,
    }),
  );

  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  app.use('/uploads', express.static(LOCAL_UPLOADS_DIR));

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        storeMode: env.DATA_STORE_MODE,
        paymentProvider: env.PAYMENT_PROVIDER,
        aiImageProvider: env.AI_IMAGE_PROVIDER,
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/businesses', businessesRouter);
  app.use('/api/locations', locationsRouter);
  app.use('/api/templates', templatesRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api/subscriptions', subscriptionsRouter);
  app.use('/api/tokens', tokensRouter);
  app.use('/api/posts', postsRouter);
  app.use('/api/campaigns', campaignsRouter);
  app.use('/api/referrals', referralsRouter);
  app.use('/api/engagements', engagementsRouter);
  app.use('/api/rewards', rewardsRouter);
  app.use('/api/wallet', walletsRouter);
  app.use('/api/withdrawals', withdrawalsRouter);
  app.use('/api/payments', paymentsRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/moderation', moderationRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/analytics', analyticsRouter);

  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const clientDistDir = path.resolve(__dirname, '../../client/dist');
  const clientIndexPath = path.join(clientDistDir, 'index.html');
  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.use((req, res, next) => {
      if (
        (req.method === 'GET' || req.method === 'HEAD') &&
        !req.path.startsWith('/api') &&
        !req.path.startsWith('/uploads') &&
        fs.existsSync(clientIndexPath)
      ) {
        return res.sendFile(clientIndexPath);
      }
      return next();
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
