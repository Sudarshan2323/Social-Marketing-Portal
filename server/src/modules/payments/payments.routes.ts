import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { BadRequestError } from '../../shared/errors.js';
import { sendSuccess } from '../../shared/response.js';
import {
  createPaymentOrder,
  getPaymentProviderConfig,
  listActorPayments,
  processPaymentWebhookOrVerify,
  processYoupiWebhook,
  validateAndApprovePackagePayment,
  verifyWebhookSignature,
} from './payments.service.js';

export const paymentsRouter = Router();

paymentsRouter.get('/config', (_req, res) => {
  return sendSuccess(res, getPaymentProviderConfig());
});

paymentsRouter.get('/history', requireAuth, (req, res) => {
  const businessId = typeof req.query.businessId === 'string' ? req.query.businessId : undefined;
  return sendSuccess(res, listActorPayments(req.auth!.userId, req.auth!.role, businessId));
});

const createOrderSchema = z.object({
  businessId: z.string().nullable().optional(),
  purpose: z.enum(['subscription', 'token_topup', 'business_wallet_topup', 'campaign_funding']),
  referenceId: z.string().min(2),
  customAmountPaise: z.number().int().positive().optional(),
  idempotencyKey: z.string().min(4).optional(),
});

paymentsRouter.post(
  '/orders',
  requireAuth,
  validateRequest({ body: createOrderSchema }),
  async (req, res, next) => {
    try {
      const order = await createPaymentOrder({
        actorUserId: req.auth!.userId,
        actorRole: req.auth!.role,
        ...req.body,
      });
      return sendSuccess(res, order, 201);
    } catch (error) {
      return next(error);
    }
  },
);

const validatePackageSchema = z.object({
  providerOrderId: z.string().min(4),
  paymentMethod: z.enum(['yogi_upi', 'upi_utr', 'razorpay', 'sandbox']),
  providerPaymentId: z.string().optional(),
  signature: z.string().optional(),
  upiUtrReference: z.string().optional(),
  paidAmountPaise: z.number().int().positive(),
});

paymentsRouter.post(
  '/validate-and-approve',
  requireAuth,
  validateRequest({ body: validatePackageSchema }),
  async (req, res, next) => {
    try {
      const result = await validateAndApprovePackagePayment({
        actorUserId: req.auth!.userId,
        ...req.body,
      });
      return sendSuccess(res, result);
    } catch (error) {
      return next(error);
    }
  },
);

const confirmSchema = z.object({
  idempotencyKey: z.string().min(4),
  providerOrderId: z.string().min(4),
  providerPaymentId: z.string().min(4),
  signature: z.string().optional(),
  eventStatus: z.enum(['captured', 'failed']).default('captured'),
  failureReason: z.string().optional(),
});

paymentsRouter.post(
  '/sandbox/confirm',
  requireAuth,
  validateRequest({ body: confirmSchema }),
  async (req, res, next) => {
    try {
      const result = await processPaymentWebhookOrVerify({
        ...req.body,
        source: 'sandbox_confirm',
      });
      return sendSuccess(res, result);
    } catch (error) {
      return next(error);
    }
  },
);

const webhookSchema = z.object({
  eventId: z.string().min(4),
  providerOrderId: z.string().min(4),
  providerPaymentId: z.string().min(4),
  signature: z.string().optional(),
  eventStatus: z.enum(['captured', 'failed']).default('captured'),
  failureReason: z.string().optional(),
});

const youpiWebhookSchema = z.object({
  eventId: z.string().min(4),
  providerOrderId: z.string().min(4),
  utr: z.string().min(6),
  amountPaise: z.number().int().positive(),
  status: z.enum(['captured', 'failed']).default('captured'),
});

paymentsRouter.post('/webhooks/youpi', validateRequest({ body: youpiWebhookSchema }), async (req, res, next) => {
  try {
    const headerSig = typeof req.headers['x-youpi-signature'] === 'string'
      ? req.headers['x-youpi-signature']
      : undefined;
    const result = await processYoupiWebhook({
      ...req.body,
      rawBody: JSON.stringify(req.body),
      signatureHeader: headerSig,
    });
    return sendSuccess(res, result);
  } catch (error) {
    return next(error);
  }
});

paymentsRouter.post('/webhooks/razorpay', validateRequest({ body: webhookSchema }), async (req, res, next) => {
  try {
    const headerSig = typeof req.headers['x-razorpay-signature'] === 'string'
      ? req.headers['x-razorpay-signature']
      : undefined;

    if (!verifyWebhookSignature(JSON.stringify(req.body), headerSig)) {
      throw new BadRequestError('Invalid Razorpay webhook signature', undefined, 'INVALID_WEBHOOK_SIGNATURE');
    }

    const result = await processPaymentWebhookOrVerify({
      idempotencyKey: req.body.eventId,
      providerOrderId: req.body.providerOrderId,
      providerPaymentId: req.body.providerPaymentId,
      signature: req.body.signature,
      eventStatus: req.body.eventStatus,
      failureReason: req.body.failureReason,
      source: 'webhook',
    });
    return sendSuccess(res, result);
  } catch (error) {
    return next(error);
  }
});
