import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

function createLimiter(windowMs: number, max: number, message: string) {
  return rateLimit({
    windowMs,
    max: env.NODE_ENV === 'test' ? Math.max(max, 1000) : max,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message,
      },
    },
  });
}

export const authRateLimiter = createLimiter(
  15 * 60 * 1000,
  60,
  'Too many authentication attempts. Please wait and try again.',
);

export const aiRateLimiter = createLimiter(
  60 * 1000,
  20,
  'AI generation rate limit reached. Please pause briefly before retrying.',
);

export const engagementRateLimiter = createLimiter(
  60 * 1000,
  120,
  'Too many engagement events from this client.',
);

export const shareRateLimiter = createLimiter(
  60 * 1000,
  40,
  'Too many share link requests. Please slow down.',
);
