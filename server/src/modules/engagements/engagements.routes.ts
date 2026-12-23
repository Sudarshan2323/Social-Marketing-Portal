import { Router } from 'express';
import { z } from 'zod';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { requireDeviceGps } from '../../middleware/geo.js';
import { engagementRateLimiter } from '../../middleware/rateLimit.js';
import { validateRequest } from '../../middleware/validate.js';
import { sendSuccess } from '../../shared/response.js';
import {
  recordCampaignLike,
  recordCampaignUnlike,
  recordQualifiedView,
} from './engagements.service.js';

export const engagementsRouter = Router();

const likeSchema = z
  .object({
    campaignId: z.string().min(3).optional(),
    postId: z.string().min(3).optional(),
    visitorSessionId: z.string().optional(),
    shareCode: z.string().optional(),
    refCode: z.string().optional(),
  })
  .refine((v) => Boolean(v.campaignId || v.postId), {
    message: 'Either campaignId or postId is required',
  });

engagementsRouter.post(
  '/like',
  requireAuth,
  requireDeviceGps,
  engagementRateLimiter,
  validateRequest({ body: likeSchema }),
  async (req, res, next) => {
    try {
      const result = await recordCampaignLike({
        campaignId: req.body.campaignId,
        postId: req.body.postId,
        userId: req.auth!.userId,
        visitorSessionId: req.body.visitorSessionId ?? req.cookies?.visitor_sid,
        shareCode: req.body.shareCode,
        refCode: req.body.refCode,
        ip: req.ip || '127.0.0.1',
        userAgent: String(req.headers['user-agent'] || ''),
      });
      return sendSuccess(res, result);
    } catch (error) {
      return next(error);
    }
  },
);

const unlikeSchema = z
  .object({
    campaignId: z.string().min(3).optional(),
    postId: z.string().min(3).optional(),
  })
  .refine((v) => Boolean(v.campaignId || v.postId), {
    message: 'Either campaignId or postId is required',
  });

engagementsRouter.post(
  '/unlike',
  requireAuth,
  engagementRateLimiter,
  validateRequest({ body: unlikeSchema }),
  async (req, res, next) => {
    try {
      const result = await recordCampaignUnlike({
        campaignId: req.body.campaignId,
        postId: req.body.postId,
        userId: req.auth!.userId,
        ip: req.ip || '127.0.0.1',
        userAgent: String(req.headers['user-agent'] || ''),
      });
      return sendSuccess(res, result);
    } catch (error) {
      return next(error);
    }
  },
);

const viewSchema = z
  .object({
    campaignId: z.string().min(3).optional(),
    postId: z.string().min(3).optional(),
    visitorSessionId: z.string().min(3).max(120),
    shareCode: z.string().optional(),
    activeDurationMs: z.number().int().min(0).max(600000),
    visibilityRatio: z.number().min(0).max(1),
  })
  .refine((v) => Boolean(v.campaignId || v.postId), {
    message: 'Either campaignId or postId is required',
  });

engagementsRouter.post(
  '/view',
  optionalAuth,
  engagementRateLimiter,
  validateRequest({ body: viewSchema }),
  async (req, res, next) => {
    try {
      const result = await recordQualifiedView({
        campaignId: req.body.campaignId,
        postId: req.body.postId,
        userId: req.auth?.userId,
        visitorSessionId: req.body.visitorSessionId,
        shareCode: req.body.shareCode,
        activeDurationMs: req.body.activeDurationMs,
        visibilityRatio: req.body.visibilityRatio,
        ip: req.ip || '127.0.0.1',
        userAgent: String(req.headers['user-agent'] || ''),
      });
      return sendSuccess(res, result);
    } catch (error) {
      return next(error);
    }
  },
);
