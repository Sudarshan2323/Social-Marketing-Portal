import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { ConflictError, BadRequestError, NotFoundError } from '../../shared/errors.js';
import { assertIntegerPaise } from '../../shared/currency.js';
import type {
  BusinessSubscriptionEntity,
  PaymentEntity,
  PaymentPurpose,
} from '../../shared/types.js';
import { db, newId, type MemoryStoreState } from '../../store/memoryStore.js';
import { recordAdminAuditLog } from '../admin/audit.service.js';
import { assertBusinessOwnership, getBusinessByOwnerId } from '../businesses/businesses.service.js';
import {
  applyCampaignFundingInState,
  createBusinessWalletTopupNotification,
  creditBusinessWalletInState,
} from '../businesses/businessWallet.service.js';
import { createNotification } from '../notifications/notifications.service.js';
import {
  adminApproveOrRejectSubscription,
  calculateTokensForRupeesPaise,
  createPendingOrApprovedSubscription,
  getSubscriptionPlan,
} from '../subscriptions/subscriptions.service.js';
import { creditTokensAtomic } from '../tokens/tokens.service.js';
import {
  createYoupiQrSession,
  isLiveYoupiConfigured,
  verifyYoupiWebhookSignature,
} from './youpi.service.js';

function nextInvoiceNumber(): string {
  const year = new Date().getFullYear();
  const count = db.state.payments.size + 1;
  return `INV-${year}-${String(count).padStart(5, '0')}`;
}

function computeGstIncludedPaise(totalPaise: number, gstPercent: number): number {
  if (gstPercent <= 0) return 0;
  return Math.round((totalPaise * gstPercent) / (100 + gstPercent));
}

export function getPaymentProviderConfig() {
  const isLiveRazorpay =
    env.PAYMENT_PROVIDER === 'razorpay' &&
    Boolean(env.RAZORPAY_KEY_ID) &&
    Boolean(env.RAZORPAY_KEY_SECRET);
  const liveYoupi = isLiveYoupiConfigured();
  const settings = db.state.platformSettings;

  return {
    provider: isLiveRazorpay ? ('razorpay' as const) : ('youpi_pg' as const),
    isSimulated: !isLiveRazorpay && !liveYoupi,
    youpiLiveMode: liveYoupi,
    upiGatewayProvider: settings.upiGatewayProvider || 'youpi_pg',
    upiMerchantVpa: settings.upiMerchantVpa || env.UPI_MERCHANT_VPA,
    upiMerchantName: settings.upiMerchantName || env.UPI_MERCHANT_NAME,
    keyId: isLiveRazorpay ? env.RAZORPAY_KEY_ID : 'youpi_pg_merchant',
    tokensPerRupee: settings.tokensPerRupee,
    notice: isLiveRazorpay
      ? 'Razorpay live signature & webhook verification enabled.'
      : liveYoupi
        ? 'Yogi UPI (YouPI-PG) live QR & signed webhook validation enabled.'
        : 'Yogi UPI (YouPI-PG) Scan & Pay active: scan the dynamic UPI QR, submit your UTR reference, and receive tokens upon Admin payment validation.',
  };
}

