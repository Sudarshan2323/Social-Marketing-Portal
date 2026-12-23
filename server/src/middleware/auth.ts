import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ForbiddenError, UnauthorizedError } from '../shared/errors.js';
import type { UserRole } from '../shared/types.js';
import { db } from '../store/memoryStore.js';

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  type: 'access';
}

declare module 'express-serve-static-core' {
  interface Request {
    auth?: {
      userId: string;
      role: UserRole;
    };
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    return next();
  }

  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthTokenPayload;
    if (decoded.type === 'access') {
      const user = db.state.users.get(decoded.sub);
      if (user && user.status !== 'suspended') {
        req.auth = { userId: user.id, role: user.role };
      }
    }
  } catch {
    // Optional auth silently ignores invalid/expired tokens
  }
  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    return next(new UnauthorizedError('Access token required'));
  }

  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthTokenPayload;
    if (decoded.type !== 'access') {
      return next(new UnauthorizedError('Invalid token type'));
    }

    const user = db.state.users.get(decoded.sub);
    if (!user) {
      return next(new UnauthorizedError('User account no longer exists'));
    }
    if (user.status === 'suspended') {
      return next(new ForbiddenError('Account is suspended. Contact platform support.', 'ACCOUNT_SUSPENDED'));
    }

    req.auth = { userId: user.id, role: user.role };
    return next();
  } catch {
    return next(new UnauthorizedError('Invalid or expired access token'));
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(new UnauthorizedError('Authentication required'));
    }
    if (!allowedRoles.includes(req.auth.role)) {
      return next(
        new ForbiddenError(
          `Role '${req.auth.role}' is not authorized to access this resource`,
          'INSUFFICIENT_ROLE',
        ),
      );
    }
    return next();
  };
}

export function requireCsrfForCookie(req: Request, _res: Response, next: NextFunction) {
  if (env.NODE_ENV === 'test' && !req.cookies?.csrf_token) {
    return next();
  }
  const cookieToken = req.cookies?.csrf_token;
  const headerToken = req.headers['x-csrf-token'];
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return next(new ForbiddenError('CSRF verification failed', 'CSRF_FAILED'));
  }
  return next();
}
