import { BadRequestError } from '../../shared/errors.js';
import type { PayoutMethod } from '../../shared/types.js';
import { db, newId } from '../../store/memoryStore.js';
import { ensureUserWallet } from '../auth/auth.service.js';
import { listMyRewards, recomputeWalletFromRewards } from '../rewards/rewards.service.js';

export function getWalletOverview(userId: string) {
  const wallet = recomputeWalletFromRewards(db.state, userId);
  const transactions = listMyRewards(userId);
  const withdrawals = [...db.state.withdrawals.values()]
    .filter((w) => w.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    wallet,
    minWithdrawalPaise: db.state.platformSettings.minWithdrawalPaise,
    transactions,
    withdrawals,
  };
}

function maskUpiHandle(upi: string): string {
  const [userPart = '', bankPart = ''] = upi.split('@');
  const visible = userPart.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(3, userPart.length - 2))}@${bankPart}`;
}

export function addPayoutMethod(
  userId: string,
  input:
    | { type: 'upi'; accountHolderName: string; upiHandle: string }
    | { type: 'bank'; accountHolderName: string; accountNumber: string; ifscCode: string },
): PayoutMethod[] {
  const wallet = ensureUserWallet(userId);
  if (wallet.payoutMethods.length >= 4) {
    throw new BadRequestError('Maximum 4 payout methods can be saved');
  }

  let method: PayoutMethod;
  if (input.type === 'upi') {
    if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/.test(input.upiHandle.trim())) {
      throw new BadRequestError('Enter a valid UPI ID (e.g. name@okaxis)');
    }
    const masked = maskUpiHandle(input.upiHandle.trim());
    method = {
      id: newId('pm'),
      type: 'upi',
      accountHolderName: input.accountHolderName.trim(),
      upiHandleMasked: masked,
      maskedLabel: `UPI (${masked})`,
      isDefault: wallet.payoutMethods.length === 0,
      verified: true,
    };
  } else {
    const digits = input.accountNumber.replace(/\s+/g, '');
    if (!/^\d{9,18}$/.test(digits)) {
      throw new BadRequestError('Bank account number must be 9 to 18 digits');
    }
    const ifsc = input.ifscCode.trim().toUpperCase();
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
      throw new BadRequestError('Enter a valid 11-character IFSC code');
    }
    const last4 = digits.slice(-4);
    method = {
      id: newId('pm'),
      type: 'bank',
      accountHolderName: input.accountHolderName.trim(),
      bankLast4: last4,
      ifscCode: ifsc,
      maskedLabel: `Bank ****${last4} (${ifsc})`,
      isDefault: wallet.payoutMethods.length === 0,
      verified: true,
    };
  }

  // Only masked identifiers are stored; raw account numbers / full UPI handles are never stored unnecessarily
  wallet.payoutMethods = [...wallet.payoutMethods, method];
  wallet.updatedAt = new Date().toISOString();
  db.state.userWallets.set(userId, wallet);
  return wallet.payoutMethods;
}
