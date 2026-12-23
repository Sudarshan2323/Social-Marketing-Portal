# PracharSetu REST API Reference

Base URL (local dev): `http://localhost:5050/api` (proxied at `/api` by Vite on `http://localhost:5175`).

All responses return:
```json
{ "success": true, "data": {}, "meta": {} }
```
or on error:
```json
{ "success": false, "error": { "code": "...", "message": "...", "details": {} } }
```

## Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a `public` or `business` account with normalized location & optional referral binding.
- `POST /api/auth/login` — Login via email/phone and password; sets `httpOnly` `refresh_token` and `csrf_token` cookies and returns short-lived `accessToken`.
- `POST /api/auth/refresh` — Rotate refresh token (requires CSRF header `X-CSRF-Token` matching cookie).
- `POST /api/auth/logout` — Revoke refresh token and clear cookies.
- `GET /api/auth/me` — Get current authenticated user.
- `POST /api/auth/otp/request` — Request phone verification OTP (`mock` dev adapter).
- `POST /api/auth/otp/verify` — Verify 6-digit phone OTP challenge.

## Users (`/api/users`)
- `GET /api/users/me` — Fetch profile and preferred location.
- `PATCH /api/users/me` — Update name, phone, bio, or preferred state/district/city.
- `GET /api/users/me/export` — Export user account, wallet, shares, and notifications as JSON.
- `DELETE /api/users/me` — Suspend/deactivate account and revoke sessions.

## Locations (`/api/locations`)
- `GET /api/locations` — Filter locations by `level`, `parentId`, or `q`.
- `GET /api/locations/tree` — Full India → States → Districts → Cities hierarchy.
- `POST /api/locations` — Admin: create normalized location node.
- `PATCH /api/locations/:id` — Admin: update or toggle active state.

## Businesses (`/api/businesses`)
- `GET /api/businesses/categories` — List active business categories.
- `GET /api/businesses/me` — Business Owner: fetch owned business profile.
- `PUT /api/businesses/me` — Business Owner: create or update owned business profile.
- `GET /api/businesses/:businessId` — Business Owner/Admin: read specific owned business.
- `POST /api/businesses/:businessId/assets` — Upload validated PNG/JPEG/WebP/SVG brand assets (`<= 5 MB`).
- `DELETE /api/businesses/:businessId/assets/:assetId` — Remove brand asset.

## Templates, Occasions & Nano Banana 3 Studio (`/api/templates`, `/api/ai`, `/api/tokens`, `/api/subscriptions`)
- `GET /api/templates/occasions` & `GET /api/templates` — List active occasions and templates.
- `POST /api/templates/occasions` & `POST /api/templates` — Admin: create/edit occasions & templates.
- `GET /api/ai/capabilities` — Inspect Nano Banana 3 provider modes (`live` vs `mock`), video availability, `tokensPerRupee` (`1`), and token costs (`image_standard: 25`, `image_premium: 50`, `video_short: 100`, `caption: 1`).
- `GET /api/ai/creatives` — Any authenticated user (`public`, `business`, `admin`): list personal/business drafts and generated creatives.
- `POST /api/ai/generate` — Open to individuals & businesses; supports prompt-free occasion poster/video generation (`wishing`, `thank_you`, `celebration`, `promotion`) with no description required, atomic token reservation, and Nano Banana 3 generation (live when API key configured, procedural preview otherwise).
- `PATCH /api/ai/creatives/:id` — Update editable copy/caption fields.
- `POST /api/ai/creatives/:id/publish` — Publish creative directly to the Instagram-style public feed under the creator's individual `@handle`.
- `GET /api/tokens/config` & `GET /api/tokens/ledger` — Token cost rules (`₹1 = 1 AI Token`) and individual/business token wallet ledger.
- `GET /api/subscriptions/plans`, `GET /api/subscriptions/me`, `POST /api/subscriptions/:id/cancel`.
- `POST /api/subscriptions/plans` & `PATCH /api/subscriptions/plans/:id` — Super Admin: create and toggle subscription plans/packages (`₹1 = 1 AI Token`).
- `POST /api/subscriptions/:id/approve` — Super Admin: validate `pending_approval` Yogi UPI Scan & Pay UTR submissions (`approve` or `reject`) before activating plans and crediting tokens.
- `PATCH /api/admin/subscriptions/:id` — Super Admin: manage any subscription lifecycle (`extend_30d`, `activate`, `expire`, `cancel`) with audit log entry.

