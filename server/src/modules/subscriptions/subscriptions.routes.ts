import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { sendSuccess } from '../../shared/response.js';
import { recordAdminAuditLog } from '../admin/audit.service.js';
import {
  adminApproveOrRejectSubscription,
  cancelSubscription,
  createSubscriptionPlan,
  getActorSubscriptions,
  listSubscriptionPlans,
  updateSubscriptionPlan,
} from './subscriptions.service.js';

export const subscriptionsRouter = Router();

subscriptionsRouter.get('/plans', (_req, res) => {
  return sendSuccess(res, listSubscriptionPlans(false));
});

subscriptionsRouter.get('/me', requireAuth, (req, res) => {
  const businessId = typeof req.query.businessId === 'string' ? req.query.businessId : undefined;
  return sendSuccess(res, getActorSubscriptions(req.auth!.userId, req.auth!.role, businessId));
});

subscriptionsRouter.post('/:id/cancel', requireAuth, (req, res) => {
  const updated = cancelSubscription(
    String(req.params.id),
    req.auth!.userId,
    req.auth!.role,
  );
  return sendSuccess(res, updated);
});

const approveSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  reason: z.string().min(3).max(250),
});

subscriptionsRouter.post(
  '/:id/approve',
  requireAuth,
  requireRole('admin'),
  validateRequest({ body: approveSchema }),
  async (req, res, next) => {
    try {
      const updated = await adminApproveOrRejectSubscription({
        subscriptionId: String(req.params.id),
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

const createPlanSchema = z.object({
  code: z.string().min(2).max(40),
  name: z.string().min(2).max(80),
  description: z.string().min(5).max(300),
  pricePaise: z.number().int().min(0),
  billingCycleDays: z.number().int().min(1).max(366).default(30),
  monthlyTokens: z.number().int().min(0),
  rolloverPolicy: z.enum(['expire', 'rollover']).default('expire'),
  features: z.array(z.string()).default([]),
  isEnterpriseCustom: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

subscriptionsRouter.post(
  '/plans',
  requireAuth,
  requireRole('admin'),
  validateRequest({ body: createPlanSchema }),
  (req, res) => {
    const plan = createSubscriptionPlan(req.body);
    recordAdminAuditLog({
      actorUserId: req.auth!.userId,
      action: 'SUBSCRIPTION_PLAN_CREATED',
      targetType: 'subscription_plan',
      targetId: plan.id,
      reason: `Created plan ${plan.name}`,
      afterState: { pricePaise: plan.pricePaise, monthlyTokens: plan.monthlyTokens },
    });
    return sendSuccess(res, plan, 201);
  },
);

const updatePlanSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  description: z.string().min(5).max(300).optional(),
  pricePaise: z.number().int().min(0).optional(),
  billingCycleDays: z.number().int().min(1).max(366).optional(),
  monthlyTokens: z.number().int().min(0).optional(),
  rolloverPolicy: z.enum(['expire', 'rollover']).optional(),
  features: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
});

subscriptionsRouter.patch(
  '/plans/:id',
  requireAuth,
  requireRole('admin'),
  validateRequest({ body: updatePlanSchema }),
  (req, res) => {
    const updated = updateSubscriptionPlan(String(req.params.id), req.body);
    recordAdminAuditLog({
      actorUserId: req.auth!.userId,
      action: 'SUBSCRIPTION_PLAN_UPDATED',
      targetType: 'subscription_plan',
      targetId: updated.id,
      reason: 'Updated subscription plan parameters',
      afterState: {
        pricePaise: updated.pricePaise,
        monthlyTokens: updated.monthlyTokens,
        isActive: updated.isActive,
      },
    });
    return sendSuccess(res, updated);
  },
);
