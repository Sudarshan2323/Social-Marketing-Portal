import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Coins, Eye, Megaphone, Plus, Sparkles, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AnimatedNumber, StaggerGroup, StaggerItem } from '@/components/motion';
import { EmptyState, SkeletonGrid, StatusBadge } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatINR } from '@/lib/format';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchBusinessBootstrap } from '@/store/slices/businessSlice';

export function BusinessDashboardPage() {
  const dispatch = useAppDispatch();
  const { profile, campaigns, analytics, isSubscriptionActive, isExpired, loading } =
    useAppSelector((s) => s.business);

  useEffect(() => {
    dispatch(fetchBusinessBootstrap());
  }, [dispatch]);

  if (loading && !profile) {
    return <SkeletonGrid count={3} />;
  }

  if (!profile) {
    return (
      <EmptyState
        title="Complete your business onboarding"
        description="Set up your business name, category, location, and brand details before creating posters or funding campaigns."
        actionLabel="Start business onboarding"
        onAction={() => window.location.assign('/business/onboarding')}
      />
    );
  }

  const summary = analytics?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-ink">{profile.name}</h1>
            <StatusBadge status={profile.verificationStatus} />
          </div>
          <p className="text-sm text-ink-2">
            {profile.categoryName} â€¢ {profile.location.label}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="outline" size="sm" asChild>
            <Link to="/business/studio">
              <Sparkles className="h-4 w-4 text-accent" />
              Open AI Studio
            </Link>
          </Button>
          <Button variant="accent" size="sm" asChild>
            <Link to="/business/campaigns">
              <Plus className="h-4 w-4" />
              New campaign
            </Link>
          </Button>
        </div>
      </div>

      {!isSubscriptionActive && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning-line bg-warning-soft p-4 text-xs text-warning">
          <div>
            <p className="font-semibold">
              {isExpired ? 'Subscription expired' : 'Activate business subscription'}
            </p>
            <p className="mt-0.5 text-warning">
              {isExpired
                ? 'Post creation, editing, and publishing are paused until renewed. Existing posts stay live.'
                : 'Purchase and validate a plan to unlock direct post and campaign publishing.'}
            </p>
          </div>
          <Button size="sm" asChild>
            <Link to="/billing">Renew subscription</Link>
          </Button>
        </div>
      )}

      {summary && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>AI Token Balance</span>
                <Coins className="h-4 w-4 text-accent" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums">{summary.tokenBalance}</p>
              <p className="mt-1 text-[11px] text-muted">{summary.tokensUsed} used â€¢ {summary.creativesGenerated} creatives</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>Active Campaigns</span>
                <Megaphone className="h-4 w-4 text-success" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums">
                {summary.activeCampaigns} / {summary.totalCampaigns}
              </p>
              <p className="mt-1 text-[11px] text-muted">
                Remaining reward pool: {formatINR(summary.remainingRewardBalancePaise)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>Qualified Views &amp; Likes</span>
                <Eye className="h-4 w-4 text-success" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums">
                {summary.qualifiedViews} / {summary.likes}
              </p>
              <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted">
                <Heart className="h-3 w-3" /> {summary.shares} shares â€¢ {summary.comments} comments
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>Attributed Users &amp; Spend</span>
                <Users className="h-4 w-4 text-accent" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums">
                {summary.uniqueAttributedUsers} users
              </p>
              <p className="mt-1 text-[11px] text-muted">
                Spent {formatINR(summary.totalRewardSpentPaise)} â€¢ Pending {formatINR(summary.totalRewardReservedPaise)}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {analytics && analytics.campaignBreakdown.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-accent" />
                Campaign Engagement Breakdown
              </CardTitle>
              <CardDescription>
                Verified likes and qualified views across active and recent campaigns.
              </CardDescription>
            </CardHeader>
            <CardContent className="h-64 overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.campaignBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-rule)" />
                  <XAxis
                    dataKey="title"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                    tickFormatter={(v) => String(v).slice(0, 14)}
                  />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="qualifiedViews" name="Qualified Views" fill="var(--color-success)" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="likes" name="Valid Likes" fill="var(--color-brand)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Location reach</CardTitle>
              <CardDescription>Performance grouped by targeted regions.</CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-[#F1F5F9]">
              {analytics.locationPerformance.map((loc) => (
                <div
                  key={loc.label}
                  className="flex items-center justify-between rounded-xl border border-rule bg-paper px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-ink">{loc.label}</p>
                    <p className="text-muted">{loc.campaigns} campaign(s)</p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-semibold text-success">{loc.views} views</p>
                    <p className="text-ink-2">{loc.likes} likes</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Recent Campaigns */}
      <Card>
        <CardHeader>
          <CardTitle>Recent campaigns</CardTitle>
        </CardHeader>
        <CardContent>
          {campaigns.length === 0 ? (
            <EmptyState
              title="No campaigns launched yet"
              description="Design a poster in Creative Studio, then launch and fund a location-targeted campaign."
              actionLabel="Create first campaign"
              onAction={() => window.location.assign('/business/campaigns')}
            />
          ) : (
            <div className="divide-y divide-[#F1F5F9]">
              {campaigns.slice(0, 5).map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rule p-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-semibold text-ink">{c.title}</span>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="mt-0.5 text-ink-2">
                      {c.targetLocationLabels.join(', ')} â€¢ Pool {formatINR(c.allocation.rewardPoolPaise)}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/business/campaigns">Manage</Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
