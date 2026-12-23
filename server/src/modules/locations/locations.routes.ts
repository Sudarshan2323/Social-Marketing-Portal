import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { sendSuccess } from '../../shared/response.js';
import { recordAdminAuditLog } from '../admin/audit.service.js';
import {
  createLocation,
  deleteLocation,
  getLocationTree,
  listLocations,
  updateLocation,
} from './locations.service.js';

export const locationsRouter = Router();

const listQuerySchema = z.object({
  level: z.enum(['country', 'state', 'district', 'taluka', 'city']).optional(),
  parentId: z.string().optional(),
  q: z.string().optional(),
  includeInactive: z.coerce.boolean().optional(),
});

locationsRouter.get('/', validateRequest({ query: listQuerySchema }), (req, res) => {
  const query = req.query as z.infer<typeof listQuerySchema>;
  const items = listLocations({
    level: query.level,
    parentId: query.parentId,
    q: query.q,
    includeInactive: false,
  });
  return sendSuccess(res, items);
});

locationsRouter.get('/tree', (_req, res) => {
  return sendSuccess(res, getLocationTree());
});

const createLocationSchema = z.object({
  name: z.string().min(2).max(80),
  level: z.enum(['country', 'state', 'district', 'taluka', 'city']),
  parentId: z.string().nullable(),
});

locationsRouter.post(
  '/',
  requireAuth,
  requireRole('admin'),
  validateRequest({ body: createLocationSchema }),
  (req, res) => {
    const location = createLocation(req.body);
    recordAdminAuditLog({
      actorUserId: req.auth!.userId,
      action: 'LOCATION_CREATED',
      targetType: 'location',
      targetId: location.id,
      reason: `Created ${location.level} ${location.name}`,
      afterState: { name: location.name, level: location.level },
    });
    return sendSuccess(res, location, 201);
  },
);

const updateLocationSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  isActive: z.boolean().optional(),
  reason: z.string().min(3).max(200).optional(),
});

locationsRouter.patch(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validateRequest({ body: updateLocationSchema }),
  (req, res) => {
    const location = updateLocation(String(req.params.id), req.body);
    recordAdminAuditLog({
      actorUserId: req.auth!.userId,
      action: 'LOCATION_UPDATED',
      targetType: 'location',
      targetId: location.id,
      reason: req.body.reason ?? 'Updated location record',
      afterState: { name: location.name, isActive: location.isActive },
    });
    return sendSuccess(res, location);
  },
);

locationsRouter.delete(
  '/:id',
  requireAuth,
  requireRole('admin'),
  (req, res) => {
    const result = deleteLocation(String(req.params.id));
    recordAdminAuditLog({
      actorUserId: req.auth!.userId,
      action: 'LOCATION_DELETED',
      targetType: 'location',
      targetId: result.id,
      reason: 'Deleted location record from hierarchy',
    });
    return sendSuccess(res, result);
  },
);
