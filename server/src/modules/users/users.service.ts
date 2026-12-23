import type { BusinessEntity, UserEntity } from '../../shared/types.js';
import { ForbiddenError, NotFoundError } from '../../shared/errors.js';
import { db } from '../../store/memoryStore.js';
import { createOrUpdateBusinessProfile, getBusinessByOwnerId } from '../businesses/businesses.service.js';
import { resolvePreferredLocation } from '../locations/locations.service.js';
import { getActiveEligibleBusinessSubscription } from '../subscriptions/subscriptions.service.js';

export type SafeUser = Omit<UserEntity, 'passwordHash'>;

export function toSafeUser(user: UserEntity): SafeUser {
  const { passwordHash: _passwordHash, ...safe } = user;
  return safe;
}

export function getUserProfile(userId: string): SafeUser {
  const user = db.state.users.get(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }
  return toSafeUser(user);
}

export function updateUserProfile(
  userId: string,
  patch: {
    name?: string;
    phone?: string;
    bio?: string;
    avatarUrl?: string | null;
    consentMarketing?: boolean;
    preferredLocation?: {
      countryId?: string;
      stateId?: string | null;
      districtId?: string | null;
      cityId?: string | null;
    };
  },
): SafeUser {
  const user = db.state.users.get(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }

  const nextLocation = patch.preferredLocation
    ? resolvePreferredLocation(patch.preferredLocation)
    : user.preferredLocation;

  const phoneChanged = patch.phone !== undefined && patch.phone !== user.phone;

  const updated: UserEntity = {
    ...user,
    ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
    ...(patch.phone !== undefined ? { phone: patch.phone.trim() } : {}),
    ...(phoneChanged ? { phoneVerified: false } : {}),
    ...(patch.bio !== undefined ? { bio: patch.bio.trim() } : {}),
    ...(patch.avatarUrl !== undefined ? { avatarUrl: patch.avatarUrl } : {}),
    ...(patch.consentMarketing !== undefined ? { consentMarketing: patch.consentMarketing } : {}),
    preferredLocation: nextLocation,
    updatedAt: new Date().toISOString(),
  };

  db.state.users.set(userId, updated);
  return toSafeUser(updated);
}

export function exportUserData(userId: string) {
  const user = getUserProfile(userId);
  const wallet = db.state.userWallets.get(userId) ?? null;
  const shareLinks = [...db.state.shareLinks.values()].filter((s) => s.sharerUserId === userId);
  const rewardTransactions = [...db.state.rewardTransactions.values()].filter((r) => r.userId === userId);
  const withdrawals = [...db.state.withdrawals.values()].filter((w) => w.userId === userId);
  const notifications = [...db.state.notifications.values()].filter((n) => n.userId === userId);

  return {
    exportedAt: new Date().toISOString(),
    user,
    wallet,
    shareLinks,
    rewardTransactions,
    withdrawals,
    notifications,
  };
}

export function deactivateUserAccount(userId: string): { status: 'suspended'; message: string } {
  const user = db.state.users.get(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }
  const updated: UserEntity = {
    ...user,
    status: 'suspended',
    updatedAt: new Date().toISOString(),
  };
  db.state.users.set(userId, updated);

  for (const [tokenHash, record] of db.state.refreshTokens.entries()) {
    if (record.userId === userId && !record.revokedAt) {
      db.state.refreshTokens.set(tokenHash, {
        ...record,
        revokedAt: new Date().toISOString(),
      });
    }
  }

  return {
    status: 'suspended',
    message: 'Your account has been deactivated and active sessions revoked.',
  };
}

export function startPublicToBusinessUpgrade(
  userId: string,
  input: {
    name: string;
    categoryId: string;
    description?: string;
    logoUrl?: string | null;
    contactEmail: string;
    contactPhone: string;
    websiteUrl?: string;
    addressLine: string;
    location?: {
      countryId?: string;
      stateId?: string | null;
      districtId?: string | null;
      cityId?: string | null;
    };
    serviceLocationIds?: string[];
  },
): { user: SafeUser; business: BusinessEntity; publishingEnabled: boolean } {
  const user = db.state.users.get(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }
  if (user.role === 'admin') {
    throw new ForbiddenError('Admin accounts cannot convert into business publishing accounts');
  }

  // Reuses existing user identity (ID, wallet, referrals, history) without duplicating user records.
  const business = createOrUpdateBusinessProfile(user.id, input);
  const activeSub = getActiveEligibleBusinessSubscription(user.id, business.id);

  let latestUser = user;
  if (activeSub && user.role === 'public') {
    latestUser = {
      ...user,
      role: 'business',
      signupSource: 'business_upgrade',
      activeSubscriptionId: activeSub.id,
      updatedAt: new Date().toISOString(),
    };
    db.state.users.set(user.id, latestUser);
    db.state.businesses.set(business.id, {
      ...business,
      activeSubscriptionId: activeSub.id,
      updatedAt: latestUser.updatedAt,
    });
  }

  return {
    user: toSafeUser(latestUser),
    business: getBusinessByOwnerId(user.id) ?? business,
    publishingEnabled: latestUser.role === 'business' && Boolean(activeSub),
  };
}

