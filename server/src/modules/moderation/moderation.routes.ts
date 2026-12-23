import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { sendSuccess } from '../../shared/response.js';
import { createContentReport, listReports, resolveReport } from './moderation.service.js';

export const moderationRouter = Router();

const reportSchema = z.object({
  targetType: z.enum(['campaign', 'post', 'comment', 'user']),
  targetId: z.string().min(3),
  reason: z.enum(['misleading', 'abusive', 'spam', 'inappropriate', 'fraud']),
  details: z.string().min(5).max(600),
});

moderationRouter.post('/reports', requireAuth, validateRequest({ body: reportSchema }), (req, res) => {
  const report = createContentReport({
    reporterUserId: req.auth!.userId,
    ...req.body,
  });
  return sendSuccess(res, report, 201);
});

moderationRouter.get('/reports', requireAuth, requireRole('admin'), (req, res) => {
  const status = typeof req.query.status === 'string'
    ? (req.query.status as 'open' | 'under_review' | 'resolved_action_taken' | 'dismissed')
    : undefined;
  return sendSuccess(res, listReports(status));
});

const resolveSchema = z.object({
  status: z.enum(['under_review', 'resolved_action_taken', 'dismissed']),
  resolutionNote: z.string().min(3).max(400),
});

moderationRouter.patch(
  '/reports/:id',
  requireAuth,
  requireRole('admin'),
  validateRequest({ body: resolveSchema }),
  (req, res) => {
    const updated = resolveReport({
      reportId: String(req.params.id),
      adminUserId: req.auth!.userId,
      status: req.body.status,
      resolutionNote: req.body.resolutionNote,
    });
    return sendSuccess(res, updated);
  },
);
