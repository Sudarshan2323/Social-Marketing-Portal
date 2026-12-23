import { Router } from 'express';
import { z } from 'zod';
import { optionalAuth, requireAuth, requireRole } from '../../middleware/auth.js';
import { requireDeviceGps } from '../../middleware/geo.js';
import { DEFAULT_FEED_RADIUS_KM } from '../../shared/geo.js';
import { validateRequest } from '../../middleware/validate.js';
import { sendSuccess } from '../../shared/response.js';
import { db } from '../../store/memoryStore.js';
import {
  createCommentOnPost,
  deleteComment,
  deleteMyBusinessPost,
  getPublicPostBySlugOrId,
  listCommentsForPost,
  listMyBusinessPosts,
  listPublicFeedPosts,
  toggleBookmarkPost,
  updateMyBusinessPost,
} from './posts.service.js';

export const postsRouter = Router();

const feedQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(12),
  q: z.string().optional(),
  category: z.string().optional(),
  occasion: z.string().optional(),
  stateId: z.string().optional(),
  districtId: z.string().optional(),
  cityId: z.string().optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().int().min(0).max(5000).default(DEFAULT_FEED_RADIUS_KM),
  rewardEnabled: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

postsRouter.get('/', optionalAuth, requireDeviceGps, validateRequest({ query: feedQuerySchema }), (req, res) => {
  const visitorKey =
    (typeof req.headers['x-visitor-id'] === 'string' && req.headers['x-visitor-id'].trim()) ||
    (typeof req.cookies?.visitor_sid === 'string' && req.cookies.visitor_sid.trim()) ||
    req.auth?.userId ||
    `ip_${req.ip || 'anon'}`;
  const nowIso = new Date().toISOString();
  const dateKey = nowIso.slice(0, 10);
  const dedupe = `${dateKey}:${visitorKey}`;
  if (!db.state.dailyVisitorKeys.has(dedupe)) {
    db.state.dailyVisitorKeys.add(dedupe);
    db.state.dailyVisits.push({ dateKey, visitorSessionId: visitorKey, at: nowIso });
  }

  const query = req.query as unknown as z.infer<typeof feedQuerySchema>;
  const result = listPublicFeedPosts({
    page: query.page,
    limit: query.limit,
    q: query.q,
    category: query.category,
    occasion: query.occasion,
    stateId: query.stateId,
    districtId: query.districtId,
    cityId: query.cityId,
    rewardEnabled: query.rewardEnabled,
    viewerUserId: req.auth?.userId,
    viewerGeo: req.deviceGeo,
    radiusKm: query.radiusKm,
  });
  return sendSuccess(res, result.items, 200, {
    pagination: result.meta,
    geo: {
      lat: req.deviceGeo?.lat ?? null,
      lng: req.deviceGeo?.lng ?? null,
      radiusKm: query.radiusKm,
    },
  });
});

postsRouter.get('/mine', requireAuth, requireRole('business'), (req, res) => {
  return sendSuccess(res, listMyBusinessPosts(req.auth!.userId));
});

const patchMyPostSchema = z.object({
  title: z.string().min(2).max(120).optional(),
  caption: z.string().min(1).max(1000).optional(),
  ctaText: z.string().max(50).optional(),
  destinationUrl: z.string().max(300).optional(),
  isPublished: z.boolean().optional(),
});

postsRouter.patch(
  '/:postId',
  requireAuth,
  requireRole('business'),
  validateRequest({ body: patchMyPostSchema }),
  (req, res) => {
    return sendSuccess(res, updateMyBusinessPost(String(req.params.postId), req.auth!.userId, req.body));
  },
);

postsRouter.delete('/:postId', requireAuth, requireRole('business'), (req, res) => {
  return sendSuccess(res, deleteMyBusinessPost(String(req.params.postId), req.auth!.userId));
});

postsRouter.get('/:idOrSlug/public', optionalAuth, (req, res) => {
  const result = getPublicPostBySlugOrId(String(req.params.idOrSlug), req.auth?.userId);
  return sendSuccess(res, result);
});

postsRouter.post('/:postId/bookmark', requireAuth, (req, res) => {
  const result = toggleBookmarkPost(String(req.params.postId), req.auth!.userId);
  return sendSuccess(res, result);
});

postsRouter.get('/:postId/comments', (req, res) => {
  return sendSuccess(res, listCommentsForPost(String(req.params.postId)));
});

const commentBodySchema = z.object({
  body: z.string().min(1).max(500),
  visitorSessionId: z.string().optional(),
  shareCode: z.string().optional(),
  refCode: z.string().optional(),
});

postsRouter.post(
  '/:postId/comments',
  requireAuth,
  requireDeviceGps,
  validateRequest({ body: commentBodySchema }),
  (req, res) => {
    const comment = createCommentOnPost(String(req.params.postId), req.auth!.userId, req.body.body, {
      visitorSessionId: req.body.visitorSessionId ?? req.cookies?.visitor_sid,
      shareCode: req.body.shareCode,
      refCode: req.body.refCode,
      ip: req.ip || '127.0.0.1',
      userAgent: String(req.headers['user-agent'] || ''),
    });
    return sendSuccess(res, comment, 201);
  },
);

postsRouter.delete('/comments/:commentId', requireAuth, (req, res) => {
  const result = deleteComment(String(req.params.commentId), req.auth!.userId, req.auth!.role);
  return sendSuccess(res, result);
});