export async function createPaymentOrder(input: {
  actorUserId: string;
  actorRole: string;
  businessId?: string | null;
  purpose: PaymentPurpose;
  referenceId: string;
  customAmountPaise?: number;
  idempotencyKey?: string;
}): Promise<PaymentEntity> {
  const business = input.businessId
    ? assertBusinessOwnership(input.businessId, input.actorUserId, input.actorRole)
    : getBusinessByOwnerId(input.actorUserId);

  const settings = db.state.platformSettings;
  let amountPaise = 0;
  const metadata: Record<string, unknown> = {};

  if (input.purpose === 'subscription') {
    const plan = getSubscriptionPlan(input.referenceId);
    if (!plan.isActive) {
      throw new BadRequestError('Selected subscription plan is not active');
    }
    if (plan.isEnterpriseCustom || plan.pricePaise <= 0) {
      throw new BadRequestError('Enterprise custom plans require admin invoicing');
    }
    amountPaise = plan.pricePaise;
    const tokens = Math.max(plan.monthlyTokens, calculateTokensForRupeesPaise(plan.pricePaise));
    metadata.planId = plan.id;
    metadata.planName = plan.name;
    metadata.tokens = tokens;
    metadata.rolloverPolicy = plan.rolloverPolicy;
  } else if (input.purpose === 'token_topup') {
    if (!settings.tokenTopUpEnabled) {
      throw new BadRequestError('Token top-ups are currently disabled by platform administrator');
    }
    amountPaise = input.customAmountPaise ?? settings.tokenTopUpPricePaise;
    if (amountPaise < 100) {
      throw new BadRequestError('Minimum transaction is ₹1 (1 token)');
    }
    metadata.packSize = calculateTokensForRupeesPaise(amountPaise);
  } else if (input.purpose === 'business_wallet_topup') {
    if (!business) {
      throw new NotFoundError('Complete your business profile before adding funds to Business Wallet');
    }
    amountPaise = input.customAmountPaise ?? 0;
    if (amountPaise < 100) {
      throw new BadRequestError('Minimum Business Wallet top-up is ₹1');
    }
    metadata.walletPurpose = 'business_wallet_topup';
    metadata.businessName = business.name;
  } else if (input.purpose === 'campaign_funding') {
    if (!business) {
      throw new NotFoundError('Complete your business profile before funding campaigns');
    }
    const campaign = db.state.campaigns.get(input.referenceId);
    if (!campaign) {
      throw new NotFoundError('Campaign not found');
    }
    assertBusinessOwnership(campaign.businessId, input.actorUserId, input.actorRole);
    if (campaign.fundedAt) {
      throw new BadRequestError('Campaign is already funded');
    }
    amountPaise = campaign.budgetPaise;
    metadata.campaignId = campaign.id;
    metadata.campaignTitle = campaign.title;
    metadata.allocation = campaign.allocation;
  }

  assertIntegerPaise(amountPaise, 'amountPaise');
  if (amountPaise < 100) {
    throw new BadRequestError('Minimum transaction amount is ₹1');
  }

  const idempotencyKey = input.idempotencyKey ?? newId('payidem');
  const existing = [...db.state.payments.values()].find((p) => p.idempotencyKey === idempotencyKey);
  if (existing) {
    return existing;
  }

  const config = getPaymentProviderConfig();
  const now = new Date().toISOString();
  const providerOrderId = `order_${crypto.randomBytes(8).toString('hex')}`;
  const invoiceNumber = nextInvoiceNumber();

  if (
    input.purpose === 'subscription' ||
    input.purpose === 'token_topup' ||
    input.purpose === 'business_wallet_topup' ||
    input.purpose === 'campaign_funding'
  ) {
    const noteLabel =
      input.purpose === 'business_wallet_topup'
        ? 'Business Wallet Top-Up'
        : input.purpose === 'campaign_funding'
          ? `Campaign ${String(metadata.campaignTitle ?? 'Fund')}`
          : String(metadata.planName ?? 'AI Tokens');
    metadata.youpiSession = await createYoupiQrSession({
      orderRef: providerOrderId,
      invoiceNumber,
      amountPaise,
      note: `${invoiceNumber} ${noteLabel}`.slice(0, 60),
    });
  }

  const payment: PaymentEntity = {
    id: newId('pay'),
    userId: input.actorUserId,
    businessId: business?.id ?? null,
    purpose: input.purpose,
    referenceId: input.referenceId,
    amountPaise,
    currency: 'INR',
    provider: config.provider,
    providerOrderId,
    providerPaymentId: null,
    status: 'created',
    invoiceNumber,
    gstIncludedPaise: computeGstIncludedPaise(amountPaise, settings.gstPercent),
    idempotencyKey,
    metadata,
    createdAt: now,
    updatedAt: now,
  };

  db.state.payments.set(payment.id, payment);
  return payment;
}

