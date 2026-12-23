import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { sendSuccess } from '../../shared/response.js';
import { recordAdminAuditLog } from '../admin/audit.service.js';
import {
  createOccasion,
  createTemplate,
  listOccasions,
  listTemplates,
  updateOccasion,
  updateTemplate,
} from './templates.service.js';

export const templatesRouter = Router();

templatesRouter.get('/occasions', (_req, res) => {
  return sendSuccess(res, listOccasions(false));
});

const occasionBodySchema = z.object({
  name: z.string().min(2).max(80),
  category: z.enum(['festival', 'national', 'seasonal', 'business_milestone', 'custom']),
  description: z.string().max(300).default(''),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

templatesRouter.post(
  '/occasions',
  requireAuth,
  requireRole('admin'),
  validateRequest({ body: occasionBodySchema }),
  (req, res) => {
    const occasion = createOccasion(req.body);
    recordAdminAuditLog({
      actorUserId: req.auth!.userId,
      action: 'OCCASION_CREATED',
      targetType: 'occasion',
      targetId: occasion.id,
      reason: `Created occasion ${occasion.name}`,
      afterState: { name: occasion.name, category: occasion.category },
    });
    return sendSuccess(res, occasion, 201);
  },
);

templatesRouter.patch('/occasions/:id', requireAuth, requireRole('admin'), (req, res) => {
  const updated = updateOccasion(String(req.params.id), req.body);
  recordAdminAuditLog({
    actorUserId: req.auth!.userId,
    action: 'OCCASION_UPDATED',
    targetType: 'occasion',
    targetId: updated.id,
    reason: 'Updated occasion configuration',
    afterState: { name: updated.name, isActive: updated.isActive },
  });
  return sendSuccess(res, updated);
});

templatesRouter.get('/', (req, res) => {
  const occasionId = typeof req.query.occasionId === 'string' ? req.query.occasionId : undefined;
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  return sendSuccess(res, listTemplates({ occasionId, category, includeInactive: false }));
});

const templateBodySchema = z.object({
  title: z.string().min(2).max(100),
  occasionId: z.string().nullable().default(null),
  category: z.string().min(2).max(60),
  outputTypes: z.array(z.enum(['image_standard', 'image_premium', 'caption', 'video_short'])).min(1),
  dimensions: z.array(z.enum(['1:1', '4:5', '16:9', '9:16'])).min(1),
  themeColors: z.object({
    primary: z.string(),
    secondary: z.string(),
    accent: z.string(),
    text: z.string(),
  }),
  defaultHeadline: z.string().min(2).max(120),
  defaultOfferText: z.string().max(120),
  defaultCta: z.string().min(2).max(40),
  promptTemplate: z.string().min(5).max(500),
  isPremium: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

templatesRouter.post(
  '/',
  requireAuth,
  requireRole('admin'),
  validateRequest({ body: templateBodySchema }),
  (req, res) => {
    const template = createTemplate(req.body);
    recordAdminAuditLog({
      actorUserId: req.auth!.userId,
      action: 'TEMPLATE_CREATED',
      targetType: 'template',
      targetId: template.id,
      reason: `Created template ${template.title}`,
      afterState: { title: template.title, category: template.category },
    });
    return sendSuccess(res, template, 201);
  },
);

templatesRouter.patch('/:id', requireAuth, requireRole('admin'), (req, res) => {
  const updated = updateTemplate(String(req.params.id), req.body);
  recordAdminAuditLog({
    actorUserId: req.auth!.userId,
    action: 'TEMPLATE_UPDATED',
    targetType: 'template',
    targetId: updated.id,
    reason: 'Updated template configuration',
    afterState: { title: updated.title, isActive: updated.isActive },
  });
  return sendSuccess(res, updated);
});
