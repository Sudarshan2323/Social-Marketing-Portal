import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { NotFoundError } from '../../shared/errors.js';
import { sendSuccess } from '../../shared/response.js';
import { validateUploadedFile } from '../storage/storage.service.js';
import { getBusinessWalletOverview } from './businessWallet.service.js';
import {
  addBrandAssetUpload,
  assertBusinessOwnership,
  createOrUpdateBusinessProfile,
  getBusinessByOwnerId,
  listBusinessCategories,
} from './businesses.service.js';

export const businessesRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

businessesRouter.get('/categories', (_req, res) => {
  return sendSuccess(res, listBusinessCategories(false));
});

businessesRouter.get('/me', requireAuth, requireRole('business', 'admin'), (req, res) => {
  const business = getBusinessByOwnerId(req.auth!.userId);
  return sendSuccess(res, business);
});

businessesRouter.get('/me/wallet', requireAuth, requireRole('business', 'admin'), (req, res) => {
  const business = getBusinessByOwnerId(req.auth!.userId);
  if (!business) {
    throw new NotFoundError('Complete your business profile to access your Business Rupee Wallet');
  }
  return sendSuccess(res, getBusinessWalletOverview(business.id));
});

const businessProfileSchema = z.object({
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
  geoCoordinates: z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      accuracyMeters: z.number().min(0).optional(),
    })
    .nullable()
    .optional(),
  serviceLocationIds: z.array(z.string()).optional(),
});

businessesRouter.put(
  '/me',
  requireAuth,
  requireRole('business'),
  validateRequest({ body: businessProfileSchema }),
  (req, res) => {
    const business = createOrUpdateBusinessProfile(req.auth!.userId, req.body);
    return sendSuccess(res, business);
  },
);

businessesRouter.get('/:businessId', requireAuth, requireRole('business', 'admin'), (req, res) => {
  const business = assertBusinessOwnership(String(req.params.businessId), req.auth!.userId, req.auth!.role);
  return sendSuccess(res, business);
});

businessesRouter.post(
  '/:businessId/assets',
  requireAuth,
  requireRole('public', 'business', 'admin'),
  upload.single('file'),
  async (req, res, next) => {
    try {
      const file = validateUploadedFile(req.file);
      const kindSchema = z.enum(['logo', 'product', 'banner']).default('product');
      const kind = kindSchema.parse(req.body.kind);
      const name = typeof req.body.name === 'string' ? req.body.name : undefined;

      const result = await addBrandAssetUpload(
        String(req.params.businessId),
        req.auth!.userId,
        req.auth!.role,
        file,
        kind,
        name,
      );
      return sendSuccess(res, result, 201);
    } catch (error) {
      return next(error);
    }
  },
);

businessesRouter.delete('/:businessId/assets/:assetId', requireAuth, requireRole('business', 'admin'), (req, res) => {
  const business = assertBusinessOwnership(String(req.params.businessId), req.auth!.userId, req.auth!.role);
  const exists = business.brandAssets.some((a) => a.id === req.params.assetId);
  if (!exists) {
    throw new NotFoundError('Brand asset not found');
  }
  business.brandAssets = business.brandAssets.filter((a) => a.id !== req.params.assetId);
  business.updatedAt = new Date().toISOString();
  return sendSuccess(res, business);
});