export function verifyRazorpayPaymentSignature(
  providerOrderId: string,
  providerPaymentId: string,
  signature: string,
): boolean {
  const secret = env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${providerOrderId}|${providerPaymentId}`)
    .digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(signature, 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function verifyWebhookSignature(rawBody: string, signatureHeader: string | undefined): boolean {
  const secret = env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) {
    return getPaymentProviderConfig().isSimulated;
  }
  if (!signatureHeader) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(signatureHeader, 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

async function applyFulfillmentForPayment(
  state: MemoryStoreState,
  payment: PaymentEntity,
  actorUserId: string,
  validationOptions?: {
    paymentMethod?: 'yogi_upi' | 'razorpay' | 'upi_utr' | 'sandbox';
    paymentReference?: string;
    autoApproveValidated?: boolean;
  },
): Promise<BusinessSubscriptionEntity | null> {
  if (payment.purpose === 'subscription') {
    return createPendingOrApprovedSubscription({
      userId: payment.userId,
      businessId: payment.businessId,
      planId: payment.referenceId,
      paymentId: payment.id,
      paymentMethod:
        validationOptions?.paymentMethod ??
        (payment.provider === 'razorpay' ? 'razorpay' : 'yogi_upi'),
      paymentReference:
        validationOptions?.paymentReference ?? payment.providerPaymentId ?? payment.invoiceNumber,
      autoApproveValidated: validationOptions?.autoApproveValidated ?? true,
      actorUserId,
    });
  }

  if (payment.purpose === 'token_topup') {
    const packSize = Number(
      payment.metadata.packSize ?? calculateTokensForRupeesPaise(payment.amountPaise),
    );
    if (validationOptions?.autoApproveValidated === false) {
      return createPendingOrApprovedSubscription({
        userId: payment.userId,
        businessId: payment.businessId,
        planId: 'token_topup',
        paymentId: payment.id,
        paymentMethod: validationOptions.paymentMethod ?? 'yogi_upi',
        paymentReference:
          validationOptions.paymentReference ?? payment.providerPaymentId ?? payment.invoiceNumber,
        autoApproveValidated: false,
        actorUserId,
        customTopup: {
          planName: 'Custom Token Top-Up',
          pricePaise: payment.amountPaise,
          tokensAllocated: packSize,
        },
      });
    }
    await creditTokensAtomic({
      businessId: payment.businessId,
      userId: payment.userId,
      actorUserId,
      amount: packSize,
      type: 'credit_topup',
      referenceType: 'payment',
      referenceId: payment.id,
      reason: `Token top-up validated (+${packSize} tokens at ₹1 = 1 token, invoice ${payment.invoiceNumber})`,
    });
    return null;
  }

  if (payment.purpose === 'business_wallet_topup' && payment.businessId) {
    const ref =
      validationOptions?.paymentReference ?? payment.providerPaymentId ?? payment.invoiceNumber;
    if (validationOptions?.autoApproveValidated === false) {
      createBusinessWalletTopupNotification(payment, ref, 'pending');
      return null;
    }
    creditBusinessWalletInState(state, {
      businessId: payment.businessId,
      actorUserId,
      amountPaise: payment.amountPaise,
      type: 'credit_upi_topup',
      referenceType: 'payment',
      referenceId: payment.id,
      upiUtrReference: ref,
      reason: `Business Wallet top-up validated via ${validationOptions?.paymentMethod ?? 'yogi_upi'} (UTR ${ref})`,
      idempotencyKey: `wallet-topup:${payment.id}`,
    });
    createBusinessWalletTopupNotification(payment, ref, 'credited');
    return null;
  }

  if (payment.purpose === 'campaign_funding' && payment.businessId) {
    const ref =
      validationOptions?.paymentReference ?? payment.providerPaymentId ?? payment.invoiceNumber;
    if (validationOptions?.autoApproveValidated === false) {
      createNotification({
        userId: payment.userId,
        type: 'campaign_budget',
        title: `Campaign Fund UTR Submitted`,
        message: `UTR ${ref} submitted for campaign fund (₹${(payment.amountPaise / 100).toFixed(2)}). Campaign activates once Admin validates payment.`,
        link: '/business/campaigns',
      });
      return null;
    }
    applyCampaignFundingInState(state, {
      campaignId: payment.referenceId,
      referenceId: payment.id,
      referenceLabel: `payment ${payment.invoiceNumber} (${ref})`,
      actorUserId,
    });
    return null;
  }

  return null;
}

export async function validateAndApprovePackagePayment(input: {
  actorUserId: string;
  providerOrderId: string;
  paymentMethod: 'yogi_upi' | 'razorpay' | 'upi_utr' | 'sandbox';
  providerPaymentId?: string;
  signature?: string;
  upiUtrReference?: string;
  paidAmountPaise: number;
}): Promise<{ payment: PaymentEntity; subscription: BusinessSubscriptionEntity | null }> {
  return db.runInTransaction([`order:${input.providerOrderId}`], async (state) => {
    const payment = [...state.payments.values()].find(
      (p) => p.providerOrderId === input.providerOrderId,
    );
    if (!payment) {
      throw new NotFoundError('Payment order not found');
    }
    if (payment.userId !== input.actorUserId) {
      throw new BadRequestError('Order does not belong to current user');
    }
    if (payment.status === 'paid' || payment.status === 'simulated_paid' || payment.status === 'authorized') {
      throw new BadRequestError(`Payment order is already in status '${payment.status}'`);
    }
    if (input.paidAmountPaise !== payment.amountPaise) {
      throw new BadRequestError(
        `Payment amount mismatch: expected ₹${(payment.amountPaise / 100).toFixed(2)}, got ₹${(input.paidAmountPaise / 100).toFixed(2)}`,
        undefined,
        'PAYMENT_AMOUNT_MISMATCH',
      );
    }

    if (input.paymentMethod === 'sandbox') {
      throw new BadRequestError(
        'Direct sandbox token crediting is disabled. Scan the Yogi UPI QR code and submit your UPI UTR reference for payment validation before receiving tokens.',
        undefined,
        'YOGI_UPI_SCAN_REQUIRED',
      );
    }

    const now = new Date().toISOString();
    let reference = '';
    let autoApproveValidated = false;
    let nextStatus: PaymentEntity['status'] = 'authorized';

    if (input.paymentMethod === 'razorpay') {
      if (!input.providerPaymentId || !input.signature) {
        throw new BadRequestError('Razorpay payment ID and HMAC signature are required');
      }
      if (!env.RAZORPAY_KEY_SECRET) {
        throw new BadRequestError(
          'Razorpay live keys are not configured; use Yogi UPI Scan & Pay.',
          undefined,
          'RAZORPAY_NOT_CONFIGURED',
        );
      }
      const ok = verifyRazorpayPaymentSignature(
        input.providerOrderId,
        input.providerPaymentId,
        input.signature,
      );
      if (!ok) {
        throw new BadRequestError('Invalid Razorpay signature', undefined, 'INVALID_SIGNATURE');
      }
      reference = input.providerPaymentId;
      autoApproveValidated = true;
      nextStatus = 'paid';
    } else {
      // Yogi UPI (YouPI-PG) QR Scan + UTR submission -> enters pending_approval until validated by Admin or YouPI-PG webhook
      const utr = (input.upiUtrReference ?? '').trim().toUpperCase();
      if (!/^[A-Z0-9]{8,24}$/.test(utr)) {
        throw new BadRequestError(
          'Enter a valid 8–24 character alphanumeric UPI UTR reference number from your UPI app',
          undefined,
          'INVALID_UTR_FORMAT',
        );
      }
      if (state.usedUpiUtrReferences.has(utr)) {
        throw new ConflictError(
          `UPI UTR ${utr} has already been submitted on another payment order`,
          'DUPLICATE_UTR',
        );
      }
      state.usedUpiUtrReferences.add(utr);
      reference = utr;
      autoApproveValidated = false;
      nextStatus = 'authorized';
    }

    const updatedPayment: PaymentEntity = {
      ...payment,
      providerPaymentId: reference,
      status: nextStatus,
      metadata: {
        ...payment.metadata,
        validationMethod: input.paymentMethod,
        recipientUpiVpa:
          state.platformSettings.upiMerchantVpa || env.UPI_MERCHANT_VPA || 'sid08022022@okaxis',
        utrSubmittedAt: now,
        ...(nextStatus === 'authorized'
          ? {
              verificationSlaHours: 24,
              verificationMessage:
                'UTR submitted for bank verification. Tokens, subscription, or funds reflect within 24 hours after Admin confirms credit.',
            }
          : {}),
      },
      updatedAt: now,
    };
    state.payments.set(payment.id, updatedPayment);

    const subscription = await applyFulfillmentForPayment(state, updatedPayment, input.actorUserId, {
      paymentMethod: input.paymentMethod,
      paymentReference: reference,
      autoApproveValidated,
    });

    return { payment: updatedPayment, subscription };
  });
}

export async function adminApproveOrRejectPayment(input: {
  paymentId: string;
  adminUserId: string;
  decision: 'approve' | 'reject';
  reason: string;
}): Promise<{ payment: PaymentEntity }> {
  const initialPayment = db.state.payments.get(input.paymentId);
  if (!initialPayment) {
    throw new NotFoundError('Payment record not found');
  }
  const lockKeys = [
    `payment:${initialPayment.id}`,
    ...(initialPayment.businessId ? [`business-wallet:${initialPayment.businessId}`] : []),
    ...(initialPayment.purpose === 'campaign_funding'
      ? [`campaign:${initialPayment.referenceId}`]
      : []),
  ];

  return db.runInTransaction(lockKeys, async (state) => {
    const payment = state.payments.get(input.paymentId);
    if (!payment) {
      throw new NotFoundError('Payment record not found');
    }
    if (payment.status !== 'authorized') {
      throw new BadRequestError(`Payment is already in status '${payment.status}'`);
    }

    const pendingSub = [...state.businessSubscriptions.values()].find(
      (s) =>
        s.paymentId === payment.id &&
        (s.status === 'pending_approval' || s.status === 'pending_validation'),
    );
    if (pendingSub) {
      await adminApproveOrRejectSubscription({
        subscriptionId: pendingSub.id,
        adminUserId: input.adminUserId,
        decision: input.decision,
        reason: input.reason,
      });
      return { payment: state.payments.get(payment.id)! };
    }

    const now = new Date().toISOString();
    if (input.decision === 'reject') {
      const rejected: PaymentEntity = {
        ...payment,
        status: 'failed',
        metadata: {
          ...payment.metadata,
          rejectionReason: input.reason,
          rejectedByAdminId: input.adminUserId,
          rejectedAt: now,
        },
        updatedAt: now,
      };
      state.payments.set(payment.id, rejected);
      if (payment.purpose === 'business_wallet_topup') {
        createBusinessWalletTopupNotification(
          rejected,
          rejected.providerPaymentId,
          'rejected',
          input.reason,
        );
      } else {
        createNotification({
          userId: payment.userId,
          type: 'campaign_budget',
          title: `Payment Rejected (${rejected.invoiceNumber})`,
          message: input.reason,
          link: '/business/campaigns',
        });
      }
      recordAdminAuditLog({
        actorUserId: input.adminUserId,
        action: 'PAYMENT_REJECTED',
        targetType: 'payment',
        targetId: payment.id,
        reason: input.reason,
        beforeState: { status: payment.status },
        afterState: { status: 'failed' },
      });
      return { payment: rejected };
    }

    const paid: PaymentEntity = {
      ...payment,
      status: 'paid',
      metadata: {
        ...payment.metadata,
        validatedByAdminId: input.adminUserId,
        validatedAt: now,
        adminReason: input.reason,
      },
      updatedAt: now,
    };
    state.payments.set(payment.id, paid);

    await applyFulfillmentForPayment(state, paid, input.adminUserId, {
      paymentMethod: 'yogi_upi',
      paymentReference: paid.providerPaymentId ?? paid.invoiceNumber,
      autoApproveValidated: true,
    });

    recordAdminAuditLog({
      actorUserId: input.adminUserId,
      action: 'PAYMENT_APPROVED',
      targetType: 'payment',
      targetId: payment.id,
      reason: input.reason,
      beforeState: { status: payment.status },
      afterState: {
        status: 'paid',
        purpose: payment.purpose,
        amountPaise: payment.amountPaise,
      },
    });

    return { payment: paid };
  });
}

export async function processYoupiWebhook(input: {
  eventId: string;
  providerOrderId: string;
  utr: string;
  amountPaise: number;
  status: 'captured' | 'failed';
  rawBody: string;
  signatureHeader?: string;
}): Promise<{ duplicate: boolean; payment: PaymentEntity; subscriptionId: string | null }> {
  if (
    !env.YOUPI_WEBHOOK_SECRET ||
    !verifyYoupiWebhookSignature(input.rawBody, input.signatureHeader)
  ) {
    throw new BadRequestError(
      'Valid YouPI-PG webhook signature and YOUPI_WEBHOOK_SECRET are required',
      undefined,
      'INVALID_WEBHOOK_SIGNATURE',
    );
  }

  const initialPayment = [...db.state.payments.values()].find(
    (p) => p.providerOrderId === input.providerOrderId,
  );
  if (!initialPayment) {
    throw new NotFoundError('Payment order not found');
  }

  const lockKeys = [
    `webhook:youpi:${input.eventId}`,
    `order:${input.providerOrderId}`,
    ...(initialPayment.businessId ? [`business-wallet:${initialPayment.businessId}`] : []),
    ...(initialPayment.purpose === 'campaign_funding'
      ? [`campaign:${initialPayment.referenceId}`]
      : []),
  ];

  return db.runInTransaction(lockKeys, async (state) => {
    const payment = [...state.payments.values()].find(
      (p) => p.providerOrderId === input.providerOrderId,
    );
    if (!payment) {
      throw new NotFoundError('Payment order not found');
    }
    if (state.webhookIdempotencyKeys.has(`youpi:${input.eventId}`) || payment.status === 'paid') {
      return { duplicate: true, payment, subscriptionId: null };
    }
    if (input.amountPaise !== payment.amountPaise) {
      throw new BadRequestError('Webhook amount does not match payment order', undefined, 'PAYMENT_AMOUNT_MISMATCH');
    }

    const utr = input.utr.trim().toUpperCase();
    if (input.status === 'captured') {
      if (state.usedUpiUtrReferences.has(utr) && payment.providerPaymentId !== utr) {
        throw new ConflictError(
          `UPI UTR ${utr} has already been submitted on another payment order`,
          'DUPLICATE_UTR',
        );
      }
    }

    const now = new Date().toISOString();
    state.webhookIdempotencyKeys.add(`youpi:${input.eventId}`);

    if (input.status === 'failed') {
      const failedPay = { ...payment, status: 'failed' as const, updatedAt: now };
      state.payments.set(payment.id, failedPay);
      return { duplicate: false, payment: failedPay, subscriptionId: null };
    }

    state.usedUpiUtrReferences.add(utr);

    const paidPayment: PaymentEntity = {
      ...payment,
      providerPaymentId: utr,
      status: 'paid',
      metadata: { ...payment.metadata, verifiedVia: 'youpi_webhook', validatedAt: now },
      updatedAt: now,
    };
    state.payments.set(payment.id, paidPayment);

    const pendingSub = [...state.businessSubscriptions.values()].find(
      (s) =>
        s.paymentId === payment.id &&
        (s.status === 'pending_approval' || s.status === 'pending_validation'),
    );

    if (pendingSub) {
      const approved = await adminApproveOrRejectSubscription({
        subscriptionId: pendingSub.id,
        adminUserId: 'youpi_webhook',
        decision: 'approve',
        reason: `Auto-validated via Yogi UPI (YouPI-PG) webhook UTR ${utr}`,
      });
      return { duplicate: false, payment: paidPayment, subscriptionId: approved.id };
    }

    const sub = await applyFulfillmentForPayment(state, paidPayment, payment.userId, {
      paymentMethod: 'yogi_upi',
      paymentReference: utr,
      autoApproveValidated: true,
    });
    return { duplicate: false, payment: paidPayment, subscriptionId: sub?.id ?? null };
  });
}

export async function processPaymentWebhookOrVerify(input: {
  idempotencyKey: string;
  providerOrderId: string;
  providerPaymentId: string;
  signature?: string;
  eventStatus: 'captured' | 'failed';
  failureReason?: string;
  source: 'webhook' | 'sandbox_confirm';
}): Promise<{ duplicate: boolean; payment: PaymentEntity }> {
  return db.runInTransaction(
    [`webhook:${input.idempotencyKey}`, `order:${input.providerOrderId}`],
    async (state) => {
      const payment = [...state.payments.values()].find(
        (p) => p.providerOrderId === input.providerOrderId,
      );
      if (!payment) {
        throw new NotFoundError('Payment order not found');
      }

      if (state.webhookIdempotencyKeys.has(input.idempotencyKey)) {
        return { duplicate: true, payment };
      }

      if (payment.status === 'paid' || payment.status === 'simulated_paid') {
        state.webhookIdempotencyKeys.add(input.idempotencyKey);
        return { duplicate: true, payment };
      }

      const config = getPaymentProviderConfig();
      if (!config.isSimulated && input.source === 'sandbox_confirm') {
        throw new BadRequestError('Sandbox confirmation is disabled when live Razorpay is active');
      }
      if (!config.isSimulated && input.eventStatus === 'captured') {
        if (
          !input.signature ||
          !verifyRazorpayPaymentSignature(input.providerOrderId, input.providerPaymentId, input.signature)
        ) {
          throw new BadRequestError('Invalid Razorpay payment signature', undefined, 'INVALID_SIGNATURE');
        }
      }

      const now = new Date().toISOString();
      const nextStatus =
        input.eventStatus === 'failed'
          ? 'failed'
          : config.isSimulated
            ? 'simulated_paid'
            : 'paid';

      const updated: PaymentEntity = {
        ...payment,
        providerPaymentId: input.providerPaymentId,
        status: nextStatus,
        metadata: {
          ...payment.metadata,
          ...(input.failureReason ? { failureReason: input.failureReason } : {}),
          verifiedVia: input.source,
        },
        updatedAt: now,
      };

      state.payments.set(payment.id, updated);
      state.webhookIdempotencyKeys.add(input.idempotencyKey);

      if (nextStatus === 'paid' || nextStatus === 'simulated_paid') {
        await applyFulfillmentForPayment(state, updated, payment.userId, {
          paymentMethod: config.isSimulated ? 'sandbox' : 'razorpay',
          paymentReference: input.providerPaymentId,
          autoApproveValidated: true,
        });
      }

      return { duplicate: false, payment: updated };
    },
  );
}

export function listActorPayments(actorUserId: string, actorRole: string, businessId?: string): PaymentEntity[] {
  const business = businessId
    ? assertBusinessOwnership(businessId, actorUserId, actorRole)
    : getBusinessByOwnerId(actorUserId);

  return [...db.state.payments.values()]
    .filter((p) => (business ? p.businessId === business.id || p.userId === actorUserId : p.userId === actorUserId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
