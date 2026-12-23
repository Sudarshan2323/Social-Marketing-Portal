import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { requireDeviceGps } from '../../middleware/geo.js';
import { shareRateLimiter } from '../../middleware/rateLimit.js';
import { validateRequest } from '../../middleware/validate.js';
import { sendSuccess } from '../../shared/response.js';
import { createOrGetShareLink, listMyReferrals, recordReferralVisit } from './referrals.service.js';

export const referralsRouter = Router();

const shareSchema = z
  .object({
    campaignId: z.string().min(3).optional(),
    postId: z.string().min(3).optional(),
  })
  .refine((v) => Boolean(v.campaignId || v.postId), {
    message: 'Either campaignId or postId is required',
  });

referralsRouter.post(
  '/share',
  requireAuth,
  requireDeviceGps,
  shareRateLimiter,
  validateRequest({ body: shareSchema }),
  (req, res) => {
    const link = createOrGetShareLink(req.auth!.userId, req.body);
    return sendSuccess(
      res,
      {
        ...link,
        sharePath: `/post/${link.postSlug}?ref=${link.referralCode}&share=${link.code}`,
      },
      201,
    );
  },
);

const visitBodySchema = z.object({
  visitorSessionId: z.string().min(4).max(120).optional(),
  refCode: z.string().min(3).max(40).optional(),
});

referralsRouter.post(
  '/visit/:code',
  optionalAuth,
  validateRequest({ body: visitBodySchema }),
  (req, res) => {
    const visitorSessionId =
      req.body.visitorSessionId ||
      (typeof req.cookies?.visitor_sid === 'string' ? req.cookies.visitor_sid : null) ||
      `vs_${crypto.randomBytes(12).toString('hex')}`;

    res.cookie('visitor_sid', visitorSessionId, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    const result = recordReferralVisit({
      code: String(req.params.code),
      refCode: req.body.refCode,
      visitorSessionId,
      viewerUserId: req.auth?.userId,
    });

    return sendSuccess(res, {
      ...result,
      visitorSessionId,
    });
  },
);

referralsRouter.get('/my', requireAuth, (req, res) => {
  return sendSuccess(res, listMyReferrals(req.auth!.userId));
});
