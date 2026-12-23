import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { sendSuccess } from '../../shared/response.js';
import { addPayoutMethod, getWalletOverview } from './wallets.service.js';

export const walletsRouter = Router();

walletsRouter.get('/me', requireAuth, (req, res) => {
  return sendSuccess(res, getWalletOverview(req.auth!.userId));
});

const payoutMethodSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('upi'),
    accountHolderName: z.string().min(2).max(100),
    upiHandle: z.string().min(5).max(80),
  }),
  z.object({
    type: z.literal('bank'),
    accountHolderName: z.string().min(2).max(100),
    accountNumber: z.string().min(9).max(20),
    ifscCode: z.string().length(11),
  }),
]);

walletsRouter.post(
  '/payout-methods',
  requireAuth,
  validateRequest({ body: payoutMethodSchema }),
  (req, res) => {
    const methods = addPayoutMethod(req.auth!.userId, req.body);
    return sendSuccess(res, methods, 201);
  },
);