## Campaigns & Instagram-Style Feed (`/api/campaigns`, `/api/posts`)
- `GET /api/businesses/me/wallet` — Business Rupee Wallet balance, pending UPI top-up total, and append-only wallet ledger.
- `POST /api/campaigns/preview-allocation` — Preview server-verified reward pool / platform fee / AI ops split.
- `GET /api/campaigns/mine`, `POST /api/campaigns`, `POST /api/campaigns/:id/fund-from-wallet` (atomic double-entry debit from Business Rupee Wallet), `GET /api/campaigns/:id/manage`, `PATCH /api/campaigns/:id`, `POST /api/campaigns/:id/refund` (credits unused reward pool back to Business Rupee Wallet).
- `GET /api/campaigns/:id/public` — Public campaign details, business info, reward rates, terms, and viewer like state.
- `GET /api/posts` — Paginated, searchable, location- & occasion-aware feed (`q`, `occasion`, `stateId`, `districtId`, `cityId`, `category`, `rewardEnabled`) returning individual `author` identity (`@handle`, `name`, `locationLabel`) and bookmark state.
- `POST /api/posts/:postId/bookmark` — Authenticated bookmark toggle.
- `GET /api/posts/:postId/comments`, `POST /api/posts/:postId/comments`, `DELETE /api/posts/comments/:commentId`.

## Referrals, Engagement, Rewards, Wallet & Withdrawals
- `POST /api/referrals/share` — Generate non-guessable tracked share link.
- `POST /api/referrals/visit/:code` — Validate share token and record single-level referral visit.
- `GET /api/referrals/my` — List user's share links and attributed engagement.
- `POST /api/engagements/like` & `POST /api/engagements/unlike` — Unique authenticated like/unlike by `postId` or `campaignId` with milestone updates when reward-enabled.
- `POST /api/engagements/view` — Qualified active-view validation (`>=4s`, `>=50%` visibility, 1/day/viewer deduplication, bot checks) by `postId` or `campaignId`.
- `GET /api/rewards/my` & `POST /api/rewards/:id/review` (Admin review).
- `GET /api/wallet/me` & `POST /api/wallet/payout-methods` (masked UPI/bank storage).
- `GET /api/withdrawals/my`, `POST /api/withdrawals`, `POST /api/withdrawals/:id/process` (Admin).

## Payments Validation, Notifications, Moderation, Analytics & Admin
- `GET /api/payments/config`, `GET /api/payments/history`, `POST /api/payments/orders` (open to individuals & businesses; supports `customAmountPaise >= 100` / minimum ₹1 on `token_topup` and returns `metadata.youpiSession` with dynamic NPCI `upi://pay?...` Intent URI + scannable QR PNG DataURL via Yogi UPI / YouPI-PG), `POST /api/payments/validate-and-approve` (verifies exact order amount + single-use UPI UTR via `yogi_upi` or Razorpay HMAC; blocks unverified `sandbox` token bypass with `400 YOGI_UPI_SCAN_REQUIRED`; queues `pending_approval` with 0 premature tokens until validated), `POST /api/payments/webhooks/youpi` (idempotent HMAC-SHA256 `x-youpi-signature` webhook from YouPI-PG), `POST /api/payments/sandbox/confirm`, `POST /api/payments/webhooks/razorpay` (idempotent).
- `GET /api/notifications`, `POST /api/notifications/read-all`, `POST /api/notifications/:id/read`.
- `POST /api/moderation/reports`, `GET /api/moderation/reports` (Admin), `PATCH /api/moderation/reports/:id` (Admin).
- `GET /api/analytics/public`, `GET /api/analytics/business`, `GET /api/analytics/admin`.
- `GET/PATCH /api/admin/settings` (includes `upiMerchantVpa` & `upiMerchantName` for Yogi UPI QR generation), `/api/admin/users`, `/api/admin/businesses`, `/api/admin/subscriptions`, `PATCH /api/admin/subscriptions/:id`, `/api/admin/campaigns`, `/api/admin/rewards`, `/api/admin/withdrawals`, `/api/admin/payments`, `POST /api/admin/payments/:id/approve` (validate/reject pending `business_wallet_topup` and direct `campaign_funding` UPI UTR payments), `/api/admin/tokens/ledger`, `/api/admin/fraud-signals`, `/api/admin/audit-logs`, `POST /api/admin/announcements`.
