import type { CampaignAllocationBreakdown } from './types.js';
import { BadRequestError } from './errors.js';

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees) || rupees < 0) {
    throw new BadRequestError('Invalid rupee amount');
  }
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  return Math.round(paise) / 100;
}

export function formatINR(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function assertIntegerPaise(amountPaise: number, fieldName = 'amountPaise'): number {
  if (!Number.isInteger(amountPaise) || amountPaise < 0) {
    throw new BadRequestError(`${fieldName} must be a non-negative integer in paise`);
  }
  return amountPaise;
}

export function calculateCampaignAllocation(
  totalBudgetPaise: number,
  percents: {
    rewardPoolPercent: number;
    platformFeePercent: number;
    aiOperationsPercent: number;
  },
): CampaignAllocationBreakdown {
  assertIntegerPaise(totalBudgetPaise, 'budgetPaise');
  const sum = percents.rewardPoolPercent + percents.platformFeePercent + percents.aiOperationsPercent;
  if (sum !== 100) {
    throw new BadRequestError('Campaign allocation percentages must sum to 100');
  }

  const rewardPoolPaise = Math.floor((totalBudgetPaise * percents.rewardPoolPercent) / 100);
  const platformFeePaise = Math.floor((totalBudgetPaise * percents.platformFeePercent) / 100);
  // Remainder paise stays cleanly accounted inside aiOperationsPaise so total matches exactly
  const aiOperationsPaise = totalBudgetPaise - rewardPoolPaise - platformFeePaise;

  return {
    totalFundedPaise: totalBudgetPaise,
    rewardPoolPaise,
    platformFeePaise,
    aiOperationsPaise,
  };
}

export function calculateWholeMilestones(count: number, milestoneSize: number): number {
  if (milestoneSize <= 0 || count <= 0) return 0;
  return Math.floor(count / milestoneSize);
}
