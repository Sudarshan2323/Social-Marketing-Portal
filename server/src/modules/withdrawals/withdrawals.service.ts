import { env } from '../../config/env.js';
import { BadRequestError, NotFoundError } from '../../shared/errors.js';
import { assertIntegerPaise } from '../../shared/currency.js';
import type { WithdrawalEntity } from '../../shared/types.js';
import { db, newId } from '../../store/memoryStore.js';
import { recordAdminAuditLog } from '../admin/audit.service.js';
import { createNotification } from '../notifications/notifications.service.js';
import { recomputeWalletFromRewards } from '../rewards/rewards.service.js';

export async function requestWithdrawal(input: {
  userId: string;
  amountPaise: number;
  payoutMethodId: string;
  idempotencyKey?: string;
}): Promise<WithdrawalEntity> {
  assertIntegerPaise(input.amountPaise, 'amountPaise');

  return db.runInTransaction([`wallet:${input.userId}`], (state) => {
    const user = state.users.get(input.userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    const idempotencyKey = input.idempotencyKey ?? newId('wdridem');
    if (state.withdrawalIdempotencyKeys.has(idempotencyKey)) {
      const existing = [...state.withdrawals.values()].find(
        (w) => w.idempotencyKey === idempotencyKey && w.userId === input.userId,
      );
      if (existing) return existing;
    }

    const settings = state.platformSettings;
    if (input.amountPaise < settings.minWithdrawalPaise) {
      throw new BadRequestError(
        `Minimum withdrawal amount is ₹${(settings.minWithdrawalPaise / 100).toFixed(2)}`,
        undefined,
        'BELOW_MINIMUM_WITHDRAWAL',
      );
    }

    const wallet = recomputeWalletFromRewards(state, input.userId);
    const payoutMethod = wallet.payoutMethods.find((m) => m.id === input.payoutMethodId);
    if (!payoutMethod) {
      throw new BadRequestError('Select a valid saved UPI or bank payout method');
    }

    if (wallet.availablePaise < input.amountPaise) {
      throw new BadRequestError(
        `Insufficient available balance. Available: ₹${(wallet.availablePaise / 100).toFixed(2)} (pending rewards cannot be withdrawn)`,
        { availablePaise: wallet.availablePaise, pendingReviewPaise: wallet.pendingReviewPaise },
        'INSUFFICIENT_AVAILABLE_BALANCE',
      );
    }

    const now = new Date().toISOString();
    const isLivePayoutProvider =
      env.PAYMENT_PROVIDER === 'razorpay' && Boolean(env.RAZORPAY_KEY_ID) && Boolean(env.RAZORPAY_KEY_SECRET);

    const withdrawal: WithdrawalEntity = {
      id: newId('wdr'),
      userId: input.userId,
      amountPaise: input.amountPaise,
      payoutMethodId: payoutMethod.id,
      payoutMaskedLabel: payoutMethod.maskedLabel,
      status: 'requested',
      idempotencyKey,
      payoutReference: null,
      providerMode: isLivePayoutProvider ? 'razorpay' : 'sandbox',
      failureOrRejectReason: null,
      reviewedByAdminId: null,
      statusHistory: [
        {
          status: 'requested',
          actorUserId: input.userId,
          note: 'Withdrawal requested by user; funds reserved from available balance.',
          at: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    state.withdrawals.set(withdrawal.id, withdrawal);
    state.withdrawalIdempotencyKeys.add(idempotencyKey);
    recomputeWalletFromRewards(state, input.userId);

    createNotification({
      userId: input.userId,
      type: 'withdrawal_status',
      title: 'Withdrawal Request Submitted',
      message: `₹${(input.amountPaise / 100).toFixed(2)} reserved for payout to ${payoutMethod.maskedLabel}.`,
      link: '/wallet',
    });

    return withdrawal;
  });
}

export function listMyWithdrawals(userId: string): WithdrawalEntity[] {
  return [...db.state.withdrawals.values()]
    .filter((w) => w.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function adminProcessWithdrawal(input: {
  withdrawalId: string;
  adminUserId: string;
  action: 'approve' | 'mark_paid' | 'reject' | 'fail';
  reason: string;
  payoutReference?: string;
}): Promise<WithdrawalEntity> {
  const initial = db.state.withdrawals.get(input.withdrawalId);
  if (!initial) {
    throw new NotFoundError('Withdrawal request not found');
  }

  return db.runInTransaction([`withdrawal:${input.withdrawalId}`, `wallet:${initial.userId}`], async (state) => {
    const existing = state.withdrawals.get(input.withdrawalId);
    if (!existing) {
      throw new NotFoundError('Withdrawal request not found');
    }

    // Also acquire wallet lock by running inside nested wallet transaction key if needed — or we execute state update safely
    if (['paid', 'simulated_paid', 'rejected', 'failed'].includes(existing.status)) {
      throw new BadRequestError(`Withdrawal is already finalized in status '${existing.status}'`);
    }

    const now = new Date().toISOString();
    const prevStatus = existing.status;
    let nextStatus = existing.status;
    let payoutReference = existing.payoutReference;
    let failureOrRejectReason = existing.failureOrRejectReason;

    if (input.action === 'approve') {
      if (existing.status !== 'requested') {
        throw new BadRequestError('Only requested withdrawals can be approved');
      }
      nextStatus = 'approved';
    } else if (input.action === 'mark_paid') {
      if (existing.status !== 'requested' && existing.status !== 'approved' && existing.status !== 'processing') {
        throw new BadRequestError('Withdrawal must be requested or approved before marking paid');
      }
      // Never fake a live 'paid' status in sandbox/demo mode unless explicit manual reconciliation reference is supplied or live provider
      nextStatus =
        existing.providerMode === 'razorpay' || Boolean(input.payoutReference?.startsWith('UTR-'))
          ? 'paid'
          : 'simulated_paid';
      payoutReference = input.payoutReference ?? `SIM-PAYOUT-${existing.id.slice(-8).toUpperCase()}`;
    } else if (input.action === 'reject') {
      nextStatus = 'rejected';
      failureOrRejectReason = input.reason;
    } else if (input.action === 'fail') {
      nextStatus = 'failed';
      failureOrRejectReason = input.reason;
    }

    const updated: WithdrawalEntity = {
      ...existing,
      status: nextStatus,
      payoutReference,
      failureOrRejectReason,
      reviewedByAdminId: input.adminUserId,
      statusHistory: [
        ...existing.statusHistory,
        {
          status: nextStatus,
          actorUserId: input.adminUserId,
          note: input.reason,
          at: now,
        },
      ],
      updatedAt: now,
    };

    state.withdrawals.set(existing.id, updated);
    recomputeWalletFromRewards(state, existing.userId);

    createNotification({
      userId: existing.userId,
      type: 'withdrawal_status',
      title: `Withdrawal ${nextStatus.replace('_', ' ').toUpperCase()}`,
      message:
        nextStatus === 'rejected' || nextStatus === 'failed'
          ? `₹${(existing.amountPaise / 100).toFixed(2)} returned to your available balance: ${input.reason}`
          : `₹${(existing.amountPaise / 100).toFixed(2)} status updated to ${nextStatus} (${payoutReference ?? 'pending'}).`,
      link: '/wallet',
    });

    recordAdminAuditLog({
      actorUserId: input.adminUserId,
      action: `WITHDRAWAL_${nextStatus.toUpperCase()}`,
      targetType: 'withdrawal',
      targetId: existing.id,
      reason: input.reason,
      beforeState: { status: prevStatus },
      afterState: { status: nextStatus, payoutReference },
    });

    return updated;
  });
}
