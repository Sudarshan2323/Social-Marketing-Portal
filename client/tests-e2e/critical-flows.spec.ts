import { expect, test } from '@playwright/test';

test.describe('Critical E2E Flows, Role Permissions & Responsive Layout (#18)', () => {
  test('Guest landing on / immediately sees Feed, and Like/Comment/Share require login', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByText('rajesh.joshi').first()).toBeVisible();

    // Like opens Sign in modal
    await page.getByRole('button', { name: 'Like post' }).first().click();
    await expect(page.getByRole('heading', { name: /Sign in to like posts/i })).toBeVisible();
    await page.keyboard.press('Escape');

    // Share opens Sign in modal
    await page.getByRole('button', { name: 'Share and earn' }).first().click();
    await expect(page.getByRole('heading', { name: /Sign in to share posts/i })).toBeVisible();
    await page.keyboard.press('Escape');

    // Comment opens Sign in modal
    await page.getByRole('button', { name: /Add a comment/i }).first().click();
    await expect(page.getByRole('heading', { name: /Sign in to comment on posts/i })).toBeVisible();
    await page.keyboard.press('Escape');

    // Pricing page remains accessible
    await page.goto('/pricing');
    await expect(page.getByRole('heading', { name: /Choose a perfect plan/i })).toBeVisible();
  });

  test('Public user sees feed without post-creation UI, searches accounts, views separated Wallet buckets, and converts to Business', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Public User' }).click();
    await expect(page).toHaveURL(/\/feed/);
    await expect(page.getByText('rajesh.joshi').first()).toBeVisible();

    // Public user cannot see post-creation UI
    await expect(page.getByRole('link', { name: 'Create Studio' })).toHaveCount(0);

    // Search tab searches business & public accounts
    await page.goto('/search');
    await expect(page.getByPlaceholder(/Search businesses or users/i)).toBeVisible();
    await expect(page.getByText('rajesh.joshi').first()).toBeVisible();

    // Public user blocked from /studio -> redirected to /feed
    await page.goto('/studio');
    await expect(page).toHaveURL(/\/feed/);

    await page.goto('/referrals');
    await expect(page.getByRole('heading', { name: /My Shares & Referrals/i })).toBeVisible();
    await expect(page.getByText(/Likes \/ Comments \/ Views/i)).toBeVisible();

    await page.goto('/wallet');
    await expect(page.getByRole('heading', { name: /Earnings & Wallet/i })).toBeVisible();
    await expect(page.getByText('Available Balance', { exact: true })).toBeVisible();
    await expect(page.getByText('Approved Earnings', { exact: true })).toBeVisible();
    await expect(page.getByText('Pending Review', { exact: true }).first()).toBeVisible();

    await page.goto('/upgrade-business');
    await expect(page.getByRole('heading', { name: /Upgrade to Business Account/i })).toBeVisible();
  });

  test('Business owner uses Yogi UPI Scan & Pay, Super Admin validates UTR & credits ₹1 = 1 Token, then Business publishes Nano Banana 3 post', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Business' }).click();
    await expect(page).toHaveURL(/\/business/);
    await expect(page.getByText(/Kesar Heritage Mithai/i)).toBeVisible();

    await page.goto('/billing');
    await expect(page.getByRole('heading', { name: /Subscription Tokens & Top-Up/i })).toBeVisible();
    const beforeTokenLabel = await page
      .getByRole('main')
      .getByText(/\d+ Tokens/i)
      .first()
      .innerText();
    const beforeTokens = Number((beforeTokenLabel.match(/\d+/) ?? ['499'])[0]);

    const utrRef = `UTR${Date.now().toString().slice(-10)}`;

    // Step 1: Initiate subscription checkout -> Yogi UPI dynamic QR & intent rendered
    await page.getByRole('button', { name: /Subscribe/i }).first().click();
    await expect(page.getByText(/Yogi UPI \(YouPI-PG\) Scan & Pay Validation/i)).toBeVisible();
    await expect(page.getByAltText('Yogi UPI Scan and Pay QR Code')).toBeVisible();
    await expect(page.getByText('sid08022022@okaxis')).toBeVisible();
    await page.getByPlaceholder('e.g. UTR4298103491').fill(utrRef);
    await page.getByRole('button', { name: /Submit UTR for Payment Validation/i }).click();

    // Must NOT credit tokens before payment validation; show 4-step 24h verification tracker
    await expect(page.getByText('Payment Verification Status (Within 24 Hours)')).toBeVisible();
    await expect(page.getByText(/Verifying within 24 Hours/i).first()).toBeVisible();
    await expect(page.getByText(new RegExp(utrRef)).first()).toBeVisible();
    await expect(
      page.getByRole('main').getByText(new RegExp(`${beforeTokens} Tokens`, 'i')).first(),
    ).toBeVisible();

    // Step 2: Super Admin opens Subscriptions tab via section dropdown and validates Yogi UPI UTR
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.goto('/login');
    await page.getByRole('button', { name: 'Super Admin' }).click();
    await expect(page).toHaveURL(/\/admin/);
    await page.locator('aside').getByRole('link', { name: /Subscriptions & Plans/i }).click();
    await expect(page.getByText('sid08022022@okaxis').first()).toBeVisible();
    await expect(page.getByText(/Pending Yogi UPI Payment Validations/i)).toBeVisible();
    await page.getByRole('button', { name: /Validate & Credit Tokens/i }).first().click();
    await expect(page.getByText(/No pending Yogi UPI approvals/i)).toBeVisible();
    await expect(page.getByText(/Verified Received Amount/i)).toBeVisible();
    await expect(page.getByText(/\d+ validated payment\(s\)/)).toBeVisible();

    // Step 3: Business logs back in -> sees +199 Tokens -> generates & publishes Nano Banana 3 post
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.goto('/login');
    await page.getByRole('button', { name: 'Business' }).click();
    await expect(page).toHaveURL(/\/business/);
    await page.goto('/billing');
    await expect(
      page.getByRole('main').getByText(new RegExp(`${beforeTokens + 199} Tokens`, 'i')).first(),
    ).toBeVisible();

    await page.goto('/studio');
    await expect(page.getByRole('heading', { name: 'Create Studio' })).toBeVisible();
    await page.getByRole('button', { name: 'Thank You', exact: true }).first().click();
    await page.getByRole('button', { name: /Generate with Nano Banana 3 — 25 Tokens/i }).click();
    await expect(page.getByRole('button', { name: 'Publish to Feed' })).toBeVisible();
    await page.getByRole('button', { name: 'Publish to Feed' }).click();
    await expect(page).toHaveURL(/\/feed/);
  });

  test('Admin console is moderation-only with Subscriptions management & Posts Moderation tabs and no post creation UI', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Super Admin' }).click();
    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Create Studio' })).toHaveCount(0);

    await page.locator('aside').getByRole('link', { name: /Subscriptions & Plans/i }).click();
    await expect(page.getByRole('button', { name: 'Save Yogi UPI Config' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create Subscription Plan' })).toBeVisible();
    await expect(page.getByRole('button', { name: '+30 Days' }).first()).toBeVisible();

    await page.locator('aside').getByRole('link', { name: /Posts Moderation/i }).click();
    await expect(page.getByRole('button', { name: 'Delete Permanently' }).first()).toBeVisible();
  });

  test('Acceptance #18: Mobile (375x812) and Tablet (768x1024) layouts remain usable without horizontal overflow', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Business' }).click();
    await expect(page).toHaveURL(/\/business/);

    const viewports = [
      { name: 'mobile', width: 375, height: 812 },
      { name: 'tablet', width: 768, height: 1024 },
    ];

    const routes: Array<{ path: string; readyText: RegExp }> = [
      { path: '/feed', readyText: /rajesh\.joshi/i },
      { path: '/studio', readyText: /Create Studio/i },
      { path: '/billing', readyText: /Subscription Tokens & Top-Up/i },
      { path: '/business/campaigns', readyText: /Campaigns & Budgets/i },
      { path: '/settings', readyText: /Settings and activity/i },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const r of routes) {
        await page.goto(r.path);
        await expect(page.getByText(r.readyText).first()).toBeVisible();
        const overflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth > window.innerWidth + 2;
        });
        expect(overflow, `Horizontal overflow detected on ${vp.name} route ${r.path}`).toBe(false);
      }
    }
  });
});
