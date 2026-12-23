import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { sendSuccess } from '../../shared/response.js';
import type { AccountStatus, CampaignStatus, UserRole } from '../../shared/types.js';
import { db } from '../../store/memoryStore.js';
import { createBusinessCategory, listBusinessCategories } from '../businesses/businesses.service.js';
import { listLocations } from '../locations/locations.service.js';
import { adminApproveOrRejectPayment } from '../payments/payments.service.js';
import { adminManageSubscription, listSubscriptionPlans } from '../subscriptions/subscriptions.service.js';
import { listOccasions, listTemplates } from '../templates/templates.service.js';
import {
  adjustBusinessTokensAdmin,
  broadcastAnnouncementAdmin,
  getPlatformSettings,
  listAllBusinessesAdmin,
  listAllCampaignsAdmin,
  listAllPaymentsAdmin,
  listAllPostsAdmin,
  listAllRewardsAdmin,
  listAllSubscriptionsAdmin,
  listAllTokenLedgerAdmin,
  listAllUsersAdmin,
  listAllWithdrawalsAdmin,
  listFraudAndEngagementSignalsAdmin,
  moderateCampaignAdmin,
  moderatePostAdmin,
  permanentlyDeletePostAdmin,
  updateBusinessVerificationAdmin,
  updatePlatformSettingsAdmin,
  updateUserStatusAdmin,
} from './admin.service.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));

adminRouter.get('/settings', (_req, res) => {
  return sendSuccess(res, getPlatformSettings());
});

const updateSettingsSchema = z.object({
  reason: z.string().min(3).max(200),
  settings: z
    .object({
      defaultLikeRewardPaisePerBlock: z.number().int().min(0).optional(),
      defaultLikeMilestoneSize: z.number().int().positive().optional(),
      defaultViewRewardPaisePerBlock: z.number().int().min(0).optional(),
      defaultViewMilestoneSize: z.number().int().positive().optional(),
      defaultAttributionWindowDays: z.number().int().min(1).max(30).optional(),
      defaultPendingReviewHours: z.number().int().min(0).max(720).optional(),
      minWithdrawalPaise: z.number().int().positive().optional(),
      maxDailyRewardCapPerUserPaise: z.number().int().positive().optional(),
      campaignAllocationPercents: z
        .object({
          rewardPoolPercent: z.number().int().min(0).max(100),
          platformFeePercent: z.number().int().min(0).max(100),
          aiOperationsPercent: z.number().int().min(0).max(100),
        })
        .optional(),
      tokenCosts: z
        .object({
          image_standard: z.number().int().min(0),
          image_premium: z.number().int().min(0),
          caption: z.number().int().min(0),
          video_short: z.number().int().min(0),
        })
        .optional(),
      tokenTopUpEnabled: z.boolean().optional(),
      tokenTopUpPackSize: z.number().int().positive().optional(),
      tokenTopUpPricePaise: z.number().int().positive().optional(),
      autoApproveCampaigns: z.boolean().optional(),
      qualifiedViewMinDurationMs: z.number().int().min(1000).optional(),
      qualifiedViewMinVisibilityRatio: z.number().min(0.1).max(1).optional(),
      gstPercent: z.number().int().min(0).max(28).optional(),
      upiMerchantVpa: z.string().min(4).max(120).optional(),
      upiMerchantName: z.string().min(2).max(100).optional(),
      announcementBanner: z.string().max(300).optional(),
    })
    .strict(),
});

adminRouter.patch('/settings', validateRequest({ body: updateSettingsSchema }), (req, res) => {
  const updated = updatePlatformSettingsAdmin(req.auth!.userId, req.body.settings, req.body.reason);
  return sendSuccess(res, updated);
});

adminRouter.get('/users', (req, res) => {
  const role = typeof req.query.role === 'string' ? (req.query.role as UserRole) : undefined;
  const status = typeof req.query.status === 'string' ? (req.query.status as AccountStatus) : undefined;
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  return sendSuccess(res, listAllUsersAdmin({ role, status, q }));
});

