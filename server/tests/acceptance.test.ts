import crypto from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { seedDatabase } from '../src/scripts/seed.js';
import { db } from '../src/store/memoryStore.js';
import { evaluateMilestonesInState } from '../src/modules/rewards/rewards.service.js';

const app = createApp();

const PUNE_GEO_HEADERS = {
  'x-geo-lat': '18.5204',
  'x-geo-lng': '73.8567',
};

async function loginAs(identifier: string, password = 'Demo@1234') {
  const res = await request(app)
    .post('/api/auth/login')
    .set(PUNE_GEO_HEADERS)
    .send({ identifier, password });
  expect(res.status).toBe(200);
  return {
    token: res.body.data.accessToken as string,
    user: res.body.data.user as { id: string; role: string },
  };
}

describe('PracharSetu Acceptance Criteria #1 - #17', () => {
  beforeEach(async () => {
    await seedDatabase();
  });

  it('1. Public user cannot access business-owner or admin APIs', async () => {
    const pub = await loginAs('user@pracharsetu.in');

    const bizMe = await request(app)
      .get('/api/businesses/me')
      .set('Authorization', `Bearer ${pub.token}`);
    expect(bizMe.status).toBe(403);

    const createCamp = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${pub.token}`)
      .send({});
    expect(createCamp.status).toBe(403);

    const adminUsers = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${pub.token}`);
    expect(adminUsers.status).toBe(403);
  });

  it('2. Business owner cannot read or edit another business campaign', async () => {
    const biz2 = await loginAs('business2@pracharsetu.in');

    const readOther = await request(app)
      .get('/api/campaigns/cmp_demo_pune/manage')
      .set('Authorization', `Bearer ${biz2.token}`);
    expect(readOther.status).toBe(403);

    const editOther = await request(app)
      .patch('/api/campaigns/cmp_demo_pune')
      .set('Authorization', `Bearer ${biz2.token}`)
      .send({ title: 'Hijacked Title' });
    expect(editOther.status).toBe(403);
  });

  it('3. Failed AI generation does not permanently deduct tokens', async () => {
    const biz1 = await loginAs('business@pracharsetu.in');
    const beforeBal = db.state.businesses.get('biz_demo_1')!.tokenBalance;

    const failedRes = await request(app)
      .post('/api/ai/generate')
      .set('Authorization', `Bearer ${biz1.token}`)
      .send({
        businessId: 'biz_demo_1',
        category: 'Festival',
        outputType: 'image_premium',
        dimensions: '1:1',
        inputFields: {
          businessName: 'Kesar Heritage Mithai',
          headline: 'Diwali Mega Offer',
          offerText: '20% Off',
          description: 'Fresh dry fruit sweets',
          contactInfo: '9800000002',
          ctaText: 'Order Now',
        },
        simulateProviderFailure: true,
      });

    expect(failedRes.status).toBe(400);
    expect(db.state.businesses.get('biz_demo_1')!.tokenBalance).toBe(beforeBal);
    const refundEntry = db.state.tokenTransactions.find((t) => t.type === 'release_refund');
    expect(refundEntry).toBeDefined();
  });

  it('4. Concurrent AI generation cannot overspend a token balance', async () => {
    const biz1 = await loginAs('business@pracharsetu.in');
    const biz = db.state.businesses.get('biz_demo_1')!;
    biz.tokenBalance = 50; // exactly enough for 2 standard image generations (25 tokens each)

    const payload = {
      businessId: 'biz_demo_1',
      occasionName: 'Diwali',
      intent: 'wishing',
      category: 'Festival',
      outputType: 'image_standard', // 25 tokens each
      dimensions: '1:1',
    };

    const results = await Promise.all([
      request(app).post('/api/ai/generate').set('Authorization', `Bearer ${biz1.token}`).send(payload),
      request(app).post('/api/ai/generate').set('Authorization', `Bearer ${biz1.token}`).send(payload),
      request(app).post('/api/ai/generate').set('Authorization', `Bearer ${biz1.token}`).send(payload),
      request(app).post('/api/ai/generate').set('Authorization', `Bearer ${biz1.token}`).send(payload),
    ]);

    const successes = results.filter((r) => r.status === 201);
    const failures = results.filter((r) => r.status === 400);
    expect(successes).toHaveLength(2);
    expect(failures).toHaveLength(2);
    expect(db.state.businesses.get('biz_demo_1')!.tokenBalance).toBe(0);
  });

  it('5. Payment webhook processed twice creates only one payment credit', async () => {
    const biz1 = await loginAs('business@pracharsetu.in');
    const beforeBal = db.state.businesses.get('biz_demo_1')!.tokenBalance;

    const orderRes = await request(app)
      .post('/api/payments/orders')
      .set('Authorization', `Bearer ${biz1.token}`)
      .send({
        businessId: 'biz_demo_1',
        purpose: 'token_topup',
        referenceId: 'topup_25',
      });
    expect(orderRes.status).toBe(201);
    const order = orderRes.body.data;

    const webhookPayload = {
      eventId: 'evt_unique_topup_001',
      providerOrderId: order.providerOrderId,
      providerPaymentId: 'pay_sandbox_001',
      eventStatus: 'captured',
    };

    const first = await request(app).post('/api/payments/webhooks/razorpay').send(webhookPayload);
    expect(first.status).toBe(200);
    expect(first.body.data.duplicate).toBe(false);

    const second = await request(app).post('/api/payments/webhooks/razorpay').send(webhookPayload);
    expect(second.status).toBe(200);
    expect(second.body.data.duplicate).toBe(true);

    const packSize = db.state.platformSettings.tokenTopUpPackSize;
    expect(db.state.businesses.get('biz_demo_1')!.tokenBalance).toBe(beforeBal + packSize);
  });

  it('6. Campaign cannot spend beyond its funded reward pool or cap', async () => {
    const campaign = db.state.campaigns.get('cmp_demo_pune')!;
    // Set remaining pool to exactly ₹10 (1000 paise)
    campaign.allocation.rewardPoolPaise = 3000;
    campaign.maxRewardCapPaise = 3000;
    campaign.spentRewardPaise = 1000;
    campaign.reservedRewardPaise = 1000;

    await db.runInTransaction([`campaign:${campaign.id}`], (state) => {
      const agg = {
        id: `${campaign.id}:usr_pub_1`,
        campaignId: campaign.id,
        sharerUserId: 'usr_pub_1',
        validAttributedLikes: 300, // would be 3 milestones = ₹30 if uncapped
        validAttributedViews: 0,
        likeMilestonesPaid: 0,
        viewMilestonesPaid: 0,
        likeMilestonesReservedOrPaid: 0,
        viewMilestonesReservedOrPaid: 0,
        updatedAt: new Date().toISOString(),
      };
      const result = evaluateMilestonesInState(state, {
        campaignId: campaign.id,
        sharerUserId: 'usr_pub_1',
        shareLinkId: 'shr_demo_1',
        aggregate: agg,
      });
      // Only 1 milestone (₹10) can fit inside the remaining ₹10 pool
      expect(result.createdRewards).toHaveLength(1);
      expect(result.budgetExhausted).toBe(true);
    });

    const updated = db.state.campaigns.get('cmp_demo_pune')!;
    expect(updated.spentRewardPaise + updated.reservedRewardPaise).toBeLessThanOrEqual(
      updated.maxRewardCapPaise,
    );
    expect(updated.status).toBe('budget_exhausted');
  });

  it('7. One user cannot create duplicate likes for the same campaign', async () => {
    const pub = await loginAs('user@pracharsetu.in');

    const firstLike = await request(app)
      .post('/api/engagements/like')
      .set('Authorization', `Bearer ${pub.token}`)
      .set(PUNE_GEO_HEADERS)
      .send({ campaignId: 'cmp_demo_blr' });
    expect(firstLike.status).toBe(200);
    expect(firstLike.body.data.liked).toBe(true);

    const dupLike = await request(app)
      .post('/api/engagements/like')
      .set('Authorization', `Bearer ${pub.token}`)
      .set(PUNE_GEO_HEADERS)
      .send({ campaignId: 'cmp_demo_blr' });
    expect(dupLike.status).toBe(409);
  });

  it('8. Invalid or repeated views do not create duplicate qualified engagement', async () => {
    const initialViews = db.state.posts.get('pst_demo_blr')!.qualifiedViewsCount;

    // Invalid short duration
    const shortView = await request(app).post('/api/engagements/view').send({
      campaignId: 'cmp_demo_blr',
      visitorSessionId: 'visitor_1',
      activeDurationMs: 1200,
      visibilityRatio: 0.9,
    });
    expect(shortView.status).toBe(200);
    expect(shortView.body.data.counted).toBe(false);
    expect(shortView.body.data.status).toBe('rejected_invalid');

    // Valid view
    const validView = await request(app).post('/api/engagements/view').send({
      campaignId: 'cmp_demo_blr',
      visitorSessionId: 'visitor_1',
      activeDurationMs: 5500,
      visibilityRatio: 0.85,
    });
    expect(validView.status).toBe(200);
    expect(validView.body.data.counted).toBe(true);

    // Repeated view same day same session
    const repeatView = await request(app).post('/api/engagements/view').send({
      campaignId: 'cmp_demo_blr',
      visitorSessionId: 'visitor_1',
      activeDurationMs: 6000,
      visibilityRatio: 0.9,
    });
    expect(repeatView.status).toBe(200);
    expect(repeatView.body.data.counted).toBe(false);
    expect(repeatView.body.data.status).toBe('rejected_duplicate');

    expect(db.state.posts.get('pst_demo_blr')!.qualifiedViewsCount).toBe(initialViews + 1);
  });

  it('9. Share link attributes eligible engagement to the correct sharer (single-level)', async () => {
    const sharer = await loginAs('user@pracharsetu.in');
    const shareRes = await request(app)
      .post('/api/referrals/share')
      .set('Authorization', `Bearer ${sharer.token}`)
      .set(PUNE_GEO_HEADERS)
      .send({ campaignId: 'cmp_demo_blr' });
    expect(shareRes.status).toBe(201);
    const code = shareRes.body.data.code as string;

    // New user registers via referral visit
    const visitRes = await request(app)
      .post(`/api/referrals/visit/${code}`)
      .send({ visitorSessionId: 'vs_friend_100' });
    expect(visitRes.status).toBe(200);
    expect(visitRes.body.data.valid).toBe(true);

    const friendReg = await request(app).post('/api/auth/register').send({
      name: 'Friend User',
      email: 'friend100@example.com',
      phone: '9876543210',
      password: 'Password@123',
      role: 'public',
      visitorSessionId: 'vs_friend_100',
    });
    expect(friendReg.status).toBe(201);
    const friendToken = friendReg.body.data.accessToken as string;

    const likeRes = await request(app)
      .post('/api/engagements/like')
      .set('Authorization', `Bearer ${friendToken}`)
      .set(PUNE_GEO_HEADERS)
      .send({ campaignId: 'cmp_demo_blr', visitorSessionId: 'vs_friend_100' });
    expect(likeRes.status).toBe(200);
    expect(likeRes.body.data.attributedSharerUserId).toBe(sharer.user.id);
  });

  it('10. Expired or invalid share links do not create reward attribution', async () => {
    db.state.shareLinks.set('shr_expired', {
      id: 'shr_expired',
      code: 'expired-code-xyz',
      campaignId: 'cmp_demo_blr',
      postId: 'pst_demo_blr',
      sharerUserId: 'usr_pub_1',
      attributionWindowDays: 7,
      expiresAt: new Date(Date.now() - 3600_000).toISOString(),
      status: 'active',
      clicksCount: 0,
      uniqueVisitorsCount: 0,
      createdAt: new Date(Date.now() - 8 * 86400_000).toISOString(),
    });

    const expiredVisit = await request(app)
      .post('/api/referrals/visit/expired-code-xyz')
      .send({ visitorSessionId: 'vs_exp_1' });
    expect(expiredVisit.status).toBe(200);
    expect(expiredVisit.body.data.valid).toBe(false);
    expect(expiredVisit.body.data.status).toBe('expired');

    const invalidVisit = await request(app)
      .post('/api/referrals/visit/nonexistent-token')
      .send({ visitorSessionId: 'vs_inv_1' });
    expect(invalidVisit.status).toBe(200);
    expect(invalidVisit.body.data.valid).toBe(false);
    expect(invalidVisit.body.data.status).toBe('invalid');
  });

  it('11 & 12. One event cannot duplicate reward credit and milestones calculate accurately for likes and views', async () => {
    const campaign = db.state.campaigns.get('cmp_demo_blr')!;
    let createdCountFirst = 0;
    let createdCountReplay = 0;

    await db.runInTransaction([`campaign:${campaign.id}`], (state) => {
      const agg = {
        id: `${campaign.id}:usr_pub_1`,
        campaignId: campaign.id,
        sharerUserId: 'usr_pub_1',
        validAttributedLikes: 150, // 1 like milestone (100 likes = ₹10; 50 extra = 0)
        validAttributedViews: 2500, // 2 view milestones (2,000 views = ₹20; 500 extra = 0)
        likeMilestonesPaid: 0,
        viewMilestonesPaid: 0,
        likeMilestonesReservedOrPaid: 0,
        viewMilestonesReservedOrPaid: 0,
        updatedAt: new Date().toISOString(),
      };
      const first = evaluateMilestonesInState(state, {
        campaignId: campaign.id,
        sharerUserId: 'usr_pub_1',
        shareLinkId: 'shr_demo_1',
        aggregate: agg,
      });
      createdCountFirst = first.createdRewards.length;

      // Re-evaluating same aggregate does not create duplicate milestones
      const replay = evaluateMilestonesInState(state, {
        campaignId: campaign.id,
        sharerUserId: 'usr_pub_1',
        shareLinkId: 'shr_demo_1',
        aggregate: agg,
      });
      createdCountReplay = replay.createdRewards.length;
    });

    expect(createdCountFirst).toBe(3); // 1 like milestone + 2 view milestones = ₹30 (3000 paise)
    expect(createdCountReplay).toBe(0);
  });

  it('13. Pending rewards cannot be withdrawn', async () => {
    const pub = await loginAs('user@pracharsetu.in');
    const pmRes = await request(app)
      .post('/api/wallet/payout-methods')
      .set('Authorization', `Bearer ${pub.token}`)
      .send({ type: 'upi', accountHolderName: 'Aarav Kulkarni', upiHandle: 'aarav@okaxis' });
    expect(pmRes.status).toBe(201);
    const methodId = pmRes.body.data[0].id as string;

    // Seed wallet has 1000 paise available (₹10) and 1000 paise pending_review (₹10)
    // Add 9000 paise pending_review so total pending is ₹100 while available is only ₹10
    db.state.rewardTransactions.set('rew_pending_big', {
      id: 'rew_pending_big',
      userId: 'usr_pub_1',
      campaignId: 'cmp_demo_pune',
      shareLinkId: 'shr_demo_1',
      metricType: 'like_milestone',
      milestoneNumber: 9,
      amountPaise: 9000,
      status: 'pending_review',
      statusReason: 'Still under review',
      availableAt: new Date(Date.now() + 86400_000).toISOString(),
      idempotencyKey: 'test:pending:big',
      actorUserId: 'system',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const withdrawRes = await request(app)
      .post('/api/withdrawals')
      .set('Authorization', `Bearer ${pub.token}`)
      .send({ amountPaise: 10000, payoutMethodId: methodId });

    expect(withdrawRes.status).toBe(400);
    expect(withdrawRes.body.error.code).toBe('INSUFFICIENT_AVAILABLE_BALANCE');
  });

  it('14 & 15. Concurrent withdrawals cannot spend same balance twice, and rejection releases reserved funds', async () => {
    const pub = await loginAs('user@pracharsetu.in');
    const admin = await loginAs('admin@pracharsetu.in');

    const pmRes = await request(app)
      .post('/api/wallet/payout-methods')
      .set('Authorization', `Bearer ${pub.token}`)
      .send({ type: 'upi', accountHolderName: 'Aarav Kulkarni', upiHandle: 'aarav@okicici' });
    const methodId = pmRes.body.data[0].id as string;

    // Credit ₹100 available (total available = ₹110 = 11000 paise)
    db.state.rewardTransactions.set('rew_avail_100', {
      id: 'rew_avail_100',
      userId: 'usr_pub_1',
      campaignId: 'cmp_demo_pune',
      shareLinkId: 'shr_demo_1',
      metricType: 'like_milestone',
      milestoneNumber: 12,
      amountPaise: 10000,
      status: 'available',
      statusReason: 'Approved',
      availableAt: new Date().toISOString(),
      idempotencyKey: 'test:avail:100',
      actorUserId: admin.user.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Two concurrent ₹100 withdrawal requests when available is ₹110 -> only ONE can succeed
    const [w1, w2] = await Promise.all([
      request(app)
        .post('/api/withdrawals')
        .set('Authorization', `Bearer ${pub.token}`)
        .send({ amountPaise: 10000, payoutMethodId: methodId }),
      request(app)
        .post('/api/withdrawals')
        .set('Authorization', `Bearer ${pub.token}`)
        .send({ amountPaise: 10000, payoutMethodId: methodId }),
    ]);

    const succeeded = [w1, w2].filter((r) => r.status === 201);
    const rejected = [w1, w2].filter((r) => r.status === 400);
    expect(succeeded).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const withdrawalId = succeeded[0]!.body.data.id as string;
    const walletAfterReserve = await request(app)
      .get('/api/wallet/me')
      .set('Authorization', `Bearer ${pub.token}`);
    expect(walletAfterReserve.body.data.wallet.availablePaise).toBe(1000);
    expect(walletAfterReserve.body.data.wallet.reservedForWithdrawalPaise).toBe(10000);

    // Admin rejects withdrawal -> reserved ₹100 returns to available balance
    const rejectRes = await request(app)
      .post(`/api/withdrawals/${withdrawalId}/process`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ action: 'reject', reason: 'UPI verification mismatch' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.status).toBe('rejected');

    const walletAfterReject = await request(app)
      .get('/api/wallet/me')
      .set('Authorization', `Bearer ${pub.token}`);
    expect(walletAfterReject.body.data.wallet.availablePaise).toBe(11000);
    expect(walletAfterReject.body.data.wallet.reservedForWithdrawalPaise).toBe(0);
  });

  it('16. Admin adjustments create immutable audit records', async () => {
    const admin = await loginAs('admin@pracharsetu.in');
    const beforeLogs = db.state.adminAuditLogs.length;

    const adjRes = await request(app)
      .post('/api/admin/businesses/biz_demo_1/tokens')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ amount: 15, reason: 'Goodwill token credit for Diwali onboarding' });
    expect(adjRes.status).toBe(200);

    const logsRes = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.length).toBeGreaterThan(beforeLogs);
    expect(logsRes.body.data[0].action).toBe('BUSINESS_TOKENS_ADJUSTED');
    expect(logsRes.body.data[0].reason).toContain('Goodwill token credit');
  });

  it('17. Location filters return only eligible campaigns', async () => {
    const puneFeed = await request(app).get('/api/posts?cityId=loc_city_pune').set(PUNE_GEO_HEADERS);
    expect(puneFeed.status).toBe(200);
    const puneIds = (puneFeed.body.data as Array<{ campaignId: string }>).map((p) => p.campaignId);
    expect(puneIds).toContain('cmp_demo_pune');
    expect(puneIds).toContain('cmp_demo_allindia');
    expect(puneIds).not.toContain('cmp_demo_blr');

    const blrFeed = await request(app).get('/api/posts?stateId=loc_ka').set(PUNE_GEO_HEADERS);
    expect(blrFeed.status).toBe(200);
    const blrIds = (blrFeed.body.data as Array<{ campaignId: string | null }>).map((p) => p.campaignId);
    expect(blrIds).toContain('cmp_demo_blr');
    expect(blrIds).toContain('cmp_demo_allindia');
    expect(blrIds).not.toContain('cmp_demo_pune');
  });

  it('18. Active business user can generate prompt-free occasion poster/video at 25/50/100 tokens & publish directly to feed', async () => {
    const biz = await loginAs('business@pracharsetu.in');
    const beforeBal = db.state.businesses.get('biz_demo_1')!.tokenBalance; // 499

    // Standard wishing poster without any description (25 tokens)
    const wishRes = await request(app)
      .post('/api/ai/generate')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        occasionName: 'Diwali',
        intent: 'wishing',
        outputType: 'image_standard',
        dimensions: '1:1',
      });
    expect(wishRes.status).toBe(201);
    expect(wishRes.body.data.creative.tokenCost).toBe(25);
    expect(wishRes.body.data.creative.providerUsed).toBe('nano-banana-3');
    expect(wishRes.body.data.tokenBalance).toBe(beforeBal - 25);

    // High-quality thank-you poster without description (50 tokens)
    const tyRes = await request(app)
      .post('/api/ai/generate')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        occasionName: 'Ganesh Chaturthi',
        intent: 'thank_you',
        outputType: 'image_premium',
        dimensions: '4:5',
      });
    expect(tyRes.status).toBe(201);
    expect(tyRes.body.data.creative.tokenCost).toBe(50);
    expect(tyRes.body.data.creative.inputFields.headline).toMatch(/Thank You/i);
    expect(tyRes.body.data.tokenBalance).toBe(beforeBal - 75);

    // Short video via Nano Banana 3 (100 tokens)
    const vidRes = await request(app)
      .post('/api/ai/generate')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        occasionName: 'Birthday',
        intent: 'celebration',
        outputType: 'video_short',
        dimensions: '9:16',
      });
    expect(vidRes.status).toBe(201);
    expect(vidRes.body.data.creative.tokenCost).toBe(100);
    expect(vidRes.body.data.creative.mediaType).toBe('video');
    expect(vidRes.body.data.tokenBalance).toBe(beforeBal - 175);

    // Direct publish to feed without manual admin approval
    const pubPost = await request(app)
      .post(`/api/ai/creatives/${wishRes.body.data.creative.id}/publish`)
      .set('Authorization', `Bearer ${biz.token}`);
    expect(pubPost.status).toBe(201);
    expect(pubPost.body.data.authorHandle).toBe('rajesh.joshi');
    expect(pubPost.body.data.isPublished).toBe(true);
    expect(pubPost.body.data.slug).toBeTruthy();

    // Editorial illustrated Merry Christmas poster includes illustrated scene plate, gold foil headline & city ribbon
    const xmasDraft = await request(app)
      .post('/api/ai/generate')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        occasionName: 'Merry Christmas',
        intent: 'wishing',
        outputType: 'image_standard',
        dimensions: '4:5',
        saveAsDraft: true,
        inputFields: { locationText: 'Sangli, Maharashtra' },
      });
    expect(xmasDraft.status).toBe(201);
    expect(xmasDraft.body.data.creative.inputFields.headline).toBe('Merry Christmas');
    expect(xmasDraft.body.data.creative.inputFields.locationText).toBe('SANGLI, MAHARASHTRA');
    const svgRes = await request(app).get(xmasDraft.body.data.creative.generatedImageUrl);
    expect(svgRes.status).toBe(200);
    const svgBody = svgRes.text || svgRes.body.toString('utf8');
    expect(svgBody).toContain('data:image/jpeg;base64,');
    expect(svgBody).toContain('MERRY');
    expect(svgBody).toContain('CHRISTMAS');
    expect(svgBody).toContain('SANGLI, MAHARASHTRA');

    // Independence Day uses Indian Tricolor Flag colors (#FF9933, #FFFFFF, #138808) & Ashoka Chakra (#000080)
    const indDraft = await request(app)
      .post('/api/ai/generate')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        occasionName: 'Independence Day',
        intent: 'wishing',
        outputType: 'image_standard',
        dimensions: '4:5',
        saveAsDraft: true,
        inputFields: { locationText: 'Sangli, Maharashtra' },
      });
    expect(indDraft.status).toBe(201);
    expect(indDraft.body.data.creative.inputFields.headline).toBe('Independence Day');
    const indSvgRes = await request(app).get(indDraft.body.data.creative.generatedImageUrl);
    const indSvg = indSvgRes.text || indSvgRes.body.toString('utf8');
    expect(indSvg).toContain('#FF9933');
    expect(indSvg).toContain('#138808');
    expect(indSvg).toContain('#000080');
    expect(indSvg).toContain('INDEPENDENCE');

    // Lakshmi Poojan uses traditional maroon-gold shrine theme with Mata Lakshmi lotus & divine aura
    const lakshmiDraft = await request(app)
      .post('/api/ai/generate')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        occasionName: 'Lakshmi Poojan',
        intent: 'wishing',
        outputType: 'image_standard',
        dimensions: '4:5',
        saveAsDraft: true,
        inputFields: { locationText: 'Sangli, Maharashtra' },
      });
    expect(lakshmiDraft.status).toBe(201);
    expect(lakshmiDraft.body.data.creative.inputFields.headline).toBe('Lakshmi Poojan');
    const lakSvgRes = await request(app).get(lakshmiDraft.body.data.creative.generatedImageUrl);
    const lakSvg = lakSvgRes.text || lakSvgRes.body.toString('utf8');
    expect(lakSvg).toContain('divineAura');
    expect(lakSvg).toContain('#4A060B');
    expect(lakSvg).toContain('LAKSHMI');
    expect(lakSvg).toContain('POOJAN');

    // Holi uses distinct bright gulal splash palette (ivory + magenta + yellow + teal)
    const holiDraft = await request(app)
      .post('/api/ai/generate')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        occasionName: 'Holi',
        intent: 'wishing',
        outputType: 'image_standard',
        dimensions: '4:5',
        saveAsDraft: true,
      });
    expect(holiDraft.status).toBe(201);
    const holiSvgRes = await request(app).get(holiDraft.body.data.creative.generatedImageUrl);
    const holiSvg = holiSvgRes.text || holiSvgRes.body.toString('utf8');
    expect(holiSvg).toContain('#EC4899');
    expect(holiSvg).toContain('#FACC15');
    expect(holiSvg).toContain('#0D9488');
  });

  it('19. Package subscription uses Yogi UPI Scan & Pay, blocks sandbox/duplicate UTR, validates amount, and credits 1 Rs = 1 Token after approval', async () => {
    const biz = await loginAs('business@pracharsetu.in');
    const admin = await loginAs('admin@pracharsetu.in');
    const startTokens = db.state.businesses.get('biz_demo_1')!.tokenBalance;

    const orderRes = await request(app)
      .post('/api/payments/orders')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        purpose: 'subscription',
        referenceId: 'plan_starter',
      });
    expect(orderRes.status).toBe(201);
    const order = orderRes.body.data;
    expect(order.metadata?.youpiSession?.merchantVpa).toBe('sid08022022@okaxis');
    expect(order.metadata?.youpiSession?.upiUri).toMatch(/^upi:\/\/pay\?pa=sid08022022%40okaxis/);
    expect(order.metadata?.youpiSession?.qrDataUrl).toMatch(/^data:image\/png;base64,/);

    // Sandbox auto-approval bypass is blocked
    const sandboxBypassRes = await request(app)
      .post('/api/payments/validate-and-approve')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        providerOrderId: order.providerOrderId,
        paymentMethod: 'sandbox',
        paidAmountPaise: 19900,
      });
    expect(sandboxBypassRes.status).toBe(400);
    expect(sandboxBypassRes.body.error.code).toBe('YOGI_UPI_SCAN_REQUIRED');

    // Reject wrong payment amount
    const mismatchRes = await request(app)
      .post('/api/payments/validate-and-approve')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        providerOrderId: order.providerOrderId,
        paymentMethod: 'yogi_upi',
        upiUtrReference: 'UTR9988776655',
        paidAmountPaise: 10000,
      });
    expect(mismatchRes.status).toBe(400);

    // Submit valid Yogi UPI UTR -> enters pending_approval without premature token credit
    const utrRes = await request(app)
      .post('/api/payments/validate-and-approve')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        providerOrderId: order.providerOrderId,
        paymentMethod: 'yogi_upi',
        upiUtrReference: 'UTR9988776655',
        paidAmountPaise: 19900,
      });
    expect(utrRes.status).toBe(200);
    expect(utrRes.body.data.subscription.status).toBe('pending_approval');
    expect(db.state.businesses.get('biz_demo_1')!.tokenBalance).toBe(startTokens);

    // Admin analytics reflects ₹199 as pending bank UTR verification before approval
    const pendingAnalytics = await request(app)
      .get('/api/analytics/admin')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(pendingAnalytics.status).toBe(200);
    expect(pendingAnalytics.body.data.summary.adminUpiPendingPaise).toBe(19900);
    expect(pendingAnalytics.body.data.summary.adminUpiPendingCount).toBe(1);

    // Duplicate UTR on another order must be rejected (409 DUPLICATE_UTR)
    const order2Res = await request(app)
      .post('/api/payments/orders')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        purpose: 'token_topup',
        referenceId: 'topup_50',
        customAmountPaise: 5000,
      });
    expect(order2Res.status).toBe(201);
    const dupUtrRes = await request(app)
      .post('/api/payments/validate-and-approve')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        providerOrderId: order2Res.body.data.providerOrderId,
        paymentMethod: 'yogi_upi',
        upiUtrReference: 'UTR9988776655',
        paidAmountPaise: 5000,
      });
    expect(dupUtrRes.status).toBe(409);
    expect(dupUtrRes.body.error.code).toBe('DUPLICATE_UTR');

    // Super Admin approves -> credits exact 199 tokens (₹1 = 1 Token)
    const approveRes = await request(app)
      .post(`/api/subscriptions/${utrRes.body.data.subscription.id}/approve`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ decision: 'approve', reason: 'Verified Yogi UPI UTR credit in bank statement' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('active');
    expect(db.state.businesses.get('biz_demo_1')!.tokenBalance).toBe(startTokens + 199);

    // After approval, Admin UPI Account Ledger reflects ₹199 as verified received amount
    const paidAnalytics = await request(app)
      .get('/api/analytics/admin')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(paidAnalytics.status).toBe(200);
    expect(paidAnalytics.body.data.summary.adminUpiCollectedPaise).toBe(19900);
    expect(paidAnalytics.body.data.summary.adminUpiPaidCount).toBe(1);
    expect(paidAnalytics.body.data.summary.adminUpiPendingPaise).toBe(0);
  });

  it('20. Admin Console is moderation-only (blocked from creating/publishing) and audits hide/restore/permanent delete', async () => {
    const admin = await loginAs('admin@pracharsetu.in');

    // Admin CANNOT generate creatives, publish creatives, or create campaigns
    const genRes = await request(app)
      .post('/api/ai/generate')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ occasionName: 'Diwali', outputType: 'image_standard', dimensions: '1:1' });
    expect(genRes.status).toBe(403);

    const cmpRes = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ title: 'Admin Post Attempt' });
    expect(cmpRes.status).toBe(403);

    // Admin CAN list, hide, restore, and permanently delete posts with audit logging
    const postsList = await request(app)
      .get('/api/admin/posts')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(postsList.status).toBe(200);
    expect((postsList.body.data as unknown[]).length).toBeGreaterThan(0);

    const hideRes = await request(app)
      .patch('/api/admin/posts/pst_organic_ganesh/moderate')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ action: 'hide', reason: 'Policy compliance check' });
    expect(hideRes.status).toBe(200);
    expect(hideRes.body.data.isPublished).toBe(false);
    expect(hideRes.body.data.moderationStatus).toBe('hidden');

    const restoreRes = await request(app)
      .patch('/api/admin/posts/pst_organic_ganesh/moderate')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ action: 'restore', reason: 'Cleared policy review' });
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.data.isPublished).toBe(true);

    const delRes = await request(app)
      .delete('/api/admin/posts/pst_organic_ganesh?reason=Permanent+moderation+removal')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(delRes.status).toBe(200);
    expect(db.state.posts.has('pst_organic_ganesh')).toBe(false);

    const logs = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${admin.token}`);
    const actions = (logs.body.data as Array<{ action: string }>).map((l) => l.action);
    expect(actions).toContain('POST_HIDE');
    expect(actions).toContain('POST_RESTORE');
    expect(actions).toContain('POST_PERMANENTLY_DELETED');
  });

  it('21. Business owner publishes directly without approval, while expired subscriptions block creation/editing/publishing and keep existing posts', async () => {
    const biz = await loginAs('business@pracharsetu.in');

    // Direct publishing without admin approval (zero-budget promo post)
    const directRes = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        title: 'Direct Publish Immediate Promo',
        description: 'Immediate business promotion visible without waiting for admin approval.',
        category: 'Festival',
        creativeUrl: '/uploads/seed/diwali-wishing.jpg',
        ctaText: 'Visit Store',
        startsAt: new Date(Date.now() - 60_000).toISOString(),
        endsAt: new Date(Date.now() + 10 * 86400_000).toISOString(),
        targetScope: 'all_india',
        targetLocationIds: [],
        rewardEnabled: false,
        budgetPaise: 0,
      });
    expect(directRes.status).toBe(201);
    expect(directRes.body.data.campaign.status).toBe('active');
    expect(directRes.body.data.post.isPublished).toBe(true);
    const publishedPostId = directRes.body.data.post.id as string;

    // Schedule a future post while active
    const futureRes = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        title: 'Scheduled Future Promo',
        description: 'Scheduled campaign that must wait for start time and active subscription.',
        category: 'Festival',
        creativeUrl: '/uploads/seed/diwali-wishing.jpg',
        ctaText: 'Explore',
        startsAt: new Date(Date.now() + 3600_000).toISOString(),
        endsAt: new Date(Date.now() + 10 * 86400_000).toISOString(),
        targetScope: 'all_india',
        targetLocationIds: [],
        rewardEnabled: false,
        budgetPaise: 0,
      });
    expect(futureRes.status).toBe(201);
    expect(futureRes.body.data.campaign.status).toBe('scheduled');
    expect(futureRes.body.data.post.isPublished).toBe(false);

    // Expire sub_demo_1 and verify startsAt passing does NOT publish scheduled post
    const sub = db.state.businessSubscriptions.get('sub_demo_1')!;
    sub.expiresAt = new Date(Date.now() - 60_000).toISOString();
    const schedCmp = db.state.campaigns.get(futureRes.body.data.campaign.id)!;
    schedCmp.startsAt = new Date(Date.now() - 10_000).toISOString();

    const feedRes = await request(app).get('/api/posts?limit=50').set(PUNE_GEO_HEADERS);
    const feedIds = (feedRes.body.data as Array<{ id: string }>).map((p) => p.id);
    // Existing published post stays visible!
    expect(feedIds).toContain(publishedPostId);
    // Scheduled post stays unpublished because subscription expired!
    expect(feedIds).not.toContain(futureRes.body.data.post.id);

    // Creation, editing, and publishing all return 403 SUBSCRIPTION_EXPIRED
    const blockedGen = await request(app)
      .post('/api/ai/generate')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({ occasionName: 'Holi', outputType: 'image_standard', dimensions: '1:1' });
    expect(blockedGen.status).toBe(403);
    expect(blockedGen.body.error.code).toBe('SUBSCRIPTION_EXPIRED');

    const blockedEdit = await request(app)
      .patch(`/api/campaigns/${futureRes.body.data.campaign.id}`)
      .set('Authorization', `Bearer ${biz.token}`)
      .send({ title: 'Should Fail While Expired' });
    expect(blockedEdit.status).toBe(403);

    const blockedPublish = await request(app)
      .post(`/api/campaigns/${futureRes.body.data.campaign.id}/publish`)
      .set('Authorization', `Bearer ${biz.token}`);
    expect(blockedPublish.status).toBe(403);
  });

  it('22. Public user is blocked from post/campaign creation and Public-to-Business conversion preserves login, referrals, and wallet', async () => {
    const pub = await loginAs('user@pracharsetu.in');

    // Public user cannot generate, publish, or create campaigns
    const pubGen = await request(app)
      .post('/api/ai/generate')
      .set('Authorization', `Bearer ${pub.token}`)
      .send({ occasionName: 'Diwali', outputType: 'image_standard', dimensions: '1:1' });
    expect(pubGen.status).toBe(403);

    const pubCreateCamp = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${pub.token}`)
      .send({});
    expect(pubCreateCamp.status).toBe(403);

    const beforeWallet = db.state.userWallets.get('usr_pub_1')!;
    expect(beforeWallet.availablePaise).toBe(1000);
    expect(beforeWallet.pendingReviewPaise).toBe(1000);
    const beforeUserCount = db.state.users.size;

    // Step 1: Save business onboarding details on same account (does NOT unlock publishing yet)
    const upgradeRes = await request(app)
      .post('/api/users/me/upgrade-to-business')
      .set('Authorization', `Bearer ${pub.token}`)
      .send({
        name: 'Aarav Artisan Studio',
        categoryId: 'cat_retail',
        description: 'Handmade stationery & festival cards',
        contactEmail: 'user@pracharsetu.in',
        contactPhone: '9800000003',
        addressLine: 'Kothrud, Pune 411038',
      });
    expect(upgradeRes.status).toBe(200);
    expect(upgradeRes.body.data.publishingEnabled).toBe(false);
    expect(upgradeRes.body.data.user.role).toBe('public');

    // Publishing still blocked before subscription activation
    const preSubCreate = await request(app)
      .post('/api/ai/generate')
      .set('Authorization', `Bearer ${pub.token}`)
      .send({ occasionName: 'Diwali', outputType: 'image_standard', dimensions: '1:1' });
    expect(preSubCreate.status).toBe(403);

    // Step 2: Purchase & validate business subscription via Yogi UPI Scan & Pay
    const admin = await loginAs('admin@pracharsetu.in');
    const orderRes = await request(app)
      .post('/api/payments/orders')
      .set('Authorization', `Bearer ${pub.token}`)
      .send({ purpose: 'subscription', referenceId: 'plan_starter' });
    expect(orderRes.status).toBe(201);

    const validateRes = await request(app)
      .post('/api/payments/validate-and-approve')
      .set('Authorization', `Bearer ${pub.token}`)
      .send({
        providerOrderId: orderRes.body.data.providerOrderId,
        paymentMethod: 'yogi_upi',
        upiUtrReference: 'UTRCONV12345',
        paidAmountPaise: 19900,
      });
    expect(validateRes.status).toBe(200);
    expect(validateRes.body.data.subscription.status).toBe('pending_approval');

    // AI Studio remains blocked (403) until Admin validates payment and activates subscription
    const stillBlockedGen = await request(app)
      .post('/api/ai/generate')
      .set('Authorization', `Bearer ${pub.token}`)
      .send({ occasionName: 'Diwali', outputType: 'image_standard', dimensions: '1:1' });
    expect(stillBlockedGen.status).toBe(403);

    // Admin validates payment -> promotes SAME user ID to 'business' & unlocks tokens
    const approveRes = await request(app)
      .post(`/api/subscriptions/${validateRes.body.data.subscription.id}/approve`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ decision: 'approve', reason: 'Verified Yogi UPI payment for conversion' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('active');

    // Same user ID promoted to business; zero duplicate user accounts; referrals & wallet intact!
    expect(db.state.users.size).toBe(beforeUserCount);
    const upgradedUser = db.state.users.get('usr_pub_1')!;
    expect(upgradedUser.role).toBe('business');
    expect(db.state.shareLinks.get('shr_demo_1')!.sharerUserId).toBe('usr_pub_1');
    const walletAfter = await request(app)
      .get('/api/wallet/me')
      .set('Authorization', `Bearer ${pub.token}`);
    expect(walletAfter.body.data.wallet.availablePaise).toBe(1000);
    expect(walletAfter.body.data.wallet.pendingReviewPaise).toBe(1000);
    expect(walletAfter.body.data.wallet.approvedPaise).toBe(1000);

    // Now business studio works immediately!
    const unlockedGen = await request(app)
      .post('/api/ai/generate')
      .set('Authorization', `Bearer ${pub.token}`)
      .send({ occasionName: 'Diwali', outputType: 'image_standard', dimensions: '1:1' });
    expect(unlockedGen.status).toBe(201);
  });

  it('23. Opaque referral URLs (/post/slug?ref=...&share=...) attribute likes & comments, enforce single-level A->B->C re-shares, and keep comments non-monetary', async () => {
    const userA = await loginAs('user@pracharsetu.in');

    // User A shares campaign post -> URL includes opaque ref + share, never userId/phone
    const shareARes = await request(app)
      .post('/api/referrals/share')
      .set('Authorization', `Bearer ${userA.token}`)
      .set(PUNE_GEO_HEADERS)
      .send({ campaignId: 'cmp_demo_blr', postId: 'pst_demo_blr' });
    expect(shareARes.status).toBe(201);
    const sharePathA = shareARes.body.data.sharePath as string;
    const shareCodeA = shareARes.body.data.code as string;
    const refCodeA = shareARes.body.data.referralCode as string;
    expect(sharePathA).toMatch(/^\/post\/.+\?ref=PS[A-Z0-9]+&share=.+/);
    expect(sharePathA).not.toContain('usr_pub_1');
    expect(sharePathA).not.toContain('9800000003');

    // User B opens link -> registers -> likes & comments -> attributed to User A!
    await request(app)
      .post(`/api/referrals/visit/${shareCodeA}`)
      .send({ visitorSessionId: 'vs_user_b', refCode: refCodeA });

    const regB = await request(app).post('/api/auth/register').send({
      name: 'User B',
      email: 'userb_ref@example.com',
      phone: '9876500011',
      password: 'Password@123',
      role: 'public',
      visitorSessionId: 'vs_user_b',
      shareCode: shareCodeA,
    });
    expect(regB.status).toBe(201);
    const tokenB = regB.body.data.accessToken as string;

    const likeB = await request(app)
      .post('/api/engagements/like')
      .set('Authorization', `Bearer ${tokenB}`)
      .set(PUNE_GEO_HEADERS)
      .send({
        postId: 'pst_demo_blr',
        campaignId: 'cmp_demo_blr',
        visitorSessionId: 'vs_user_b',
        shareCode: shareCodeA,
        refCode: refCodeA,
      });
    expect(likeB.status).toBe(200);
    expect(likeB.body.data.attributedSharerUserId).toBe(userA.user.id);

    const commentB = await request(app)
      .post('/api/posts/pst_demo_blr/comments')
      .set('Authorization', `Bearer ${tokenB}`)
      .set(PUNE_GEO_HEADERS)
      .send({
        body: 'Loving these festive sarees!',
        visitorSessionId: 'vs_user_b',
        shareCode: shareCodeA,
        refCode: refCodeA,
      });
    expect(commentB.status).toBe(201);
    expect(commentB.body.data.userId).toBe(regB.body.data.user.id);
    expect(commentB.body.data.attributedSharerUserId).toBe(userA.user.id);

    // Comments tracked in analytics for A, and generate ZERO automatic monetary rewards!
    const analyticsA = await request(app)
      .get('/api/analytics/public')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(analyticsA.body.data.summary.validAttributedLikes).toBe(1);
    expect(analyticsA.body.data.summary.validAttributedComments).toBe(1);
    const blrRewardsForA = [...db.state.rewardTransactions.values()].filter(
      (r) => r.userId === userA.user.id && r.campaignId === 'cmp_demo_blr',
    );
    expect(blrRewardsForA).toHaveLength(0);

    // Re-share by User B -> new share link for User B; User C engages -> attributed to User B ONLY!
    const shareBRes = await request(app)
      .post('/api/referrals/share')
      .set('Authorization', `Bearer ${tokenB}`)
      .set(PUNE_GEO_HEADERS)
      .send({ campaignId: 'cmp_demo_blr', postId: 'pst_demo_blr' });
    expect(shareBRes.status).toBe(201);
    const shareCodeB = shareBRes.body.data.code as string;
    expect(shareCodeB).not.toBe(shareCodeA);

    const regC = await request(app).post('/api/auth/register').send({
      name: 'User C',
      email: 'userc_ref@example.com',
      phone: '9876500022',
      password: 'Password@123',
      role: 'public',
      visitorSessionId: 'vs_user_c',
      shareCode: shareCodeB,
    });
    const tokenC = regC.body.data.accessToken as string;

    const likeC = await request(app)
      .post('/api/engagements/like')
      .set('Authorization', `Bearer ${tokenC}`)
      .set(PUNE_GEO_HEADERS)
      .send({
        postId: 'pst_demo_blr',
        campaignId: 'cmp_demo_blr',
        visitorSessionId: 'vs_user_c',
        shareCode: shareCodeB,
      });
    expect(likeC.status).toBe(200);
    expect(likeC.body.data.attributedSharerUserId).toBe(regB.body.data.user.id);

    const analyticsAAfter = await request(app)
      .get('/api/analytics/public')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(analyticsAAfter.body.data.summary.validAttributedLikes).toBe(1); // still 1, not 2!

    // Bot user-agent is rejected on likes & comments
    const botLike = await request(app)
      .post('/api/engagements/like')
      .set('Authorization', `Bearer ${tokenB}`)
      .set(PUNE_GEO_HEADERS)
      .set('User-Agent', 'Mozilla/5.0 (compatible; Googlebot/2.1)')
      .send({ postId: 'pst_demo_allindia', campaignId: 'cmp_demo_allindia' });
    expect(botLike.status).toBe(400);
  });

  it('24. Admin manages Yogi UPI settings, plans, subscription lifecycles, and verified YouPI-PG webhooks', async () => {
    const admin = await loginAs('admin@pracharsetu.in');
    const biz = await loginAs('business@pracharsetu.in');

    // Update Yogi UPI Merchant VPA & verify newly created order uses updated VPA
    const settingsRes = await request(app)
      .patch('/api/admin/settings')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        reason: 'Update Yogi UPI merchant config in test',
        settings: {
          upiMerchantVpa: 'billing@okicici',
          upiMerchantName: 'PracharSetu Official',
        },
      });
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.data.upiMerchantVpa).toBe('billing@okicici');

    const customPlanRes = await request(app)
      .post('/api/subscriptions/plans')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        code: 'FEST_300',
        name: 'Festival 300',
        description: 'Festival special 300 tokens',
        pricePaise: 30000,
        billingCycleDays: 30,
        monthlyTokens: 300,
        rolloverPolicy: 'rollover',
        features: ['300 AI Tokens', 'Yogi UPI validated'],
        isEnterpriseCustom: false,
        isActive: true,
      });
    expect(customPlanRes.status).toBe(201);
    const createdPlanId = customPlanRes.body.data.id as string;

    const togglePlanRes = await request(app)
      .patch(`/api/subscriptions/plans/${createdPlanId}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ isActive: false });
    expect(togglePlanRes.status).toBe(200);
    expect(togglePlanRes.body.data.isActive).toBe(false);

    // Admin subscription lifecycle: extend_30d and expire
    const beforeExpiresMs = Date.parse(db.state.businessSubscriptions.get('sub_demo_1')!.expiresAt);
    const extendRes = await request(app)
      .patch('/api/admin/subscriptions/sub_demo_1')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ action: 'extend_30d', reason: 'Goodwill extension' });
    expect(extendRes.status).toBe(200);
    expect(Date.parse(extendRes.body.data.expiresAt)).toBeGreaterThan(beforeExpiresMs);

    const expireRes = await request(app)
      .patch('/api/admin/subscriptions/sub_demo_1')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ action: 'expire', reason: 'Policy test expiration' });
    expect(expireRes.status).toBe(200);
    expect(expireRes.body.data.status).toBe('expired');

    // Minimum transaction is ₹1 (100 paise): ₹0.50 rejected, ₹1 accepted with exact UPI URI amount=1.00
    const belowMinOrder = await request(app)
      .post('/api/payments/orders')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        purpose: 'token_topup',
        referenceId: 'topup_sub_1',
        customAmountPaise: 50,
      });
    expect(belowMinOrder.status).toBe(400);

    const minOneRupeeOrder = await request(app)
      .post('/api/payments/orders')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        purpose: 'token_topup',
        referenceId: 'topup_1',
        customAmountPaise: 100,
      });
    expect(minOneRupeeOrder.status).toBe(201);
    expect(minOneRupeeOrder.body.data.amountPaise).toBe(100);
    expect(minOneRupeeOrder.body.data.metadata.packSize).toBe(1);
    expect(minOneRupeeOrder.body.data.metadata.youpiSession.upiUri).toContain('am=1.00');

    // Verified YouPI-PG webhook validates & credits tokens idempotently
    const startTokens = db.state.businesses.get('biz_demo_1')!.tokenBalance;
    const orderRes = await request(app)
      .post('/api/payments/orders')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        purpose: 'token_topup',
        referenceId: 'topup_75',
        customAmountPaise: 7500,
      });
    expect(orderRes.status).toBe(201);
    expect(orderRes.body.data.metadata.youpiSession.merchantVpa).toBe('billing@okicici');

    const prevSecret = env.YOUPI_WEBHOOK_SECRET;
    try {
      const payload = {
        eventId: 'evt_youpi_1001',
        providerOrderId: orderRes.body.data.providerOrderId,
        utr: 'UTRYOUPI991122',
        amountPaise: 7500,
        status: 'captured' as const,
      };
      // Fail-closed: unsigned webhook rejected even when YOUPI_WEBHOOK_SECRET is unset
      env.YOUPI_WEBHOOK_SECRET = '';
      const unconfiguredWebhook = await request(app)
        .post('/api/payments/webhooks/youpi')
        .send(payload);
      expect(unconfiguredWebhook.status).toBe(400);

      env.YOUPI_WEBHOOK_SECRET = 'test-youpi-webhook-secret';
      const badWebhook = await request(app)
        .post('/api/payments/webhooks/youpi')
        .set('x-youpi-signature', 'invalid-sig')
        .send(payload);
      expect(badWebhook.status).toBe(400);

      const sig = crypto
        .createHmac('sha256', env.YOUPI_WEBHOOK_SECRET)
        .update(JSON.stringify(payload))
        .digest('hex');

      const webhookOk = await request(app)
        .post('/api/payments/webhooks/youpi')
        .set('x-youpi-signature', sig)
        .send(payload);
      expect(webhookOk.status).toBe(200);
      expect(webhookOk.body.data.duplicate).toBe(false);
      expect(db.state.businesses.get('biz_demo_1')!.tokenBalance).toBe(startTokens + 75);

      const webhookDup = await request(app)
        .post('/api/payments/webhooks/youpi')
        .set('x-youpi-signature', sig)
        .send(payload);
      expect(webhookDup.status).toBe(200);
      expect(webhookDup.body.data.duplicate).toBe(true);
      expect(db.state.businesses.get('biz_demo_1')!.tokenBalance).toBe(startTokens + 75);
    } finally {
      env.YOUPI_WEBHOOK_SECRET = prevSecret;
    }
  });

  it('25. Business Rupee Wallet tops up securely via Yogi UPI QR + UTR validation, funds campaigns atomically, supports direct UPI campaign funding, and refunds unused pool to wallet', async () => {
    const biz = await loginAs('business@pracharsetu.in');
    const admin = await loginAs('admin@pracharsetu.in');

    // Create draft reward campaign worth ₹500
    const campRes = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        title: 'Secure Wallet Campaign',
        description: 'Testing Business Rupee Wallet and direct Yogi UPI QR campaign funding.',
        category: 'Food & Sweets',
        creativeUrl: '/uploads/seed/diwali-mithai.svg',
        ctaText: 'Explore Offer',
        startsAt: new Date(Date.now() - 60_000).toISOString(),
        endsAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
        targetScope: 'cities',
        targetLocationIds: ['loc_city_pune'],
        rewardEnabled: true,
        budgetPaise: 50000,
      });
    expect(campRes.status).toBe(201);
    const campaignId = campRes.body.data.campaign.id as string;
    expect(campRes.body.data.campaign.fundedAt).toBeNull();

    // Insufficient wallet balance must fail before top-up
    const failFund = await request(app)
      .post(`/api/campaigns/${campaignId}/fund-from-wallet`)
      .set('Authorization', `Bearer ${biz.token}`);
    expect(failFund.status).toBe(400);
    expect(failFund.body.error.code).toBe('INSUFFICIENT_WALLET_BALANCE');

    // Top up ₹500 into Business Rupee Wallet via Yogi UPI QR (sid08022022@okaxis)
    const topupOrderRes = await request(app)
      .post('/api/payments/orders')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        purpose: 'business_wallet_topup',
        referenceId: 'bwallet_biz_demo_1',
        customAmountPaise: 50000,
      });
    expect(topupOrderRes.status).toBe(201);
    expect(topupOrderRes.body.data.metadata.youpiSession.merchantVpa).toBe('sid08022022@okaxis');
    expect(topupOrderRes.body.data.metadata.youpiSession.upiUri).toContain('am=500.00');

    // Submit UTR -> pending, ZERO premature wallet balance credited
    const utrSubmit = await request(app)
      .post('/api/payments/validate-and-approve')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        providerOrderId: topupOrderRes.body.data.providerOrderId,
        paymentMethod: 'yogi_upi',
        upiUtrReference: 'UTRWALLET5001',
        paidAmountPaise: 50000,
      });
    expect(utrSubmit.status).toBe(200);
    expect(db.state.businesses.get('biz_demo_1')!.walletBalancePaise).toBe(0);

    const walletPending = await request(app)
      .get('/api/businesses/me/wallet')
      .set('Authorization', `Bearer ${biz.token}`);
    expect(walletPending.status).toBe(200);
    expect(walletPending.body.data.walletBalancePaise).toBe(0);
    expect(walletPending.body.data.pendingTopupPaise).toBe(50000);

    // Admin validates UTR -> ₹500 credited safely to Business Wallet & Admin UPI ledger
    const adminApproveWallet = await request(app)
      .post(`/api/admin/payments/${utrSubmit.body.data.payment.id}/approve`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ decision: 'approve', reason: 'Verified ₹500 credit in sid08022022@okaxis' });
    expect(adminApproveWallet.status).toBe(200);
    expect(db.state.businesses.get('biz_demo_1')!.walletBalancePaise).toBe(50000);

    // Concurrent double fund attempt must debit ONLY ONCE
    const [fundA, fundB] = await Promise.all([
      request(app)
        .post(`/api/campaigns/${campaignId}/fund-from-wallet`)
        .set('Authorization', `Bearer ${biz.token}`),
      request(app)
        .post(`/api/campaigns/${campaignId}/fund-from-wallet`)
        .set('Authorization', `Bearer ${biz.token}`),
    ]);
    expect(fundA.status === 200 || fundB.status === 200).toBe(true);
    expect(db.state.businesses.get('biz_demo_1')!.walletBalancePaise).toBe(0);
    expect(db.state.campaigns.get(campaignId)!.status).toBe('active');
    expect(db.state.campaigns.get(campaignId)!.allocation.rewardPoolPaise).toBe(25000);

    // Pause + refund unused ₹250 reward pool -> credited safely back to Business Wallet
    await request(app)
      .patch(`/api/campaigns/${campaignId}`)
      .set('Authorization', `Bearer ${biz.token}`)
      .send({ status: 'paused' });
    const refundRes = await request(app)
      .post(`/api/campaigns/${campaignId}/refund`)
      .set('Authorization', `Bearer ${biz.token}`);
    expect(refundRes.status).toBe(200);
    expect(refundRes.body.data.refundedPaise).toBe(25000);
    expect(db.state.businesses.get('biz_demo_1')!.walletBalancePaise).toBe(25000);

    // Direct Yogi UPI QR campaign funding flow (no wallet balance needed)
    const camp2Res = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        title: 'Direct UPI QR Campaign',
        description: 'Direct Yogi UPI scan and pay campaign funding verification test.',
        category: 'Food & Sweets',
        creativeUrl: '/uploads/seed/diwali-mithai.svg',
        ctaText: 'Shop Now',
        startsAt: new Date(Date.now() - 60_000).toISOString(),
        endsAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
        targetScope: 'cities',
        targetLocationIds: ['loc_city_pune'],
        rewardEnabled: true,
        budgetPaise: 20000,
      });
    const camp2Id = camp2Res.body.data.campaign.id as string;
    const directOrder = await request(app)
      .post('/api/payments/orders')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        purpose: 'campaign_funding',
        referenceId: camp2Id,
      });
    expect(directOrder.status).toBe(201);
    expect(directOrder.body.data.metadata.youpiSession.merchantVpa).toBe('sid08022022@okaxis');

    const directUtr = await request(app)
      .post('/api/payments/validate-and-approve')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        providerOrderId: directOrder.body.data.providerOrderId,
        paymentMethod: 'yogi_upi',
        upiUtrReference: 'UTRCAMP2002',
        paidAmountPaise: 20000,
      });
    expect(directUtr.status).toBe(200);
    expect(db.state.campaigns.get(camp2Id)!.fundedAt).toBeNull();

    const adminApproveCamp = await request(app)
      .post(`/api/admin/payments/${directUtr.body.data.payment.id}/approve`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ decision: 'approve', reason: 'Verified ₹200 direct campaign fund UTR' });
    expect(adminApproveCamp.status).toBe(200);
    expect(db.state.campaigns.get(camp2Id)!.fundedAt).toBeTruthy();
    expect(db.state.campaigns.get(camp2Id)!.status).toBe('active');
  });

  it('26. Public feed is viewable without login, while like, comment, and share strictly return 401 when unauthenticated', async () => {
    const feedRes = await request(app).get('/api/posts').set(PUNE_GEO_HEADERS);
    expect(feedRes.status).toBe(200);
    expect(feedRes.body.data.length).toBeGreaterThan(0);

    const postId = feedRes.body.data[0].id as string;

    const likeRes = await request(app)
      .post('/api/engagements/like')
      .send({ postId });
    expect(likeRes.status).toBe(401);

    const commentRes = await request(app)
      .post(`/api/posts/${postId}/comments`)
      .send({ body: 'Guest comment attempt' });
    expect(commentRes.status).toBe(401);

    const shareRes = await request(app)
      .post('/api/referrals/share')
      .send({ postId });
    expect(shareRes.status).toBe(401);
  });

  it('27. YouPI webhook blocks cross-order UTR replay, UTR submit records 24h SLA, and Admin Treasury totals stay exact', async () => {
    const biz = await loginAs('business@pracharsetu.in');
    const admin = await loginAs('admin@pracharsetu.in');
    const pub = await loginAs('user@pracharsetu.in');

    const prevSecret = env.YOUPI_WEBHOOK_SECRET;
    env.YOUPI_WEBHOOK_SECRET = 'test-youpi-webhook-secret-12345';

    try {
      // Order 1: ₹100 token top-up + UTR submitted -> status authorized + 24h verification SLA metadata
      const o1 = await request(app)
        .post('/api/payments/orders')
        .set('Authorization', `Bearer ${biz.token}`)
        .send({
          businessId: 'biz_demo_1',
          purpose: 'token_topup',
          referenceId: 'topup_100',
          customAmountPaise: 10000,
        });
      expect(o1.status).toBe(201);

      const submit1 = await request(app)
        .post('/api/payments/validate-and-approve')
        .set('Authorization', `Bearer ${biz.token}`)
        .send({
          providerOrderId: o1.body.data.providerOrderId,
          paymentMethod: 'yogi_upi',
          upiUtrReference: 'UTRWEBHOOK101',
          paidAmountPaise: 10000,
        });
      expect(submit1.status).toBe(200);
      expect(submit1.body.data.payment.status).toBe('authorized');
      expect(submit1.body.data.payment.metadata.verificationSlaHours).toBe(24);

      // Order 2: ₹100 token top-up (no UTR submitted yet)
      const o2 = await request(app)
        .post('/api/payments/orders')
        .set('Authorization', `Bearer ${biz.token}`)
        .send({
          businessId: 'biz_demo_1',
          purpose: 'token_topup',
          referenceId: 'topup_100',
          customAmountPaise: 10000,
        });
      expect(o2.status).toBe(201);

      // Cross-order replay using Order 1's UTR on Order 2 MUST return 409 DUPLICATE_UTR
      const replayPayload = {
        eventId: 'evt_replay_utr_2',
        providerOrderId: o2.body.data.providerOrderId as string,
        utr: 'UTRWEBHOOK101',
        amountPaise: 10000,
        status: 'captured',
      };
      const replaySig = crypto
        .createHmac('sha256', env.YOUPI_WEBHOOK_SECRET)
        .update(JSON.stringify(replayPayload))
        .digest('hex');

      const replayRes = await request(app)
        .post('/api/payments/webhooks/youpi')
        .set('x-youpi-signature', replaySig)
        .send(replayPayload);
      expect(replayRes.status).toBe(409);
      expect(replayRes.body.error.code).toBe('DUPLICATE_UTR');

      // Matching UTR on Order 1 succeeds and marks it paid
      const okPayload = {
        eventId: 'evt_ok_utr_1',
        providerOrderId: o1.body.data.providerOrderId as string,
        utr: 'UTRWEBHOOK101',
        amountPaise: 10000,
        status: 'captured',
      };
      const okSig = crypto
        .createHmac('sha256', env.YOUPI_WEBHOOK_SECRET)
        .update(JSON.stringify(okPayload))
        .digest('hex');

      const okRes = await request(app)
        .post('/api/payments/webhooks/youpi')
        .set('x-youpi-signature', okSig)
        .send(okPayload);
      expect(okRes.status).toBe(200);
      expect(okRes.body.data.payment.status).toBe('paid');

      // Reserve a ₹100 withdrawal and verify Admin Treasury totals
      const pmRes = await request(app)
        .post('/api/wallet/payout-methods')
        .set('Authorization', `Bearer ${pub.token}`)
        .send({ type: 'upi', accountHolderName: 'Aarav', upiHandle: 'aarav@okaxis' });
      db.state.rewardTransactions.set('rew_treasury_test', {
        id: 'rew_treasury_test',
        userId: 'usr_pub_1',
        campaignId: 'cmp_demo_pune',
        shareLinkId: 'shr_demo_1',
        metricType: 'like_milestone',
        milestoneNumber: 77,
        amountPaise: 10000,
        status: 'available',
        statusReason: 'Approved',
        availableAt: new Date().toISOString(),
        idempotencyKey: 'test:treasury:100',
        actorUserId: admin.user.id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      const wRes = await request(app)
        .post('/api/withdrawals')
        .set('Authorization', `Bearer ${pub.token}`)
        .send({ amountPaise: 10000, payoutMethodId: pmRes.body.data[0].id });
      expect(wRes.status).toBe(201);

      const analyticsRes = await request(app)
        .get('/api/analytics/admin')
        .set('Authorization', `Bearer ${admin.token}`);
      expect(analyticsRes.status).toBe(200);
      const summary = analyticsRes.body.data.summary;
      expect(summary.adminTreasuryVerifiedInflowPaise).toBeGreaterThanOrEqual(10000);
      expect(summary.adminTreasuryReservedPaise).toBe(10000);
      expect(summary.adminTreasuryAvailablePaise).toBe(
        Math.max(
          0,
          summary.adminTreasuryVerifiedInflowPaise -
            summary.adminTreasuryPaidOutPaise -
            summary.adminTreasuryReservedPaise,
        ),
      );
    } finally {
      env.YOUPI_WEBHOOK_SECRET = prevSecret;
    }
  });

  it('28. Mandatory Device GPS gates login/feed/like/comment/share, prioritizes default 50km & business radius first, and keeps global posts visible', async () => {
    // Missing GPS MUST return 400 GPS_LOCATION_REQUIRED across gated routes
    const loginNoGps = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'user@pracharsetu.in', password: 'Demo@1234' });
    expect(loginNoGps.status).toBe(400);
    expect(loginNoGps.body.error.code).toBe('GPS_LOCATION_REQUIRED');

    const feedNoGps = await request(app).get('/api/posts');
    expect(feedNoGps.status).toBe(400);
    expect(feedNoGps.body.error.code).toBe('GPS_LOCATION_REQUIRED');

    const pub = await loginAs('user@pracharsetu.in');
    const biz = await loginAs('business@pracharsetu.in');

    const likeNoGps = await request(app)
      .post('/api/engagements/like')
      .set('Authorization', `Bearer ${pub.token}`)
      .send({ postId: 'pst_demo_pune' });
    expect(likeNoGps.status).toBe(400);
    expect(likeNoGps.body.error.code).toBe('GPS_LOCATION_REQUIRED');

    const commentNoGps = await request(app)
      .post('/api/posts/pst_demo_pune/comments')
      .set('Authorization', `Bearer ${pub.token}`)
      .send({ body: 'No GPS comment attempt' });
    expect(commentNoGps.status).toBe(400);
    expect(commentNoGps.body.error.code).toBe('GPS_LOCATION_REQUIRED');

    const shareNoGps = await request(app)
      .post('/api/referrals/share')
      .set('Authorization', `Bearer ${pub.token}`)
      .send({ postId: 'pst_demo_pune' });
    expect(shareNoGps.status).toBe(400);
    expect(shareNoGps.body.error.code).toBe('GPS_LOCATION_REQUIRED');

    // Pune viewer (default radius 50 km): Pune campaign ranks FIRST; Bengaluru still visible globally below!
    const puneFeed = await request(app).get('/api/posts?lat=18.5204&lng=73.8567');
    expect(puneFeed.status).toBe(200);
    expect(puneFeed.body.meta.geo.radiusKm).toBe(50);
    const items = puneFeed.body.data as Array<{
      campaignId: string;
      distanceKm: number;
      inBusinessPriorityZone: boolean;
      inViewerRadius: boolean;
    }>;
    const puneIdx = items.findIndex((i) => i.campaignId === 'cmp_demo_pune');
    const blrIdx = items.findIndex((i) => i.campaignId === 'cmp_demo_blr');
    expect(puneIdx).toBeGreaterThanOrEqual(0);
    expect(blrIdx).toBeGreaterThan(puneIdx);
    expect(items[puneIdx]!.inBusinessPriorityZone).toBe(true);
    expect(items[blrIdx]!.inBusinessPriorityZone).toBe(false);
    expect(items[blrIdx]!.distanceKm).toBeGreaterThan(700);

    // Business creates a hyperlocal 10 km priority campaign in Pune
    const hyperRes = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({
        businessId: 'biz_demo_1',
        title: 'Hyperlocal 10km Shop Offer',
        description: 'Nearby priority range boost test — still visible globally outside 10 km.',
        category: 'Food & Sweets',
        creativeUrl: '/uploads/seed/diwali-mithai.svg',
        ctaText: 'Visit Shop',
        startsAt: new Date(Date.now() - 60_000).toISOString(),
        endsAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
        targetScope: 'cities',
        targetLocationIds: ['loc_city_pune'],
        targetRadiusKm: 10,
        geoCoordinates: { lat: 18.5204, lng: 73.8567 },
        rewardEnabled: false,
        budgetPaise: 0,
      });
    expect(hyperRes.status).toBe(201);
    const hyperPostId = hyperRes.body.data.post.id as string;

    // Viewer ~4 km away (inside 10 km priority zone)
    const nearRes = await request(app).get('/api/posts?lat=18.55&lng=73.86&radiusKm=50');
    const nearItem = (nearRes.body.data as Array<{ id: string; inBusinessPriorityZone: boolean }>).find(
      (i) => i.id === hyperPostId,
    );
    expect(nearItem?.inBusinessPriorityZone).toBe(true);

    // Viewer ~730 km away in Bengaluru (outside 10 km priority zone — STILL visible globally!)
    const farRes = await request(app).get('/api/posts?lat=12.9716&lng=77.5946&radiusKm=50');
    const farItem = (farRes.body.data as Array<{ id: string; inBusinessPriorityZone: boolean }>).find(
      (i) => i.id === hyperPostId,
    );
    expect(farItem).toBeTruthy();
    expect(farItem?.inBusinessPriorityZone).toBe(false);
  });

  it('29. Public account search returns only business/public accounts (no admin/secrets), profile returns all published posts, and Send Gratitude is removed', async () => {
    const allRes = await request(app).get('/api/users/accounts');
    expect(allRes.status).toBe(200);
    const accounts = allRes.body.data as Array<{
      handle: string;
      role: string;
      email?: string;
      phone?: string;
      passwordHash?: string;
      postsCount: number;
    }>;
    expect(accounts.length).toBeGreaterThanOrEqual(3);
    expect(accounts.every((a) => a.role === 'public' || a.role === 'business')).toBe(true);
    expect(accounts.some((a) => a.handle === 'ananya.deshmukh')).toBe(false);
    expect(accounts.every((a) => a.email === undefined && a.phone === undefined && a.passwordHash === undefined)).toBe(true);

    const searchBiz = await request(app).get('/api/users/accounts?q=kesar');
    expect(searchBiz.status).toBe(200);
    expect(searchBiz.body.data.some((a: { handle: string }) => a.handle === 'rajesh.joshi')).toBe(true);

    const profileRes = await request(app).get('/api/users/accounts/rajesh.joshi');
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.data.account.handle).toBe('rajesh.joshi');
    expect(profileRes.body.data.posts.length).toBeGreaterThanOrEqual(1);

    const adminHidden = await request(app).get('/api/users/accounts/ananya.deshmukh');
    expect(adminHidden.status).toBe(404);

    expect(db.state.campaigns.get('cmp_demo_allindia')?.ctaText).toBe('');
    expect(db.state.posts.get('pst_demo_allindia')?.ctaText).toBe('');
  });

  it('30. Custom plans removed, wishes CTAs removed, Business manages own posts, Admin edits subscriptions/plans, and State->District->Taluka->City hierarchy works', async () => {
    const admin = await loginAs('admin@pracharsetu.in');
    const biz = await loginAs('business@pracharsetu.in');
    const biz2 = await loginAs('business2@pracharsetu.in');

    // No custom/enterprise plan exposed
    const plansRes = await request(app).get('/api/subscriptions/plans');
    expect(plansRes.status).toBe(200);
    expect((plansRes.body.data as Array<{ isEnterpriseCustom: boolean }>).some((p) => p.isEnterpriseCustom)).toBe(false);

    // No wishes CTA on seeded posts
    expect(db.state.posts.get('pst_demo_pune')?.ctaText).toBe('');
    expect(db.state.posts.get('pst_demo_blr')?.ctaText).toBe('');

    // Business manages own posts (list, edit, unpublish, delete) and cannot edit another business's post
    const mineRes = await request(app).get('/api/posts/mine').set('Authorization', `Bearer ${biz.token}`);
    expect(mineRes.status).toBe(200);
    expect(mineRes.body.data.length).toBeGreaterThanOrEqual(1);

    const editOwn = await request(app)
      .patch('/api/posts/pst_demo_pune')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({ title: 'Updated Diwali Post', isPublished: false });
    expect(editOwn.status).toBe(200);
    expect(editOwn.body.data.title).toBe('Updated Diwali Post');
    expect(editOwn.body.data.isPublished).toBe(false);

    const editOther = await request(app)
      .patch('/api/posts/pst_demo_blr')
      .set('Authorization', `Bearer ${biz.token}`)
      .send({ title: 'Hijack Attempt' });
    expect(editOther.status).toBe(403);

    const delOther = await request(app)
      .delete('/api/posts/pst_demo_blr')
      .set('Authorization', `Bearer ${biz.token}`);
    expect(delOther.status).toBe(403);

    const delOwn = await request(app)
      .delete('/api/posts/pst_demo_pune')
      .set('Authorization', `Bearer ${biz.token}`);
    expect(delOwn.status).toBe(200);
    expect(db.state.posts.get('pst_demo_pune')).toBeUndefined();

    // Admin edits an existing subscription directly
    const editSub = await request(app)
      .patch('/api/admin/subscriptions/sub_demo_2')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        action: 'edit',
        planId: 'plan_growth',
        tokensAllocated: 600,
        expiresAt: new Date(Date.now() + 45 * 86400_000).toISOString(),
        status: 'active',
        reason: 'Admin upgraded subscription manually',
      });
    expect(editSub.status).toBe(200);
    expect(editSub.body.data.planId).toBe('plan_growth');
    expect(editSub.body.data.tokensAllocated).toBe(600);
    expect(biz2.user.role).toBe('business');

    // Full State -> District -> Taluka -> City hierarchy
    const distRes = await request(app)
      .post('/api/locations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Sangli', level: 'district', parentId: 'loc_mh' });
    expect(distRes.status).toBe(201);
    const sangliDistId = distRes.body.data.id as string;

    const talRes = await request(app)
      .post('/api/locations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Miraj', level: 'taluka', parentId: sangliDistId });
    expect(talRes.status).toBe(201);
    const mirajTalId = talRes.body.data.id as string;

    const cityUnderTalRes = await request(app)
      .post('/api/locations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Sangli City', level: 'city', parentId: mirajTalId });
    expect(cityUnderTalRes.status).toBe(201);
    expect(cityUnderTalRes.body.data.talukaId).toBe(mirajTalId);
    expect(cityUnderTalRes.body.data.districtId).toBe(sangliDistId);

    const cityUnderDistRes = await request(app)
      .post('/api/locations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Islampur', level: 'city', parentId: sangliDistId });
    expect(cityUnderDistRes.status).toBe(201);
    expect(cityUnderDistRes.body.data.talukaId).toBeNull();

    const treeRes = await request(app).get('/api/locations/tree');
    expect(treeRes.status).toBe(200);
    expect(treeRes.body.data.talukas.some((t: { id: string }) => t.id === mirajTalId)).toBe(true);

    // Deleting taluka with child city must fail
    const failDelParent = await request(app)
      .delete(`/api/locations/${mirajTalId}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(failDelParent.status).toBe(400);

    // Deleting leaf city succeeds, then taluka succeeds
    const delCity = await request(app)
      .delete(`/api/locations/${cityUnderTalRes.body.data.id}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(delCity.status).toBe(200);
    const delTal = await request(app)
      .delete(`/api/locations/${mirajTalId}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(delTal.status).toBe(200);
  });

  it('31. Admin analytics supports day/week/month/year/custom ranges, real daily visitors, and signup source pie chart breakdown', async () => {
    const admin = await loginAs('admin@pracharsetu.in');

    // Record 2 distinct daily visitors hitting the feed
    const v1 = await request(app)
      .get('/api/posts')
      .set(PUNE_GEO_HEADERS)
      .set('x-visitor-id', 'vis_test_alpha');
    expect(v1.status).toBe(200);
    const v2 = await request(app)
      .get('/api/posts')
      .set(PUNE_GEO_HEADERS)
      .set('x-visitor-id', 'vis_test_beta');
    expect(v2.status).toBe(200);
    // Repeat visit from same visitor today must dedupe
    await request(app)
      .get('/api/posts')
      .set(PUNE_GEO_HEADERS)
      .set('x-visitor-id', 'vis_test_alpha');

    // Register a direct user
    const regDirect = await request(app).post('/api/auth/register').send({
      name: 'Direct Joiner',
      email: 'direct.joiner@example.com',
      phone: '9876543901',
      password: 'Password@123',
      role: 'public',
    });
    expect(regDirect.status).toBe(201);
    expect(regDirect.body.data.user.signupSource).toBe('direct');

    // Insert a verified paid payment today
    const nowIso = new Date().toISOString();
    db.state.payments.set('pay_range_today', {
      id: 'pay_range_today',
      userId: 'usr_biz_1',
      businessId: 'biz_demo_1',
      purpose: 'subscription',
      referenceId: 'plan_starter',
      amountPaise: 19900,
      currency: 'INR',
      provider: 'youpi_pg',
      providerOrderId: 'order_range_today',
      providerPaymentId: 'UTRRANGE199',
      status: 'paid',
      invoiceNumber: 'INV-TEST-199',
      gstIncludedPaise: 3036,
      idempotencyKey: 'idem_range_today',
      metadata: {},
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    const dayRes = await request(app)
      .get('/api/analytics/admin?range=day')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(dayRes.status).toBe(200);
    expect(dayRes.body.data.range).toBe('day');
    expect(dayRes.body.data.summary.rangeRevenuePaise).toBe(19900);
    expect(dayRes.body.data.summary.todayVisitors).toBe(2);
    expect(dayRes.body.data.summary.rangeDailyVisitors).toBe(2);
    expect(dayRes.body.data.summary.adminTreasuryAvailablePaise).toBe(19900);

    const sources = dayRes.body.data.userSourceBreakdown as Array<{ key: string; value: number }>;
    const directSlice = sources.find((s) => s.key === 'direct');
    expect(directSlice?.value).toBeGreaterThanOrEqual(1);

    // Custom past range should exclude today's ₹199 payment
    const pastRes = await request(app)
      .get('/api/analytics/admin?range=custom&from=2020-01-01&to=2020-01-31')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(pastRes.status).toBe(200);
    expect(pastRes.body.data.summary.rangeRevenuePaise).toBe(0);
    expect(pastRes.body.data.summary.rangeDailyVisitors).toBe(0);
  });
});
