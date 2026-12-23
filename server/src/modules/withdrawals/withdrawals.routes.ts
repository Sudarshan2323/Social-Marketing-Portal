import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { sendSuccess } from '../../shared/response.js';
import {
  adminProcessWithdrawal,
  listMyWithdrawals,
  requestWithdrawal,
} from './withdrawals.service.js';

export const withdrawalsRouter = Router();

withdrawalsRouter.get('/my', requireAuth, (req, res) => {
  return sendSuccess(res, listMyWithdrawals(req.auth!.userId));
});

const requestWithdrawalSchema = z.object({
  amountPaise: z.number().int().positive(),
  payoutMethodId: z.string().min(3),
  idempotencyKey: z.string().min(4).optional(),
});

withdrawalsRouter.post(
  '/',
  requireAuth,
  validateRequest({ body: requestWithdrawalSchema }),
  async (req, res, next) => {
    try {
      const withdrawal = await requestWithdrawal({
        userId: req.auth!.userId,
        amountPaise: req.body.amountPaise,
        payoutMethodId: req.body.payoutMethodId,
        idempotencyKey: req.body.idempotencyKey,
      });
      return sendSuccess(res, withdrawal, 201);
    } catch (error) {
      return next(error);
    }
  },
);

const adminActionSchema = z.object({
  action: z.enum(['approve', 'mark_paid', 'reject', 'fail']),
  reason: z.string().min(3).max(300),
  payoutReference: z.string().max(100).optional(),
});

withdrawalsRouter.post(
  '/:id/process',
  requireAuth,
  requireRole('admin'),
  validateRequest({ body: adminActionSchema }),
  async (req, res, next) => {
    try {
      const updated = await adminProcessWithdrawal({
        withdrawalId: String(req.params.id),
        adminUserId: req.auth!.userId,
        action: req.body.action,
        reason: req.body.reason,
        payoutReference: req.body.payoutReference,
      });
      return sendSuccess(res, updated);
    } catch (error) {
      return next(error);
    }
  },
);