const updateUserSchema = z.object({
  status: z.enum(['active', 'pending_verification', 'suspended']),
  phoneVerified: z.boolean().optional(),
  reason: z.string().min(3).max(250),
});

adminRouter.patch('/users/:id/status', validateRequest({ body: updateUserSchema }), (req, res) => {
  const updated = updateUserStatusAdmin({
    targetUserId: String(req.params.id),
    adminUserId: req.auth!.userId,
    status: req.body.status,
    phoneVerified: req.body.phoneVerified,
    reason: req.body.reason,
  });
  return sendSuccess(res, updated);
});

adminRouter.get('/businesses', (_req, res) => {
  return sendSuccess(res, listAllBusinessesAdmin());
});

const verifyBusinessSchema = z.object({
  verificationStatus: z.enum(['unverified', 'pending', 'verified', 'rejected']),
  reason: z.string().min(3).max(250),
});

adminRouter.patch(
  '/businesses/:id/verification',
  validateRequest({ body: verifyBusinessSchema }),
  (req, res) => {
    const updated = updateBusinessVerificationAdmin({
      businessId: String(req.params.id),
      adminUserId: req.auth!.userId,
      verificationStatus: req.body.verificationStatus,
      reason: req.body.reason,
    });
    return sendSuccess(res, updated);
  },
);

const adjustTokensSchema = z.object({
  amount: z.number().int().refine((n) => n !== 0, 'Adjustment cannot be 0'),
  reason: z.string().min(3).max(250),
});

adminRouter.post(
  '/businesses/:id/tokens',
  validateRequest({ body: adjustTokensSchema }),
  async (req, res, next) => {
    try {
      const result = await adjustBusinessTokensAdmin({
        businessId: String(req.params.id),
        adminUserId: req.auth!.userId,
        amount: req.body.amount,
        reason: req.body.reason,
      });
      return sendSuccess(res, result);
    } catch (error) {
      return next(error);
    }
  },
);

adminRouter.get('/campaigns', (req, res) => {
  const status = typeof req.query.status === 'string' ? (req.query.status as CampaignStatus) : undefined;
  return sendSuccess(res, listAllCampaignsAdmin(status));
});

const moderateCampaignSchema = z.object({
  status: z.enum([
    'draft',
    'pending_approval',
    'approved',
    'active',
    'paused',
    'budget_exhausted',
    'completed',
    'rejected',
  ]),
  reason: z.string().min(3).max(300),
  overrideRates: z
    .object({
      likeRewardPaisePerBlock: z.number().int().min(0).optional(),
      viewRewardPaisePerBlock: z.number().int().min(0).optional(),
      maxRewardCapPaise: z.number().int().min(0).optional(),
    })
    .optional(),
});

adminRouter.patch(
  '/campaigns/:id/moderate',
  validateRequest({ body: moderateCampaignSchema }),
  (req, res) => {
    const updated = moderateCampaignAdmin({
      campaignId: String(req.params.id),
      adminUserId: req.auth!.userId,
      status: req.body.status,
      reason: req.body.reason,
      overrideRates: req.body.overrideRates,
    });
    return sendSuccess(res, updated);
  },
);

adminRouter.get('/posts', (_req, res) => {
  return sendSuccess(res, listAllPostsAdmin());
});

const moderatePostSchema = z.object({
  action: z.enum(['hide', 'restore', 'remove']),
  reason: z.string().min(3).max(300),
});

adminRouter.patch(
  '/posts/:id/moderate',
  validateRequest({ body: moderatePostSchema }),
  (req, res) => {
    const updated = moderatePostAdmin({
      postId: String(req.params.id),
      adminUserId: req.auth!.userId,
      action: req.body.action,
      reason: req.body.reason,
    });
    return sendSuccess(res, updated);
  },
);

