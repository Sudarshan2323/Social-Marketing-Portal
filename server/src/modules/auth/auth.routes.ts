import { Router, type Response } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { requireAuth, requireCsrfForCookie } from '../../middleware/auth.js';
import { requireDeviceGps } from '../../middleware/geo.js';
import { authRateLimiter } from '../../middleware/rateLimit.js';
import { validateRequest } from '../../middleware/validate.js';
import { sendSuccess } from '../../shared/response.js';
import { getUserProfile } from '../users/users.service.js';
import {
  loginUser,
  logoutSession,
  refreshSession,
  registerUser,
  requestPhoneOtp,
  verifyPhoneOtp,
} from './auth.service.js';

export const authRouter = Router();

function setAuthCookies(res: Response, refreshToken: string, csrfToken: string) {
  const isProd = env.NODE_ENV === 'production';
  res.cookie('refresh_token', refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  res.cookie('csrf_token', csrfToken, {
    httpOnly: false,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearAuthCookies(res: Response) {
  res.clearCookie('refresh_token', { path: '/api/auth' });
  res.clearCookie('csrf_token', { path: '/' });
}

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  password: z.string().min(8).max(100),
  role: z.enum(['public', 'business']).default('public'),
  consentMarketing: z.boolean().optional(),
  preferredLocation: z
    .object({
      countryId: z.string().optional(),
      stateId: z.string().nullable().optional(),
      districtId: z.string().nullable().optional(),
      cityId: z.string().nullable().optional(),
    })
    .optional(),
  visitorSessionId: z.string().optional(),
  shareCode: z.string().optional(),
});

authRouter.post('/register', authRateLimiter, validateRequest({ body: registerSchema }), async (req, res, next) => {
  try {
    const session = await registerUser(req.body);
    setAuthCookies(res, session.refreshToken, session.csrfToken);
    return sendSuccess(
      res,
      {
        accessToken: session.accessToken,
        csrfToken: session.csrfToken,
        user: session.user,
      },
      201,
    );
  } catch (error) {
    return next(error);
  }
});

const loginSchema = z.object({
  identifier: z.string().min(3),
  password: z.string().min(1),
  visitorSessionId: z.string().optional(),
  shareCode: z.string().optional(),
});

authRouter.post('/login', authRateLimiter, requireDeviceGps, validateRequest({ body: loginSchema }), async (req, res, next) => {
  try {
    const session = await loginUser(req.body);
    setAuthCookies(res, session.refreshToken, session.csrfToken);
    return sendSuccess(res, {
      accessToken: session.accessToken,
      csrfToken: session.csrfToken,
      user: session.user,
    });
  } catch (error) {
    return next(error);
  }
});

authRouter.post('/refresh', requireCsrfForCookie, (req, res, next) => {
  try {
    const token = req.cookies?.refresh_token as string | undefined;
    const session = refreshSession(token);
    setAuthCookies(res, session.refreshToken, session.csrfToken);
    return sendSuccess(res, {
      accessToken: session.accessToken,
      csrfToken: session.csrfToken,
      user: session.user,
    });
  } catch (error) {
    return next(error);
  }
});

authRouter.post('/logout', (req, res) => {
  const token = req.cookies?.refresh_token as string | undefined;
  logoutSession(token);
  clearAuthCookies(res);
  return sendSuccess(res, { loggedOut: true });
});

authRouter.get('/me', requireAuth, (req, res) => {
  return sendSuccess(res, getUserProfile(req.auth!.userId));
});

const requestOtpSchema = z.object({
  phone: z.string().regex(/^[6-9]\d{9}$/).optional(),
});

authRouter.post(
  '/otp/request',
  authRateLimiter,
  requireAuth,
  validateRequest({ body: requestOtpSchema }),
  (req, res) => {
    const result = requestPhoneOtp(req.auth!.userId, req.body.phone);
    return sendSuccess(res, result);
  },
);

const verifyOtpSchema = z.object({
  challengeId: z.string().min(4),
  code: z.string().length(6),
});

authRouter.post(
  '/otp/verify',
  authRateLimiter,
  requireAuth,
  validateRequest({ body: verifyOtpSchema }),
  (req, res) => {
    const user = verifyPhoneOtp(req.auth!.userId, req.body.challengeId, req.body.code);
    return sendSuccess(res, user);
  },
);