export interface PublicAccountSummary {
  id: string;
  handle: string;
  name: string;
  role: 'public' | 'business';
  avatarUrl: string | null;
  bio: string;
  locationLabel: string;
  businessName: string | null;
  categoryName: string | null;
  verificationStatus: string | null;
  postsCount: number;
}

function getPublishedPostsForAccount(userId: string) {
  const nowMs = Date.now();
  return [...db.state.posts.values()]
    .filter((post) => {
      if (post.authorUserId !== userId) return false;
      if (!post.isPublished) return false;
      if (post.moderationStatus === 'hidden' || post.moderationStatus === 'removed') return false;
      if (post.campaignId) {
        const cmp = db.state.campaigns.get(post.campaignId);
        if (cmp && (cmp.status !== 'active' || new Date(cmp.endsAt).getTime() < nowMs)) return false;
      }
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function toPublicAccountSummary(user: UserEntity): PublicAccountSummary {
  const business = getBusinessByOwnerId(user.id);
  const posts = getPublishedPostsForAccount(user.id);
  return {
    id: user.id,
    handle: user.handle,
    name: user.name.replace(/\s*\(Demo.*?\)\s*/gi, '').trim(),
    role: user.role === 'business' ? 'business' : 'public',
    avatarUrl: user.avatarUrl,
    bio: user.bio || business?.description || '',
    locationLabel: user.preferredLocation.label.split(',')[0]?.trim() || user.preferredLocation.label,
    businessName: business ? business.name.replace(/\s*\(Demo.*?\)\s*/gi, '').trim() : null,
    categoryName: business?.categoryName ?? null,
    verificationStatus: business?.verificationStatus ?? null,
    postsCount: posts.length,
  };
}

export function searchPublicAccounts(query?: string): PublicAccountSummary[] {
  const q = query?.trim().toLowerCase().replace(/^@+/, '') ?? '';
  const users = [...db.state.users.values()].filter(
    (u) => (u.role === 'public' || u.role === 'business') && u.status === 'active',
  );

  return users
    .map((u) => toPublicAccountSummary(u))
    .filter((acct) => {
      if (!q) return true;
      const haystack = [
        acct.handle,
        acct.name,
        acct.businessName ?? '',
        acct.categoryName ?? '',
        acct.locationLabel,
        acct.role,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    })
    .sort((a, b) => b.postsCount - a.postsCount || a.handle.localeCompare(b.handle));
}

export function getPublicAccountByHandle(handleParam: string) {
  const normalized = handleParam.trim().toLowerCase().replace(/^@+/, '');
  const user = [...db.state.users.values()].find(
    (u) =>
      u.handle.toLowerCase() === normalized &&
      (u.role === 'public' || u.role === 'business') &&
      u.status === 'active',
  );
  if (!user) {
    throw new NotFoundError('Account not found');
  }

  const account = toPublicAccountSummary(user);
  const posts = getPublishedPostsForAccount(user.id).map((post) => ({
    id: post.id,
    slug: post.slug,
    campaignId: post.campaignId,
    title: post.title,
    caption: post.caption,
    mediaUrl: post.mediaUrl,
    mediaType: post.mediaType,
    category: post.category,
    occasionName: post.occasionName,
    rewardEnabled: post.rewardEnabled,
    likesCount: post.likesCount,
    commentsCount: post.commentsCount,
    qualifiedViewsCount: post.qualifiedViewsCount,
    sharesCount: post.sharesCount,
    createdAt: post.createdAt,
  }));

  return {
    account,
    stats: {
      postsCount: posts.length,
      totalLikes: posts.reduce((acc, p) => acc + p.likesCount, 0),
      totalViews: posts.reduce((acc, p) => acc + p.qualifiedViewsCount, 0),
    },
    posts,
  };
}