adminRouter.delete('/posts/:id', (req, res) => {
  const reasonRaw =
    (typeof req.body?.reason === 'string' ? req.body.reason : undefined) ||
    (typeof req.query.reason === 'string' ? req.query.reason : undefined) ||
    'Removed permanently for policy violation';
  const result = permanentlyDeletePostAdmin({
    postId: String(req.params.id),
    adminUserId: req.auth!.userId,
    reason: reasonRaw.slice(0, 300),
  });
  return sendSuccess(res, result);
});

adminRouter.get('/rewards', (_req, res) => {
  return sendSuccess(res, listAllRewardsAdmin());
});

adminRouter.get('/withdrawals', (_req, res) => {
  return sendSuccess(res, listAllWithdrawalsAdmin());
});

adminRouter.get('/payments', (_req, res) => {
  return sendSuccess(res, listAllPaymentsAdmin());
});

const approvePaymentSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  reason: z.string().min(3).max(250),
});

adminRouter.post(
  '/payments/:id/approve',
  validateRequest({ body: approvePaymentSchema }),
  async (req, res, next) => {
    try {
      const result = await adminApproveOrRejectPayment({
        paymentId: String(req.params.id),
        adminUserId: req.auth!.userId,
        decision: req.body.decision,
        reason: req.body.reason,
      });
      return sendSuccess(res, result);
    } catch (error) {
      return next(error);
    }
  },
);

adminRouter.get('/tokens/ledger', (_req, res) => {
  return sendSuccess(res, listAllTokenLedgerAdmin());
});

adminRouter.get('/fraud-signals', (_req, res) => {
  return sendSuccess(res, listFraudAndEngagementSignalsAdmin());
});

adminRouter.get('/plans', (_req, res) => {
  return sendSuccess(res, listSubscriptionPlans(true));
});

adminRouter.get('/subscriptions', (_req, res) => {
  return sendSuccess(res, listAllSubscriptionsAdmin());
});

const manageSubSchema = z.object({
  action: z.enum(['extend_30d', 'activate', 'expire', 'cancel', 'edit']),
  reason: z.string().min(3).max(250),
  planId: z.string().optional(),
  tokensAllocated: z.number().int().min(0).optional(),
  expiresAt: z.string().optional(),
  status: z.enum(['active', 'expired', 'cancelled', 'pending_approval', 'rejected']).optional(),
});

adminRouter.patch(
  '/subscriptions/:id',
  validateRequest({ body: manageSubSchema }),
  (req, res) => {
    const updated = adminManageSubscription({
      subscriptionId: String(req.params.id),
      adminUserId: req.auth!.userId,
      action: req.body.action,
      reason: req.body.reason,
      planId: req.body.planId,
      tokensAllocated: req.body.tokensAllocated,
      expiresAt: req.body.expiresAt,
      status: req.body.status,
    });
    return sendSuccess(res, updated);
  },
);

adminRouter.get('/templates', (_req, res) => {
  return sendSuccess(res, listTemplates({ includeInactive: true }));
});

adminRouter.get('/occasions', (_req, res) => {
  return sendSuccess(res, listOccasions(true));
});

adminRouter.get('/locations', (_req, res) => {
  return sendSuccess(res, listLocations({ includeInactive: true }));
});

adminRouter.get('/categories', (_req, res) => {
  return sendSuccess(res, listBusinessCategories(true));
});

const categorySchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().min(3).max(200),
});

adminRouter.post('/categories', validateRequest({ body: categorySchema }), (req, res) => {
  const cat = createBusinessCategory(req.body);
  return sendSuccess(res, cat, 201);
});

const announcementSchema = z.object({
  title: z.string().min(3).max(120),
  message: z.string().min(5).max(500),
  targetRole: z.enum(['public', 'business', 'admin']).optional(),
});

adminRouter.post('/announcements', validateRequest({ body: announcementSchema }), (req, res) => {
  return sendSuccess(
    res,
    broadcastAnnouncementAdmin({
      adminUserId: req.auth!.userId,
      ...req.body,
    }),
  );
});

adminRouter.get('/audit-logs', (_req, res) => {
  return sendSuccess(res, db.state.adminAuditLogs.slice(0, 250));
});
