import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { aiRateLimiter } from '../../middleware/rateLimit.js';
import { validateRequest } from '../../middleware/validate.js';
import { sendSuccess } from '../../shared/response.js';
import {
  generateCreative,
  getAiCapabilities,
  listCreativesForActor,
  publishCreativeToFeed,
  updateCreativeFields,
} from './ai.service.js';

export const aiRouter = Router();

aiRouter.get('/capabilities', (_req, res) => {
  return sendSuccess(res, getAiCapabilities());
});

aiRouter.get('/creatives', requireAuth, requireRole('business'), (req, res) => {
  const businessId = typeof req.query.businessId === 'string' ? req.query.businessId : undefined;
  return sendSuccess(res, listCreativesForActor(req.auth!.userId, req.auth!.role, businessId));
});

const generateSchema = z.object({
  businessId: z.string().nullable().optional(),
  templateId: z.string().nullable().optional(),
  occasionId: z.string().nullable().optional(),
  occasionName: z.string().max(100).optional(),
  intent: z.enum(['wishing', 'thank_you', 'celebration', 'promotion']).default('wishing'),
  category: z.string().max(80).optional(),
  outputType: z.enum(['image_standard', 'image_premium', 'caption', 'video_short']),
  dimensions: z.enum(['1:1', '4:5', '16:9', '9:16']).default('1:1'),
  inputFields: z
    .object({
      senderName: z.string().max(120).optional(),
      recipientName: z.string().max(120).optional(),
      businessName: z.string().max(120).optional(),
      headline: z.string().max(120).optional(),
      offerText: z.string().max(120).optional(),
      description: z.string().max(300).optional(),
      contactInfo: z.string().max(140).optional(),
      ctaText: z.string().max(50).optional(),
      logoUrl: z.string().nullable().optional(),
      productImageUrl: z.string().nullable().optional(),
      primaryColor: z.string().optional(),
      locationText: z.string().max(80).optional(),
      eyebrowText: z.string().max(60).optional(),
      taglineText: z.string().max(100).optional(),
      badgeText: z.string().max(30).optional(),
    })
    .optional(),
  saveAsDraft: z.boolean().optional(),
  simulateProviderFailure: z.boolean().optional(),
});

aiRouter.post(
  '/generate',
  requireAuth,
  requireRole('business'),
  aiRateLimiter,
  validateRequest({ body: generateSchema }),
  async (req, res, next) => {
    try {
      const result = await generateCreative(req.auth!.userId, req.auth!.role, req.body);
      return sendSuccess(res, result, 201);
    } catch (error) {
      return next(error);
    }
  },
);

const patchCreativeSchema = z.object({
  generatedCaption: z.string().max(600).optional(),
  inputFields: z
    .object({
      headline: z.string().max(120).optional(),
      offerText: z.string().max(120).optional(),
      description: z.string().max(300).optional(),
      contactInfo: z.string().max(140).optional(),
      ctaText: z.string().max(50).optional(),
    })
    .optional(),
});

aiRouter.patch(
  '/creatives/:id',
  requireAuth,
  requireRole('business'),
  validateRequest({ body: patchCreativeSchema }),
  (req, res) => {
    const updated = updateCreativeFields(
      String(req.params.id),
      req.auth!.userId,
      req.auth!.role,
      req.body,
    );
    return sendSuccess(res, updated);
  },
);

aiRouter.post('/creatives/:id/publish', requireAuth, requireRole('business'), (req, res) => {
  const post = publishCreativeToFeed(String(req.params.id), req.auth!.userId, req.auth!.role);
  return sendSuccess(res, post, 201);
});
