import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { sendSuccess } from '../../shared/response.js';
import {
  deactivateUserAccount,
  exportUserData,
  getPublicAccountByHandle,
  getUserProfile,
  searchPublicAccounts,
  startPublicToBusinessUpgrade,
  updateUserProfile,
} from './users.service.js';

export const usersRouter = Router();

usersRouter.get('/accounts', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  return sendSuccess(res, searchPublicAccounts(q));
});

usersRouter.get('/accounts/:handle', (req, res) => {
  return sendSuccess(res, getPublicAccountByHandle(String(req.params.handle)));
});

usersRouter.get('/me', requireAuth, (req, res) => {
  const user = getUserProfile(req.auth!.userId);
  return sendSuccess(res, user);
});

const updateMeSchema = z
  .object({
    name: z.string().min(2).max(80).optional(),
    phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number').optional(),
    bio: z.string().max(300).optional(),
    avatarUrl: z.string().url().nullable().optional(),
    consentMarketing: z.boolean().optional(),
    preferredLocation: z
      .object({
        countryId: z.string().optional(),
        stateId: z.string().nullable().optional(),
        districtId: z.string().nullable().optional(),
        cityId: z.string().nullable().optional(),
      })
      .optional(),
  })
  .strict();

usersRouter.patch('/me', requireAuth, validateRequest({ body: updateMeSchema }), (req, res) => {
  const updated = updateUserProfile(req.auth!.userId, req.body);
  return sendSuccess(res, updated);
});

usersRouter.get('/me/export', requireAuth, (req, res) => {
  const exported = exportUserData(req.auth!.userId);
  return sendSuccess(res, exported);
});

usersRouter.delete('/me', requireAuth, (req, res) => {
  const result = deactivateUserAccount(req.auth!.userId);
  return sendSuccess(res, result);
});

const upgradeBusinessSchema = z.object({
  name: z.string().min(2).max(120),
  categoryId: z.string().min(3),
  description: z.string().max(600).optional(),
  logoUrl: z.string().nullable().optional(),
  contactEmail: z.string().email(),
  contactPhone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian phone number'),
  websiteUrl: z.string().max(250).optional(),
  addressLine: z.string().min(5).max(250),
  location: z
    .object({
      countryId: z.string().optional(),
      stateId: z.string().nullable().optional(),
      districtId: z.string().nullable().optional(),
      cityId: z.string().nullable().optional(),
    })
    .optional(),
  serviceLocationIds: z.array(z.string()).optional(),
});

usersRouter.post(
  '/me/upgrade-to-business',
  requireAuth,
  validateRequest({ body: upgradeBusinessSchema }),
  (req, res) => {
    const result = startPublicToBusinessUpgrade(req.auth!.userId, req.body);
    return sendSuccess(res, result, 200);
  },
);
