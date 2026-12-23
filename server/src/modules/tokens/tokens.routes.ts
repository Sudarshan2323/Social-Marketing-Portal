import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { sendSuccess } from '../../shared/response.js';
import { db } from '../../store/memoryStore.js';
import { listTokenTransactions } from './tokens.service.js';

export const tokensRouter = Router();

tokensRouter.get('/config', (_req, res) => {
  const settings = db.state.platformSettings;
  return sendSuccess(res, {
    tokenCosts: settings.tokenCosts,
    tokensPerRupee: settings.tokensPerRupee,
    tokenTopUpEnabled: settings.tokenTopUpEnabled,
    tokenTopUpPackSize: settings.tokenTopUpPackSize,
    tokenTopUpPricePaise: settings.tokenTopUpPricePaise,
  });
});

tokensRouter.get('/ledger', requireAuth, (req, res) => {
  const businessId = typeof req.query.businessId === 'string' ? req.query.businessId : undefined;
  const result = listTokenTransactions(req.auth!.userId, req.auth!.role, businessId);
  return sendSuccess(res, result);
});
