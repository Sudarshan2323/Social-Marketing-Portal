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
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              {profile.name}
            </h1>
            <StatusBadge status={profile.verificationStatus} />
          </div>
          <p className="text-sm text-[#64748B]">
            {profile.categoryName} · {profile.location.label}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="outline" size="sm" asChild>
            <Link to="/business/studio">
              <Sparkles className="h-4 w-4 text-[#1D4ED8]" />
              Open Studio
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
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs text-[#78350F]">
          <div className="space-y-0.5">
            <p className="font-semibold">
              {isExpired ? 'Subscription expired' : 'Activate business subscription'}
            </p>
            <p className="text-[#92400E]">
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
        <StaggerGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" stagger={0.05}>
          <StaggerItem>
            <Card className="h-full">
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
                  <span>Token balance</span>
                  <Coins className="h-4 w-4 text-[#1D4ED8]" />
                </div>
                <p className="mt-2.5 font-mono text-3xl font-semibold text-[#0F172A] tabular-nums">
                  <AnimatedNumber value={summary.tokenBalance} />
                </p>
                <p className="mt-1.5 text-xs text-[#64748B] tabular-nums">
                  {summary.tokensUsed} used · {summary.creativesGenerated} creatives
                </p>
              </CardContent>
            </Card>
          </StaggerItem>

          <StaggerItem>
            <Card className="h-full">
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
                  <span>Active campaigns</span>
                  <Megaphone className="h-4 w-4 text-[#047857]" />
                </div>
                <p className="mt-2.5 font-mono text-3xl font-semibold text-[#0F172A] tabular-nums">
                  <AnimatedNumber value={summary.activeCampaigns} />
                  <span className="text-lg font-normal text-[#94A3B8]">
                    {' '}
                    / {summary.totalCampaigns}
                  </span>
                </p>
                <p className="mt-1.5 text-xs text-[#64748B] tabular-nums">
                  Pool remaining: {formatINR(summary.remainingRewardBalancePaise)}
                </p>
              </CardContent>
            </Card>
          </StaggerItem>

          <StaggerItem>
            <Card className="h-full">
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
                  <span>Views &amp; likes</span>
                  <Eye className="h-4 w-4 text-[#1D4ED8]" />
                </div>
                <p className="mt-2.5 font-mono text-3xl font-semibold text-[#0F172A] tabular-nums">
                  <AnimatedNumber value={summary.qualifiedViews} />
                  <span className="text-lg font-normal text-[#94A3B8]"> / {summary.likes}</span>
                </p>
                <p className="mt-1.5 text-xs text-[#64748B] tabular-nums">
                  {summary.shares} shares · {summary.comments} comments
                </p>
              </CardContent>
            </Card>
          </StaggerItem>

          <StaggerItem>
            <Card className="h-full">
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
                  <span>Attributed reach</span>
                  <Users className="h-4 w-4 text-[#0F172A]" />
                </div>
                <p className="mt-2.5 font-mono text-3xl font-semibold text-[#0F172A] tabular-nums">
                  <AnimatedNumber value={summary.uniqueAttributedUsers} />
                  <span className="text-sm font-normal text-[#64748B]"> users</span>
                </p>
                <p className="mt-1.5 text-xs text-[#64748B] tabular-nums">
                  Spent {formatINR(summary.totalRewardSpentPaise)} · Pending{' '}
                  {formatINR(summary.totalRewardReservedPaise)}
                </p>
              </CardContent>
            </Card>
          </StaggerItem>
        </StaggerGroup>
      )}

      {analytics && analytics.campaignBreakdown.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-4.5 w-4.5 text-[#1D4ED8]" />
                Campaign engagement
              </CardTitle>
              <CardDescription>
                Verified likes and qualified views across active and recent campaigns.
              </CardDescription>
            </CardHeader>
            <CardContent className="h-64 overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.campaignBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="title"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                    tickFormatter={(v) => String(v).slice(0, 14)}
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 8px 24px -12px rgba(15,23,42,0.18)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="qualifiedViews"
                    name="Qualified views"
                    fill="#0F172A"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar dataKey="likes" name="Valid likes" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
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
                  className="flex items-center justify-between py-3 text-xs first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="font-semibold text-[#0F172A]">{loc.label}</p>
                    <p className="text-[#64748B]">
                      {loc.campaigns} {loc.campaigns === 1 ? 'campaign' : 'campaigns'}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="font-semibold text-[#1D4ED8]">{loc.views} views</p>
                    <p className="text-[#64748B]">{loc.likes} likes</p>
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
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs first:pt-0 last:pb-0"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-semibold text-[#0F172A]">
                        {c.title}
                      </span>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="text-[#64748B] tabular-nums">
                      {c.targetLocationLabels.join(', ')} · Pool{' '}
                      {formatINR(c.allocation.rewardPoolPaise)}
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
