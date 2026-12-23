import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { sendSuccess } from '../../shared/response.js';
import {
  getAdminAnalytics,
  getBusinessAnalytics,
  getPublicUserAnalytics,
  type AdminAnalyticsRange,
} from './analytics.service.js';

export const analyticsRouter = Router();

analyticsRouter.get('/public', requireAuth, (req, res) => {
  return sendSuccess(res, getPublicUserAnalytics(req.auth!.userId));
});

analyticsRouter.get('/business', requireAuth, requireRole('business', 'admin'), (req, res) => {
  const businessId = typeof req.query.businessId === 'string' ? req.query.businessId : undefined;
  return sendSuccess(res, getBusinessAnalytics(req.auth!.userId, req.auth!.role, businessId));
});

analyticsRouter.get('/admin', requireAuth, requireRole('admin'), (req, res) => {
  const rawRange = typeof req.query.range === 'string' ? req.query.range : 'month';
  const range: AdminAnalyticsRange = ['day', 'week', 'month', 'year', 'custom'].includes(rawRange)
    ? (rawRange as AdminAnalyticsRange)
    : 'month';
  const from = typeof req.query.from === 'string' ? req.query.from : undefined;
  const to = typeof req.query.to === 'string' ? req.query.to : undefined;
  return sendSuccess(res, getAdminAnalytics({ range, from, to }));
});
