import { Router } from 'express';
import { z } from 'zod';
import { optionalAuth, requireAuth, requireRole } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { sendSuccess } from '../../shared/response.js';
import { fundCampaignFromBusinessWallet } from '../businesses/businessWallet.service.js';
import {
  createCampaign,
  getOwnedCampaignDetail,
  getPublicCampaignDetails,
  listBusinessCampaigns,
  previewCampaignAllocation,
  publishOwnedCampaign,
  requestUnusedCampaignRefund,
  updateOwnedCampaign,
} from './campaigns.service.js';

export const campaignsRouter = Router();

const previewSchema = z.object({
  budgetPaise: z.number().int().min(0),
  maxRewardCapPaise: z.number().int().min(0).optional(),
  likeRewardPaisePerBlock: z.number().int().min(0).optional(),
  viewRewardPaisePerBlock: z.number().int().min(0).optional(),
});

campaignsRouter.post(
  '/preview-allocation',
  requireAuth,
  requireRole('business', 'admin'),
  validateRequest({ body: previewSchema }),
  (req, res) => {
    return sendSuccess(res, previewCampaignAllocation(req.body));
  },
);

campaignsRouter.get('/mine', requireAuth, requireRole('business', 'admin'), (req, res) => {
  const businessId = typeof req.query.businessId === 'string' ? req.query.businessId : undefined;
  return sendSuccess(res, listBusinessCampaigns(req.auth!.userId, req.auth!.role, businessId));
});

const createCampaignSchema = z.object({
  businessId: z.string().optional(),
  title: z.string().min(3).max(120),
  description: z.string().min(10).max(1000),
  category: z.string().min(2).max(80),
  occasionId: z.string().nullable().optional(),
  creativeId: z.string().nullable().optional(),
  creativeUrl: z.string().optional(),
  creativeCaption: z.string().max(1000).optional(),
  ctaText: z.string().min(2).max(50),
  destinationUrl: z.string().max(300).optional(),
  startsAt: z.string(),
  endsAt: z.string(),
  targetScope: z.enum(['all_india', 'states', 'districts', 'cities']),
  targetLocationIds: z.array(z.string()).default([]),
  targetRadiusKm: z.number().int().min(0).max(5000).optional(),
  geoCoordinates: z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      accuracyMeters: z.number().min(0).optional(),
    })
    .nullable()
    .optional(),
  rewardEnabled: z.boolean().default(true),
  budgetPaise: z.number().int().min(0),
  maxRewardCapPaise: z.number().int().min(0).optional(),
  likeRewardPaisePerBlock: z.number().int().min(0).optional(),
  viewRewardPaisePerBlock: z.number().int().min(0).optional(),
  attributionWindowDays: z.number().int().min(1).max(30).optional(),
  termsText: z.string().max(800).optional(),
  eligibilityRules: z.string().max(800).optional(),
});

campaignsRouter.post(
  '/',
  requireAuth,
  requireRole('business'),
  validateRequest({ body: createCampaignSchema }),
  (req, res) => {
    const result = createCampaign(req.auth!.userId, req.auth!.role, req.body);
    return sendSuccess(res, result, 201);
  },
);

campaignsRouter.get('/:id/manage', requireAuth, requireRole('business', 'admin'), (req, res) => {
  const detail = getOwnedCampaignDetail(String(req.params.id), req.auth!.userId, req.auth!.role);
  return sendSuccess(res, detail);
});

const patchCampaignSchema = z.object({
  title: z.string().min(3).max(120).optional(),
  description: z.string().min(10).max(1000).optional(),
  ctaText: z.string().min(2).max(50).optional(),
  destinationUrl: z.string().max(300).optional(),
  status: z.enum(['paused', 'active', 'scheduled', 'completed']).optional(),
});

campaignsRouter.patch(
  '/:id',
  requireAuth,
  requireRole('business'),
  validateRequest({ body: patchCampaignSchema }),
  (req, res) => {
    const updated = updateOwnedCampaign(
      String(req.params.id),
      req.auth!.userId,
      req.auth!.role,
      req.body,
    );
    return sendSuccess(res, updated);
  },
);

campaignsRouter.post('/:id/publish', requireAuth, requireRole('business'), (req, res) => {
  const result = publishOwnedCampaign(String(req.params.id), req.auth!.userId, req.auth!.role);
  return sendSuccess(res, result);
});

campaignsRouter.post(
  '/:id/fund-from-wallet',
  requireAuth,
  requireRole('business'),
  async (req, res, next) => {
    try {
      const result = await fundCampaignFromBusinessWallet({
        campaignId: String(req.params.id),
        actorUserId: req.auth!.userId,
        actorRole: req.auth!.role,
      });
      return sendSuccess(res, result);
    } catch (error) {
      return next(error);
    }
  },
);

campaignsRouter.post('/:id/refund', requireAuth, requireRole('business', 'admin'), async (req, res, next) => {
  try {
    const result = await requestUnusedCampaignRefund(
      String(req.params.id),
      req.auth!.userId,
      req.auth!.role,
    );
    return sendSuccess(res, result);
  } catch (error) {
    return next(error);
  }
});

campaignsRouter.get('/:id/public', optionalAuth, (req, res) => {
  const detail = getPublicCampaignDetails(String(req.params.id), req.auth?.userId);
  return sendSuccess(res, detail);
});
