import { BadRequestError, ForbiddenError, NotFoundError } from '../../shared/errors.js';
import type { BusinessSubscriptionEntity, SubscriptionPlanEntity } from '../../shared/types.js';
import { db, newId } from '../../store/memoryStore.js';
import { recordAdminAuditLog } from '../admin/audit.service.js';
import { assertBusinessOwnership, getBusinessByOwnerId } from '../businesses/businesses.service.js';
import { createNotification } from '../notifications/notifications.service.js';
import { creditTokensAtomic } from '../tokens/tokens.service.js';

export function listSubscriptionPlans(includeInactive = false): SubscriptionPlanEntity[] {
  return [...db.state.subscriptionPlans.values()]
    .filter((p) => !p.isEnterpriseCustom)
    .filter((p) => (includeInactive ? true : p.isActive))
    .sort((a, b) => a.pricePaise - b.pricePaise);
}

export function getSubscriptionPlan(planId: string): SubscriptionPlanEntity {
  const plan = db.state.subscriptionPlans.get(planId);
  if (!plan) {
    throw new NotFoundError('Subscription plan not found');
  }
  return plan;
}

export function createSubscriptionPlan(
  input: Omit<SubscriptionPlanEntity, 'id' | 'createdAt' | 'updatedAt'>,
): SubscriptionPlanEntity {
  const now = new Date().toISOString();
  const plan: SubscriptionPlanEntity = {
    ...input,
    id: newId('plan'),
    createdAt: now,
    updatedAt: now,
  };
  db.state.subscriptionPlans.set(plan.id, plan);
  return plan;
}

export function updateSubscriptionPlan(
  planId: string,
  patch: Partial<Omit<SubscriptionPlanEntity, 'id' | 'createdAt' | 'updatedAt'>>,
): SubscriptionPlanEntity {
  const existing = getSubscriptionPlan(planId);
  const updated: SubscriptionPlanEntity = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  db.state.subscriptionPlans.set(planId, updated);
  return updated;
}

export function syncExpiredSubscriptionsForOwner(userId: string, businessId?: string | null) {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  for (const [id, sub] of db.state.businessSubscriptions.entries()) {
    const matchesOwner = businessId
      ? sub.businessId === businessId || sub.userId === userId
      : sub.userId === userId;
    if (!matchesOwner) continue;
    if (sub.status === 'active' && new Date(sub.expiresAt).getTime() <= nowMs) {
      db.state.businessSubscriptions.set(id, {
        ...sub,
        status: 'expired',
        updatedAt: nowIso,
      });
      const biz = sub.businessId ? db.state.businesses.get(sub.businessId) : null;
      if (biz && biz.activeSubscriptionId === id) {
        db.state.businesses.set(biz.id, { ...biz, activeSubscriptionId: null, updatedAt: nowIso });
      }
      const usr = db.state.users.get(sub.userId);
      if (usr && usr.activeSubscriptionId === id) {
        db.state.users.set(usr.id, { ...usr, activeSubscriptionId: null, updatedAt: nowIso });
      }
      // Note: Existing published posts are intentionally NOT deleted or hidden when subscription expires.
    }
  }
}

export function getActiveEligibleBusinessSubscription(
  userId: string,
  businessId?: string | null,
): BusinessSubscriptionEntity | null {
  syncExpiredSubscriptionsForOwner(userId, businessId);
  const nowMs = Date.now();
  return (
    [...db.state.businessSubscriptions.values()]
      .filter((s) =>
        businessId ? s.businessId === businessId || s.userId === userId : s.userId === userId,
      )
      .filter((s) => s.status === 'active' && new Date(s.expiresAt).getTime() > nowMs)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null
  );
}

