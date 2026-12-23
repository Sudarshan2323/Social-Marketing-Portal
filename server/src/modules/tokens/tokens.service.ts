import { BadRequestError, ForbiddenError, NotFoundError } from '../../shared/errors.js';
import type { TokenTransactionEntity } from '../../shared/types.js';
import { db, newId } from '../../store/memoryStore.js';
import { assertBusinessOwnership, getBusinessByOwnerId } from '../businesses/businesses.service.js';
import { createNotification } from '../notifications/notifications.service.js';

function resolveTokenTarget(
  actorUserId: string,
  actorRole: string,
  requestedBusinessId?: string | null,
): { userId: string; businessId: string | null; lockKey: string } {
  if (requestedBusinessId) {
    const biz = assertBusinessOwnership(requestedBusinessId, actorUserId, actorRole);
    return { userId: biz.ownerUserId, businessId: biz.id, lockKey: `token:biz:${biz.id}` };
  }
  if (actorRole === 'business') {
    const ownedBiz = getBusinessByOwnerId(actorUserId);
    if (ownedBiz) {
      return { userId: ownedBiz.ownerUserId, businessId: ownedBiz.id, lockKey: `token:biz:${ownedBiz.id}` };
    }
  }
  const user = db.state.users.get(actorUserId);
  if (!user) {
    throw new NotFoundError('User account not found');
  }
  return { userId: user.id, businessId: null, lockKey: `token:usr:${user.id}` };
}

export function getTokenBalanceForActor(actorUserId: string, actorRole: string, businessId?: string | null): number {
  const target = resolveTokenTarget(actorUserId, actorRole, businessId);
  if (target.businessId) {
    return db.state.businesses.get(target.businessId)?.tokenBalance ?? 0;
  }
  return db.state.users.get(target.userId)?.tokenBalance ?? 0;
}

