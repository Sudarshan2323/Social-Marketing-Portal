import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Coins, Eye, Heart, Megaphone, Plus, Sparkles, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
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
        description="Set up your business name, category, location, and brand assets before creating AI creatives or funding campaigns."
        actionLabel="Start Business Onboarding"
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
            <h1 className="font-display text-2xl font-bold text-[#111111]">{profile.name}</h1>
            <StatusBadge status={profile.verificationStatus} />
          </div>
          <p className="text-sm text-[#4B5563]">
            {profile.categoryName} â€¢ {profile.location.label}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to="/business/studio">
              <Sparkles className="h-4 w-4 text-[#F2541B]" />
              Open AI Studio
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link to="/business/campaigns">
              <Plus className="h-4 w-4" />
              New Campaign
            </Link>
          </Button>
        </div>
      </div>

      {!isSubscriptionActive && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <div>
            <p className="font-semibold">
              {isExpired ? 'Subscription Expired' : 'Activate Business Subscription'}
            </p>
            <p className="mt-0.5 text-amber-900">
              {isExpired
                ? 'Post creation, editing, and publishing are disabled until renewed. Existing published posts remain live.'
                : 'Purchase and validate a business package to enable direct post & campaign publishing.'}
            </p>
          </div>
          <Button size="sm" asChild>
            <Link to="/billing">Renew Subscription</Link>
          </Button>
        </div>
      )}

      {summary && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-[#6B7280]">
                <span>AI Token Balance</span>
                <Coins className="h-4 w-4 text-[#F2541B]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums">{summary.tokenBalance}</p>
              <p className="mt-1 text-[11px] text-[#6B7280]">{summary.tokensUsed} used â€¢ {summary.creativesGenerated} creatives</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-[#6B7280]">
                <span>Active Campaigns</span>
                <Megaphone className="h-4 w-4 text-[#0F766E]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                {summary.activeCampaigns} / {summary.totalCampaigns}
              </p>
              <p className="mt-1 text-[11px] text-[#6B7280]">
                Remaining reward pool: {formatINR(summary.remainingRewardBalancePaise)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-[#6B7280]">
                <span>Qualified Views &amp; Likes</span>
                <Eye className="h-4 w-4 text-[#0F766E]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                {summary.qualifiedViews} / {summary.likes}
              </p>
              <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#6B7280]">
                <Heart className="h-3 w-3" /> {summary.shares} shares â€¢ {summary.comments} comments
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-[#6B7280]">
                <span>Attributed Users &amp; Spend</span>
                <Users className="h-4 w-4 text-[#F2541B]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                {summary.uniqueAttributedUsers} users
              </p>
              <p className="mt-1 text-[11px] text-[#6B7280]">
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
                <BarChart3 className="h-5 w-5 text-[#F2541B]" />
                Campaign Engagement Breakdown
              </CardTitle>
              <CardDescription>Server-verified likes, qualified views, and shares per campaign.</CardDescription>
            </CardHeader>
            <CardContent className="h-64 overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.campaignBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis
                    dataKey="title"
                    tick={{ fontSize: 10 }}
                    tickFormatter={(v) => String(v).slice(0, 14)}
                  />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="qualifiedViews" name="Qualified Views" fill="#0F766E" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="likes" name="Valid Likes" fill="#F2541B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Location Reach</CardTitle>
              <CardDescription>Performance grouped by targeted regions.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {analytics.locationPerformance.map((loc) => (
                <div
                  key={loc.label}
                  className="flex items-center justify-between rounded-xl border border-[#E8E8EC] bg-[#F8F8FA] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#111111]">{loc.label}</p>
                    <p className="text-[#6B7280]">{loc.campaigns} campaign(s)</p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="font-semibold text-[#0F766E]">{loc.views} views</p>
                    <p className="text-[#4B5563]">{loc.likes} likes</p>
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
          <CardTitle>Recent Campaigns</CardTitle>
        </CardHeader>
        <CardContent>
          {campaigns.length === 0 ? (
            <EmptyState
              title="No campaigns launched yet"
              description="Design a poster in AI Studio, then launch and fund a location-targeted campaign."
              actionLabel="Create First Campaign"
              onAction={() => window.location.assign('/business/campaigns')}
            />
          ) : (
            <div className="space-y-2.5">
              {campaigns.slice(0, 5).map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8E8EC] p-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-semibold text-[#111111]">{c.title}</span>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="mt-0.5 text-[#4B5563]">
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
