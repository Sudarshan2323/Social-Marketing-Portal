import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../shared/errors.js';
import type { UserEntity, UserWalletEntity } from '../../shared/types.js';
import { createOpaqueReferralCode, db, hashSecret, newId } from '../../store/memoryStore.js';
import { resolvePreferredLocation } from '../locations/locations.service.js';
import { createNotification } from '../notifications/notifications.service.js';
import { toSafeUser, type SafeUser } from '../users/users.service.js';

const BCRYPT_ROUNDS = env.NODE_ENV === 'production' ? 12 : 8;

export interface AuthSessionTokens {
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
  user: SafeUser;
}

function signAccessToken(user: UserEntity): string {
  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign({ sub: user.id, role: user.role, type: 'access' }, env.JWT_ACCESS_SECRET, options);
}

function issueRefreshAndCsrf(user: UserEntity): { refreshToken: string; csrfToken: string } {
  const refreshToken = crypto.randomBytes(40).toString('base64url');
  const csrfToken = crypto.randomBytes(24).toString('base64url');
  const tokenHash = hashSecret(refreshToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  db.state.refreshTokens.set(tokenHash, {
    tokenHash,
    userId: user.id,
    expiresAt: expiresAt.toISOString(),
    revokedAt: null,
    createdAt: now.toISOString(),
  });

  return { refreshToken, csrfToken };
}

export function ensureUserWallet(userId: string): UserWalletEntity {
  const existing = db.state.userWallets.get(userId);
  if (existing) return existing;

  const wallet: UserWalletEntity = {
    userId,
    estimatedPaise: 0,
    pendingReviewPaise: 0,
    approvedPaise: 0,
    availablePaise: 0,
    reservedForWithdrawalPaise: 0,
    withdrawnTotalPaise: 0,
    rejectedOrReversedPaise: 0,
    payoutMethods: [],
    updatedAt: new Date().toISOString(),
  };
  db.state.userWallets.set(userId, wallet);
  return wallet;
}

export function bindReferralVisitsOnAuth(userId: string, visitorSessionId?: string, shareCode?: string) {
  const nowIso = new Date().toISOString();

  if (shareCode) {
    const shareLink = [...db.state.shareLinks.values()].find((s) => s.code === shareCode);
    if (shareLink && shareLink.status === 'active' && shareLink.expiresAt > nowIso && shareLink.sharerUserId !== userId) {
      const existingAttribution = [...db.state.referralAttributions.values()].find(
        (a) => a.campaignId === shareLink.campaignId && a.attributedUserId === userId,
      );
      if (!existingAttribution) {
        const attrId = newId('attr');
        db.state.referralAttributions.set(attrId, {
          id: attrId,
          shareLinkId: shareLink.id,
          shareCode: shareLink.code,
          referralCode: shareLink.referralCode,
          campaignId: shareLink.campaignId,
          postId: shareLink.postId,
          sharerUserId: shareLink.sharerUserId,
          visitorSessionId: visitorSessionId ?? `user_${userId}`,
          attributedUserId: userId,
          status: 'attributed',
          decisionReason: 'Authenticated via valid share link within attribution window',
          expiresAt: shareLink.expiresAt,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }
    }
  }

  if (!visitorSessionId) return;

  for (const [id, attr] of db.state.referralAttributions.entries()) {
    if (attr.visitorSessionId !== visitorSessionId) continue;
    if (attr.status !== 'visit_recorded') continue;
    if (attr.expiresAt <= nowIso) {
      db.state.referralAttributions.set(id, {
        ...attr,
        status: 'expired',
        decisionReason: 'Share attribution window expired before login/registration',
        updatedAt: nowIso,
      });
      continue;
    }
    if (attr.sharerUserId === userId) {
      db.state.referralAttributions.set(id, {
        ...attr,
        status: 'rejected',
        decisionReason: 'Self-referral is not eligible for reward attribution',
        updatedAt: nowIso,
      });
      continue;
    }
    const duplicate = [...db.state.referralAttributions.values()].find(
      (other) => other.campaignId === attr.campaignId && other.attributedUserId === userId && other.status === 'attributed',
    );
    if (duplicate) {
      db.state.referralAttributions.set(id, {
        ...attr,
        status: 'rejected',
        decisionReason: 'Duplicate referral attribution prevented for same user and campaign',
        updatedAt: nowIso,
      });
      continue;
    }

    db.state.referralAttributions.set(id, {
      ...attr,
      attributedUserId: userId,
      status: 'attributed',
      decisionReason: 'Visitor session attributed on authentication',
      updatedAt: nowIso,
    });
  }
}

function makeUserHandle(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .trim()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '') || 'creator';
  let candidate = base;
  let suffix = 1;
  while ([...db.state.users.values()].some((u) => u.handle === candidate)) {
    suffix += 1;
    candidate = `${base}.${suffix}`;
  }
  return candidate;
}

export async function registerUser(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: 'public' | 'business';
  consentMarketing?: boolean;
  preferredLocation?: {
    countryId?: string;
    stateId?: string | null;
    districtId?: string | null;
    cityId?: string | null;
  };
  visitorSessionId?: string;
  shareCode?: string;
}): Promise<AuthSessionTokens> {
  const emailNormalized = input.email.trim().toLowerCase();
  const phoneNormalized = input.phone.trim();

  for (const existing of db.state.users.values()) {
    if (existing.email === emailNormalized) {
      throw new ConflictError('An account with this email already exists', 'EMAIL_EXISTS');
    }
    if (existing.phone === phoneNormalized) {
      throw new ConflictError('An account with this phone number already exists', 'PHONE_EXISTS');
    }
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const now = new Date().toISOString();
  const location = resolvePreferredLocation(input.preferredLocation ?? {});

  const user: UserEntity = {
    id: newId('usr'),
    name: input.name.trim(),
    handle: makeUserHandle(input.name),
    email: emailNormalized,
    phone: phoneNormalized,
    passwordHash,
    role: input.role,
    status: 'active',
    phoneVerified: false,
    emailVerified: false,
    avatarUrl: null,
    bio: '',
    referralCode: createOpaqueReferralCode(),
    tokenBalance: 0,
    activeSubscriptionId: null,
    preferredLocation: location,
    consentMarketing: Boolean(input.consentMarketing),
    consentTermsAt: now,
    createdAt: now,
    updatedAt: now,
  };

  db.state.users.set(user.id, user);
  ensureUserWallet(user.id);
  bindReferralVisitsOnAuth(user.id, input.visitorSessionId, input.shareCode);

  const hasReferralAttr = [...db.state.referralAttributions.values()].some(
    (a) => a.attributedUserId === user.id && a.status === 'attributed',
  );
  user.signupSource = hasReferralAttr ? 'referral' : 'direct';
  db.state.users.set(user.id, user);

  createNotification({
    userId: user.id,
    type: 'announcement',
    title: 'Welcome to PracharSetu',
    message:
      user.role === 'business'
        ? 'Complete your business profile to unlock the AI Creative Studio and launch local campaigns.'
        : 'Browse promotional campaigns in your preferred district/city and earn verified rewards by sharing.',
    link: user.role === 'business' ? '/business/onboarding' : '/feed',
  });

  const accessToken = signAccessToken(user);
  const { refreshToken, csrfToken } = issueRefreshAndCsrf(user);

  return {
    accessToken,
    refreshToken,
    csrfToken,
    user: toSafeUser(user),
  };
}

export async function loginUser(input: {
  identifier: string;
  password: string;
  visitorSessionId?: string;
  shareCode?: string;
}): Promise<AuthSessionTokens> {
  const idClean = input.identifier.trim().toLowerCase();
  const user = [...db.state.users.values()].find(
    (u) => u.email === idClean || u.phone === input.identifier.trim(),
  );

  if (!user) {
    throw new UnauthorizedError('Invalid credentials');
  }
  if (user.status === 'suspended') {
    throw new ForbiddenError('This account is suspended. Contact platform support.', 'ACCOUNT_SUSPENDED');
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError('Invalid credentials');
  }

  ensureUserWallet(user.id);
  bindReferralVisitsOnAuth(user.id, input.visitorSessionId, input.shareCode);

  const accessToken = signAccessToken(user);
  const { refreshToken, csrfToken } = issueRefreshAndCsrf(user);

  return {
    accessToken,
    refreshToken,
    csrfToken,
    user: toSafeUser(user),
  };
}

export function refreshSession(rawRefreshToken: string | undefined): AuthSessionTokens {
  if (!rawRefreshToken) {
    throw new UnauthorizedError('Refresh token missing');
  }
  const tokenHash = hashSecret(rawRefreshToken);
  const record = db.state.refreshTokens.get(tokenHash);
  if (!record || record.revokedAt || new Date(record.expiresAt).getTime() <= Date.now()) {
    throw new UnauthorizedError('Refresh session expired or revoked');
  }

  const user = db.state.users.get(record.userId);
  if (!user) {
    throw new UnauthorizedError('Account not found');
  }
  if (user.status === 'suspended') {
    throw new ForbiddenError('Account is suspended', 'ACCOUNT_SUSPENDED');
  }

  // Rotate refresh token
  db.state.refreshTokens.set(tokenHash, {
    ...record,
    revokedAt: new Date().toISOString(),
  });

  const accessToken = signAccessToken(user);
  const { refreshToken, csrfToken } = issueRefreshAndCsrf(user);

  return {
    accessToken,
    refreshToken,
    csrfToken,
    user: toSafeUser(user),
  };
}

export function logoutSession(rawRefreshToken: string | undefined): void {
  if (!rawRefreshToken) return;
  const tokenHash = hashSecret(rawRefreshToken);
  const record = db.state.refreshTokens.get(tokenHash);
  if (record && !record.revokedAt) {
    db.state.refreshTokens.set(tokenHash, {
      ...record,
      revokedAt: new Date().toISOString(),
    });
  }
}

export function requestPhoneOtp(userId: string, phoneInput?: string) {
  const user = db.state.users.get(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }
  if (env.OTP_PROVIDER === 'none') {
    throw new BadRequestError('SMS OTP provider is not configured on this server', undefined, 'OTP_UNCONFIGURED');
  }

  const phone = (phoneInput ?? user.phone).trim();
  const code = env.NODE_ENV === 'test' ? '123456' : String(crypto.randomInt(100000, 999999));
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);

  const challengeId = newId('otp');
  db.state.otpChallenges.set(challengeId, {
    id: challengeId,
    userId,
    phone,
    codeHash: hashSecret(code),
    expiresAt: expiresAt.toISOString(),
    verifiedAt: null,
    attempts: 0,
    createdAt: now.toISOString(),
  });

  return {
    challengeId,
    phoneMasked: `${phone.slice(0, 2)}XXXXXX${phone.slice(-2)}`,
    expiresAt: expiresAt.toISOString(),
    providerMode: 'mock' as const,
    ...(env.NODE_ENV !== 'production' ? { devPreviewOtp: code } : {}),
  };
}

export function verifyPhoneOtp(userId: string, challengeId: string, code: string): SafeUser {
  const challenge = db.state.otpChallenges.get(challengeId);
  if (!challenge || challenge.userId !== userId) {
    throw new NotFoundError('OTP challenge not found');
  }
  if (challenge.verifiedAt) {
    throw new BadRequestError('OTP challenge already used');
  }
  if (new Date(challenge.expiresAt).getTime() <= Date.now()) {
    throw new BadRequestError('OTP has expired. Request a new code.');
  }
  if (challenge.attempts >= 5) {
    throw new BadRequestError('Maximum verification attempts exceeded');
  }

  const expectedHash = hashSecret(code.trim());
  if (expectedHash !== challenge.codeHash) {
    db.state.otpChallenges.set(challengeId, {
      ...challenge,
      attempts: challenge.attempts + 1,
    });
    throw new BadRequestError('Invalid OTP code');
  }

  const now = new Date().toISOString();
  db.state.otpChallenges.set(challengeId, {
    ...challenge,
    verifiedAt: now,
  });

  const user = db.state.users.get(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }
  const updated: UserEntity = {
    ...user,
    phone: challenge.phone,
    phoneVerified: true,
    updatedAt: now,
  };
  db.state.users.set(userId, updated);
  return toSafeUser(updated);
}
