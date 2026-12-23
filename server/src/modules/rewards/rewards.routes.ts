import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { sendSuccess } from '../../shared/response.js';
import { adminReviewReward, listMyRewards } from './rewards.service.js';

export const rewardsRouter = Router();

rewardsRouter.get('/my', requireAuth, (req, res) => {
  return sendSuccess(res, listMyRewards(req.auth!.userId));
});

const reviewSchema = z.object({
  decision: z.enum(['available', 'rejected', 'reversed']),
  reason: z.string().min(3).max(300),
});

rewardsRouter.post(
  '/:id/review',
  requireAuth,
  requireRole('admin'),
  validateRequest({ body: reviewSchema }),
  async (req, res, next) => {
    try {
      const updated = await adminReviewReward({
        rewardId: String(req.params.id),
        adminUserId: req.auth!.userId,
        decision: req.body.decision,
        reason: req.body.reason,
      });
      return sendSuccess(res, updated);
    } catch (error) {
      return next(error);
    }
  },
);