export function requireActiveBusinessSubscription(
  userId: string,
  businessId?: string | null,
): { businessId: string; subscription: BusinessSubscriptionEntity } {
  const user = db.state.users.get(userId);
  if (!user) {
    throw new NotFoundError('User account not found');
  }
  if (user.role !== 'business') {
    throw new ForbiddenError(
      user.role === 'admin'
        ? 'Admin accounts are moderation-only and cannot create or publish posts'
        : 'Only verified business accounts with an active subscription can create or publish posts',
      'INSUFFICIENT_ROLE',
    );
  }

  const business = businessId
    ? assertBusinessOwnership(businessId, userId, user.role)
    : getBusinessByOwnerId(userId);
  if (!business) {
    throw new ForbiddenError(
      'Complete your business profile onboarding before creating or publishing posts',
      'BUSINESS_ONBOARDING_REQUIRED',
    );
  }

  const active = getActiveEligibleBusinessSubscription(userId, business.id);
  if (active) {
    return { businessId: business.id, subscription: active };
  }

  const latest = [...db.state.businessSubscriptions.values()]
    .filter((s) => s.businessId === business.id || s.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

  if (latest && latest.status === 'expired') {
    throw new ForbiddenError(
      'Your business subscription has expired. Renew your subscription to create, edit, or publish posts.',
      'SUBSCRIPTION_EXPIRED',
    );
  }

  throw new ForbiddenError(
    latest?.status === 'pending_approval'
      ? 'Your business subscription payment is awaiting approval. Publishing unlocks once activated.'
      : 'An active business subscription is required to create, edit, or publish posts.',
    'SUBSCRIPTION_REQUIRED',
  );
}

export function getActorSubscriptions(actorUserId: string, actorRole: string, businessId?: string) {
  const business = businessId
    ? assertBusinessOwnership(businessId, actorUserId, actorRole)
    : getBusinessByOwnerId(actorUserId);

  syncExpiredSubscriptionsForOwner(actorUserId, business?.id ?? null);

  const history = [...db.state.businessSubscriptions.values()]
    .filter((s) => (business ? s.businessId === business.id || s.userId === actorUserId : s.userId === actorUserId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const nowMs = Date.now();
  const activeSubscription =
    history.find((s) => s.status === 'active' && new Date(s.expiresAt).getTime() > nowMs) ??
    history.find((s) => s.status === 'pending_approval') ??
    null;
  const latestSubscription = history[0] ?? null;
  const isSubscriptionActive = Boolean(
    activeSubscription &&
      activeSubscription.status === 'active' &&
      new Date(activeSubscription.expiresAt).getTime() > nowMs,
  );
  const isExpired = Boolean(!isSubscriptionActive && latestSubscription?.status === 'expired');

  return {
    business,
    activeSubscription,
    latestSubscription,
    isSubscriptionActive,
    isExpired,
    history,
  };
}

export function calculateTokensForRupeesPaise(amountPaise: number): number {
  const rate = db.state.platformSettings.tokensPerRupee || 1;
  return Math.floor(amountPaise / 100) * rate;
}

export async function createPendingOrApprovedSubscription(input: {
  userId: string;
  businessId: string | null;
  planId: string;
  paymentId: string;
  paymentMethod: 'yogi_upi' | 'razorpay' | 'upi_utr' | 'sandbox';
  paymentReference: string;
  autoApproveValidated: boolean;
  actorUserId: string;
  customTopup?: {
    planName: string;
    pricePaise: number;
    tokensAllocated: number;
  };
}): Promise<BusinessSubscriptionEntity> {
  const user = db.state.users.get(input.userId);
  if (!user) throw new NotFoundError('User not found');

  const business = input.businessId
    ? db.state.businesses.get(input.businessId) ?? null
    : getBusinessByOwnerId(user.id);
  const isTopup = input.planId === 'token_topup' && Boolean(input.customTopup);
  const plan = isTopup ? null : getSubscriptionPlan(input.planId);
  const planName = isTopup ? input.customTopup!.planName : plan!.name;
  const pricePaise = isTopup ? input.customTopup!.pricePaise : plan!.pricePaise;
  const billingCycleDays = isTopup ? 30 : plan!.billingCycleDays;
  const rolloverPolicy = isTopup ? 'rollover' : plan!.rolloverPolicy;
  const tokensToCredit = isTopup
    ? input.customTopup!.tokensAllocated
    : Math.max(plan!.monthlyTokens, calculateTokensForRupeesPaise(plan!.pricePaise));

  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + billingCycleDays * 24 * 60 * 60 * 1000).toISOString();

  if (input.autoApproveValidated && !isTopup) {
    for (const [id, existingSub] of db.state.businessSubscriptions.entries()) {
      const sameOwner = business ? existingSub.businessId === business.id : existingSub.userId === user.id;
      if (sameOwner && existingSub.status === 'active' && existingSub.planId !== 'token_topup') {
        db.state.businessSubscriptions.set(id, {
          ...existingSub,
          status: 'expired',
          updatedAt: nowIso,
        });
      }
    }
  }

  const sub: BusinessSubscriptionEntity = {
    id: newId('sub'),
    accountType: business ? 'business' : 'individual',
    userId: user.id,
    businessId: business?.id ?? null,
    planId: input.planId,
    planName,
    status: input.autoApproveValidated ? 'active' : 'pending_approval',
    pricePaise,
    tokensAllocated: tokensToCredit,
    rolloverPolicy,
    paymentValidationStatus: input.autoApproveValidated ? 'validated' : 'pending_admin_review',
    paymentMethod: input.paymentMethod,
    paymentReference: input.paymentReference,
    validatedAt: input.autoApproveValidated ? nowIso : null,
    approvedByAdminId: input.autoApproveValidated ? 'system_payment_validator' : null,
    approvedAt: input.autoApproveValidated ? nowIso : null,
    rejectionReason: null,
    startsAt: nowIso,
    expiresAt,
    cancelledAt: null,
    paymentId: input.paymentId,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  db.state.businessSubscriptions.set(sub.id, sub);

  if (input.autoApproveValidated) {
    if (!isTopup) {
      if (business) {
        db.state.businesses.set(business.id, {
          ...business,
          activeSubscriptionId: sub.id,
          updatedAt: nowIso,
        });
      }
      const nextRole = business && user.role === 'public' ? 'business' : user.role;
      db.state.users.set(user.id, {
        ...user,
        role: nextRole,
        activeSubscriptionId: sub.id,
        updatedAt: nowIso,
      });
    }

    await creditTokensAtomic({
      businessId: business?.id ?? null,
      userId: user.id,
      actorUserId: input.actorUserId,
      amount: tokensToCredit,
      type: isTopup ? 'credit_topup' : 'credit_subscription',
      referenceType: 'subscription',
      referenceId: sub.id,
      reason: `Payment validated (${input.paymentMethod}) & ${planName} approved (+${tokensToCredit} tokens at ₹1 = 1 token)`,
    });

    createNotification({
      userId: user.id,
      type: 'subscription',
      title: `${planName} Approved`,
      message: `Payment ${input.paymentReference} validated. ${tokensToCredit} AI tokens credited (₹1 = 1 Token).`,
      link: '/billing',
    });
  } else {
    createNotification({
      userId: user.id,
      type: 'subscription',
      title: `${planName} Payment Submitted for Validation`,
      message: `UTR ${input.paymentReference} received via Yogi UPI. ${tokensToCredit} tokens will be credited once payment is validated.`,
      link: '/billing',
    });
  }

  return sub;
}

export async function adminApproveOrRejectSubscription(input: {
  subscriptionId: string;
  adminUserId: string;
  decision: 'approve' | 'reject';
  reason: string;
}): Promise<BusinessSubscriptionEntity> {
  const existing = db.state.businessSubscriptions.get(input.subscriptionId);
  if (!existing) {
    throw new NotFoundError('Subscription record not found');
  }
  if (existing.status !== 'pending_approval' && existing.status !== 'pending_validation') {
    throw new BadRequestError(`Subscription is already in status '${existing.status}'`);
  }

  const nowIso = new Date().toISOString();
  const payment = existing.paymentId ? db.state.payments.get(existing.paymentId) ?? null : null;

  if (input.decision === 'reject') {
    const rejected: BusinessSubscriptionEntity = {
      ...existing,
      status: 'rejected',
      paymentValidationStatus: 'rejected',
      rejectionReason: input.reason,
      updatedAt: nowIso,
    };
    db.state.businessSubscriptions.set(existing.id, rejected);
    if (payment) {
      db.state.payments.set(payment.id, { ...payment, status: 'failed', updatedAt: nowIso });
    }
    createNotification({
      userId: existing.userId,
      type: 'subscription',
      title: `${existing.planName} Subscription Rejected`,
      message: `Payment validation failed: ${input.reason}`,
      link: '/billing',
    });
    recordAdminAuditLog({
      actorUserId: input.adminUserId,
      action: 'SUBSCRIPTION_REJECTED',
      targetType: 'subscription',
      targetId: existing.id,
      reason: input.reason,
      beforeState: { status: existing.status },
      afterState: { status: 'rejected' },
    });
    return rejected;
  }

  const isTopup = existing.planId === 'token_topup';
  const approved: BusinessSubscriptionEntity = {
    ...existing,
    status: 'active',
    paymentValidationStatus: 'validated',
    validatedAt: nowIso,
    approvedByAdminId: input.adminUserId,
    approvedAt: nowIso,
    updatedAt: nowIso,
  };
  db.state.businessSubscriptions.set(existing.id, approved);
  if (payment) {
    db.state.payments.set(payment.id, {
      ...payment,
      status: payment.provider === 'razorpay' || payment.provider === 'youpi_pg' ? 'paid' : 'simulated_paid',
      updatedAt: nowIso,
    });
  }

  const user = db.state.users.get(existing.userId);
  const resolvedBusiness = existing.businessId
    ? db.state.businesses.get(existing.businessId) ?? null
    : getBusinessByOwnerId(existing.userId);

  const finalizedBusinessId = resolvedBusiness?.id ?? existing.businessId;
  if (resolvedBusiness && !existing.businessId) {
    approved.businessId = resolvedBusiness.id;
    approved.accountType = 'business';
    db.state.businessSubscriptions.set(existing.id, approved);
  }

  if (!isTopup) {
    for (const [id, otherSub] of db.state.businessSubscriptions.entries()) {
      if (id === existing.id) continue;
      const sameOwner = finalizedBusinessId
        ? otherSub.businessId === finalizedBusinessId
        : otherSub.userId === existing.userId;
      if (sameOwner && otherSub.status === 'active' && otherSub.planId !== 'token_topup') {
        db.state.businessSubscriptions.set(id, { ...otherSub, status: 'expired', updatedAt: nowIso });
      }
    }

    if (user) {
      const nextRole = resolvedBusiness && user.role === 'public' ? 'business' : user.role;
      db.state.users.set(user.id, {
        ...user,
        role: nextRole,
        activeSubscriptionId: approved.id,
        updatedAt: nowIso,
      });
    }
    if (resolvedBusiness) {
      db.state.businesses.set(resolvedBusiness.id, {
        ...resolvedBusiness,
        activeSubscriptionId: approved.id,
        updatedAt: nowIso,
      });
    }
  }

  await creditTokensAtomic({
    businessId: finalizedBusinessId,
    userId: existing.userId,
    actorUserId: input.adminUserId,
    amount: existing.tokensAllocated,
    type: isTopup ? 'credit_topup' : 'credit_subscription',
    referenceType: 'subscription',
    referenceId: approved.id,
    reason: `Validated & approved ${existing.planName} (${existing.paymentReference ?? 'ref'}) (+${existing.tokensAllocated} tokens)`,
  });

  createNotification({
    userId: existing.userId,
    type: 'subscription',
    title: `${existing.planName} Approved & Active`,
    message: `${existing.tokensAllocated} AI tokens credited to your account.`,
    link: '/billing',
  });

  recordAdminAuditLog({
    actorUserId: input.adminUserId,
    action: 'SUBSCRIPTION_APPROVED',
    targetType: 'subscription',
    targetId: existing.id,
    reason: input.reason,
    beforeState: { status: existing.status },
    afterState: { status: 'active', tokensCredited: existing.tokensAllocated },
  });

  return approved;
}

export function cancelSubscription(subscriptionId: string, actorUserId: string, actorRole: string) {
  const sub = db.state.businessSubscriptions.get(subscriptionId);
  if (!sub) {
    throw new NotFoundError('Subscription not found');
  }
  if (actorRole !== 'admin' && sub.userId !== actorUserId) {
    if (sub.businessId) {
      assertBusinessOwnership(sub.businessId, actorUserId, actorRole);
    } else {
      throw new ForbiddenError('Cannot cancel another user subscription');
    }
  }
  if (sub.status !== 'active') {
    throw new BadRequestError(`Cannot cancel subscription in status '${sub.status}'`);
  }

  const now = new Date().toISOString();
  const updated: BusinessSubscriptionEntity = {
    ...sub,
    status: 'cancelled',
    cancelledAt: now,
    updatedAt: now,
  };
  db.state.businessSubscriptions.set(sub.id, updated);

  createNotification({
    userId: sub.userId,
    type: 'subscription',
    title: 'Subscription Cancelled',
    message: `Your ${sub.planName} subscription has been cancelled. Unused tokens stay accessible until cycle expiry.`,
    link: '/billing',
  });

  return updated;
}

export function adminManageSubscription(input: {
  subscriptionId: string;
  adminUserId: string;
  action: 'extend_30d' | 'activate' | 'expire' | 'cancel' | 'edit';
  reason: string;
  planId?: string;
  tokensAllocated?: number;
  expiresAt?: string;
  status?: BusinessSubscriptionEntity['status'];
}): BusinessSubscriptionEntity {
  const existing = db.state.businessSubscriptions.get(input.subscriptionId);
  if (!existing) {
    throw new NotFoundError('Subscription record not found');
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const prevState = {
    status: existing.status,
    expiresAt: existing.expiresAt,
    planId: existing.planId,
    tokensAllocated: existing.tokensAllocated,
  };
  let updated: BusinessSubscriptionEntity = { ...existing, updatedAt: nowIso };

  if (input.action === 'edit') {
    if (input.planId) {
      const targetPlan = getSubscriptionPlan(input.planId);
      updated.planId = targetPlan.id;
      updated.planName = targetPlan.name;
      updated.pricePaise = targetPlan.pricePaise;
      updated.rolloverPolicy = targetPlan.rolloverPolicy;
    }
    if (input.tokensAllocated !== undefined) {
      updated.tokensAllocated = input.tokensAllocated;
    }
    if (input.expiresAt) {
      updated.expiresAt = new Date(input.expiresAt).toISOString();
    }
    if (input.status) {
      updated.status = input.status;
    }
    const usr = db.state.users.get(existing.userId);
    if (usr) {
      db.state.users.set(usr.id, {
        ...usr,
        activeSubscriptionId: updated.status === 'active' ? updated.id : usr.activeSubscriptionId === updated.id ? null : usr.activeSubscriptionId,
        updatedAt: nowIso,
      });
    }
    if (existing.businessId) {
      const biz = db.state.businesses.get(existing.businessId);
      if (biz) {
        db.state.businesses.set(biz.id, {
          ...biz,
          activeSubscriptionId: updated.status === 'active' ? updated.id : biz.activeSubscriptionId === updated.id ? null : biz.activeSubscriptionId,
          updatedAt: nowIso,
        });
      }
    }
  } else if (input.action === 'extend_30d' || input.action === 'activate') {
    const baseMs = Math.max(nowMs, new Date(existing.expiresAt).getTime());
    const nextExpiry =
      input.action === 'extend_30d'
        ? new Date(baseMs + 30 * 24 * 60 * 60 * 1000).toISOString()
        : baseMs > nowMs
          ? existing.expiresAt
          : new Date(nowMs + 30 * 24 * 60 * 60 * 1000).toISOString();

    updated = {
      ...updated,
      status: 'active',
      expiresAt: nextExpiry,
      cancelledAt: null,
    };
    const usr = db.state.users.get(existing.userId);
    if (usr) {
      db.state.users.set(usr.id, { ...usr, activeSubscriptionId: existing.id, updatedAt: nowIso });
    }
    if (existing.businessId) {
      const biz = db.state.businesses.get(existing.businessId);
      if (biz) {
        db.state.businesses.set(biz.id, { ...biz, activeSubscriptionId: existing.id, updatedAt: nowIso });
      }
    }
  } else if (input.action === 'expire') {
    updated = {
      ...updated,
      status: 'expired',
      expiresAt: nowIso,
    };
    const usr = db.state.users.get(existing.userId);
    if (usr && usr.activeSubscriptionId === existing.id) {
      db.state.users.set(usr.id, { ...usr, activeSubscriptionId: null, updatedAt: nowIso });
    }
    if (existing.businessId) {
      const biz = db.state.businesses.get(existing.businessId);
      if (biz && biz.activeSubscriptionId === existing.id) {
        db.state.businesses.set(biz.id, { ...biz, activeSubscriptionId: null, updatedAt: nowIso });
      }
    }
  } else {
    updated = {
      ...updated,
      status: 'cancelled',
      cancelledAt: nowIso,
    };
    const usr = db.state.users.get(existing.userId);
    if (usr && usr.activeSubscriptionId === existing.id) {
      db.state.users.set(usr.id, { ...usr, activeSubscriptionId: null, updatedAt: nowIso });
    }
    if (existing.businessId) {
      const biz = db.state.businesses.get(existing.businessId);
      if (biz && biz.activeSubscriptionId === existing.id) {
        db.state.businesses.set(biz.id, { ...biz, activeSubscriptionId: null, updatedAt: nowIso });
      }
    }
  }

  db.state.businessSubscriptions.set(existing.id, updated);

  createNotification({
    userId: existing.userId,
    type: 'subscription',
    title: `Subscription Updated (${updated.planName})`,
    message: `Status: ${updated.status.toUpperCase()} — ${input.reason}`,
    link: '/billing',
  });

  recordAdminAuditLog({
    actorUserId: input.adminUserId,
    action: `SUBSCRIPTION_${input.action.toUpperCase()}`,
    targetType: 'subscription',
    targetId: existing.id,
    reason: input.reason,
    beforeState: prevState,
    afterState: { status: updated.status, expiresAt: updated.expiresAt },
  });

  return updated;
}