export function listTokenTransactions(
  actorUserId: string,
  actorRole: string,
  businessId?: string | null,
): { businessId: string | null; tokenBalance: number; transactions: TokenTransactionEntity[] } {
  if (businessId) {
    assertBusinessOwnership(businessId, actorUserId, actorRole);
    const biz = db.state.businesses.get(businessId)!;
    return {
      businessId: biz.id,
      tokenBalance: biz.tokenBalance,
      transactions: db.state.tokenTransactions
        .filter((t) => t.businessId === biz.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    };
  }

  const target = resolveTokenTarget(actorUserId, actorRole, null);
  if (target.businessId) {
    const biz = db.state.businesses.get(target.businessId)!;
    return {
      businessId: biz.id,
      tokenBalance: biz.tokenBalance,
      transactions: db.state.tokenTransactions
        .filter((t) => t.businessId === biz.id || t.userId === target.userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    };
  }

  const user = db.state.users.get(target.userId)!;
  return {
    businessId: null,
    tokenBalance: user.tokenBalance,
    transactions: db.state.tokenTransactions
      .filter((t) => t.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}

export async function creditTokensAtomic(input: {
  businessId?: string | null;
  userId?: string;
  actorUserId: string;
  amount: number;
  type: 'credit_subscription' | 'credit_topup' | 'admin_adjustment';
  referenceType: TokenTransactionEntity['referenceType'];
  referenceId: string;
  reason: string;
}): Promise<{ newBalance: number; transaction: TokenTransactionEntity }> {
  if (!Number.isInteger(input.amount) || input.amount === 0) {
    throw new BadRequestError('Token adjustment amount must be a non-zero integer');
  }

  const lockKey = input.businessId
    ? `token:biz:${input.businessId}`
    : `token:usr:${input.userId ?? input.actorUserId}`;

  return db.runInTransaction([lockKey], (state) => {
    const now = new Date().toISOString();

    if (input.businessId) {
      const business = state.businesses.get(input.businessId);
      if (!business) {
        throw new NotFoundError('Business not found');
      }
      const nextBalance = business.tokenBalance + input.amount;
      if (nextBalance < 0) {
        throw new BadRequestError('Token balance cannot become negative');
      }
      state.businesses.set(business.id, {
        ...business,
        tokenBalance: nextBalance,
        updatedAt: now,
      });
      const owner = state.users.get(business.ownerUserId);
      if (owner) {
        state.users.set(owner.id, { ...owner, tokenBalance: nextBalance, updatedAt: now });
      }
      const tx: TokenTransactionEntity = {
        id: newId('ttx'),
        businessId: business.id,
        userId: business.ownerUserId,
        type: input.type,
        amount: input.amount,
        balanceAfter: nextBalance,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        reason: input.reason,
        actorUserId: input.actorUserId,
        createdAt: now,
      };
      state.tokenTransactions.unshift(tx);
      return { newBalance: nextBalance, transaction: tx };
    }

    const userId = input.userId ?? input.actorUserId;
    const user = state.users.get(userId);
    if (!user) {
      throw new NotFoundError('User account not found');
    }
    const nextBalance = user.tokenBalance + input.amount;
    if (nextBalance < 0) {
      throw new BadRequestError('Token balance cannot become negative');
    }
    state.users.set(user.id, {
      ...user,
      tokenBalance: nextBalance,
      updatedAt: now,
    });
    const tx: TokenTransactionEntity = {
      id: newId('ttx'),
      businessId: null,
      userId: user.id,
      type: input.type,
      amount: input.amount,
      balanceAfter: nextBalance,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      reason: input.reason,
      actorUserId: input.actorUserId,
      createdAt: now,
    };
    state.tokenTransactions.unshift(tx);
    return { newBalance: nextBalance, transaction: tx };
  });
}

export async function reserveTokensAtomic(input: {
  businessId?: string | null;
  userId: string;
  actorUserId: string;
  cost: number;
  referenceId: string;
  reason: string;
}): Promise<{ balanceAfter: number; reservationTx: TokenTransactionEntity }> {
  if (!Number.isInteger(input.cost) || input.cost <= 0) {
    throw new BadRequestError('Token cost must be a positive integer');
  }

  const lockKey = input.businessId ? `token:biz:${input.businessId}` : `token:usr:${input.userId}`;

  return db.runInTransaction([lockKey], (state) => {
    const now = new Date().toISOString();

    if (input.businessId) {
      const business = state.businesses.get(input.businessId);
      if (!business) throw new NotFoundError('Business not found');
      if (business.tokenBalance < input.cost) {
        throw new BadRequestError(
          `Insufficient AI tokens: required ${input.cost}, available ${business.tokenBalance}`,
          { required: input.cost, available: business.tokenBalance },
          'INSUFFICIENT_TOKENS',
        );
      }
      const nextBalance = business.tokenBalance - input.cost;
      state.businesses.set(business.id, { ...business, tokenBalance: nextBalance, updatedAt: now });
      const owner = state.users.get(business.ownerUserId);
      if (owner) {
        state.users.set(owner.id, { ...owner, tokenBalance: nextBalance, updatedAt: now });
      }
      const tx: TokenTransactionEntity = {
        id: newId('ttx'),
        businessId: business.id,
        userId: business.ownerUserId,
        type: 'reserve',
        amount: -input.cost,
        balanceAfter: nextBalance,
        referenceType: 'creative',
        referenceId: input.referenceId,
        reason: input.reason,
        actorUserId: input.actorUserId,
        createdAt: now,
      };
      state.tokenTransactions.unshift(tx);
      if (nextBalance < 25) {
        createNotification({
          userId: business.ownerUserId,
          type: 'low_tokens',
          title: 'Low AI Token Balance',
          message: `You have ${nextBalance} AI token(s) remaining. Top up ₹1 = 1 Token to generate more Nano Banana 3 creations.`,
          link: '/billing',
        });
      }
      return { balanceAfter: nextBalance, reservationTx: tx };
    }

    const user = state.users.get(input.userId);
    if (!user) throw new NotFoundError('User not found');
    if (user.tokenBalance < input.cost) {
      throw new BadRequestError(
        `Insufficient AI tokens: required ${input.cost}, available ${user.tokenBalance}`,
        { required: input.cost, available: user.tokenBalance },
        'INSUFFICIENT_TOKENS',
      );
    }
    const nextBalance = user.tokenBalance - input.cost;
    state.users.set(user.id, { ...user, tokenBalance: nextBalance, updatedAt: now });
    const tx: TokenTransactionEntity = {
      id: newId('ttx'),
      businessId: null,
      userId: user.id,
      type: 'reserve',
      amount: -input.cost,
      balanceAfter: nextBalance,
      referenceType: 'creative',
      referenceId: input.referenceId,
      reason: input.reason,
      actorUserId: input.actorUserId,
      createdAt: now,
    };
    state.tokenTransactions.unshift(tx);
    if (nextBalance < 25) {
      createNotification({
        userId: user.id,
        type: 'low_tokens',
        title: 'Low AI Token Balance',
        message: `You have ${nextBalance} AI token(s) remaining. Top up ₹1 = 1 Token to keep creating.`,
        link: '/billing',
      });
    }
    return { balanceAfter: nextBalance, reservationTx: tx };
  });
}

export async function confirmTokenReservation(input: {
  businessId?: string | null;
  userId: string;
  actorUserId: string;
  cost: number;
  referenceId: string;
  reason: string;
}): Promise<TokenTransactionEntity> {
  const lockKey = input.businessId ? `token:biz:${input.businessId}` : `token:usr:${input.userId}`;
  return db.runInTransaction([lockKey], (state) => {
    let balanceAfter = 0;
    if (input.businessId) {
      const biz = state.businesses.get(input.businessId);
      if (!biz) throw new NotFoundError('Business not found');
      balanceAfter = biz.tokenBalance;
    } else {
      const user = state.users.get(input.userId);
      if (!user) throw new NotFoundError('User not found');
      balanceAfter = user.tokenBalance;
    }
    const tx: TokenTransactionEntity = {
      id: newId('ttx'),
      businessId: input.businessId ?? null,
      userId: input.userId,
      type: 'debit_confirm',
      amount: 0,
      balanceAfter,
      referenceType: 'creative',
      referenceId: input.referenceId,
      reason: `${input.reason} (${input.cost} token(s) confirmed)`,
      actorUserId: input.actorUserId,
      createdAt: new Date().toISOString(),
    };
    state.tokenTransactions.unshift(tx);
    return tx;
  });
}

export async function releaseReservedTokens(input: {
  businessId?: string | null;
  userId: string;
  actorUserId: string;
  cost: number;
  referenceId: string;
  reason: string;
}): Promise<{ newBalance: number; releaseTx: TokenTransactionEntity }> {
  const lockKey = input.businessId ? `token:biz:${input.businessId}` : `token:usr:${input.userId}`;
  return db.runInTransaction([lockKey], (state) => {
    const now = new Date().toISOString();

    if (input.businessId) {
      const business = state.businesses.get(input.businessId);
      if (!business) throw new NotFoundError('Business not found');
      const nextBalance = business.tokenBalance + input.cost;
      state.businesses.set(business.id, { ...business, tokenBalance: nextBalance, updatedAt: now });
      const owner = state.users.get(business.ownerUserId);
      if (owner) {
        state.users.set(owner.id, { ...owner, tokenBalance: nextBalance, updatedAt: now });
      }
      const tx: TokenTransactionEntity = {
        id: newId('ttx'),
        businessId: business.id,
        userId: business.ownerUserId,
        type: 'release_refund',
        amount: input.cost,
        balanceAfter: nextBalance,
        referenceType: 'creative',
        referenceId: input.referenceId,
        reason: input.reason,
        actorUserId: input.actorUserId,
        createdAt: now,
      };
      state.tokenTransactions.unshift(tx);
      return { newBalance: nextBalance, releaseTx: tx };
    }

    const user = state.users.get(input.userId);
    if (!user) throw new NotFoundError('User not found');
    const nextBalance = user.tokenBalance + input.cost;
    state.users.set(user.id, { ...user, tokenBalance: nextBalance, updatedAt: now });
    const tx: TokenTransactionEntity = {
      id: newId('ttx'),
      businessId: null,
      userId: user.id,
      type: 'release_refund',
      amount: input.cost,
      balanceAfter: nextBalance,
      referenceType: 'creative',
      referenceId: input.referenceId,
      reason: input.reason,
      actorUserId: input.actorUserId,
      createdAt: now,
    };
    state.tokenTransactions.unshift(tx);
    return { newBalance: nextBalance, releaseTx: tx };
  });
}

export function assertCanReadTokenHistory(
  actorUserId: string,
  actorRole: string,
  businessId?: string,
) {
  if (businessId) {
    const biz = db.state.businesses.get(businessId);
    if (!biz) throw new NotFoundError('Business not found');
    if (actorRole !== 'admin' && biz.ownerUserId !== actorUserId) {
      throw new ForbiddenError('Forbidden');
    }
  }
}
