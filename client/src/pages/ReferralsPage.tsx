import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Copy, ExternalLink, MousePointerClick, Share2, ThumbsUp, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { EmptyState, SkeletonGrid, StatusBadge } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDate, formatINR } from '@/lib/format';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchMyReferrals } from '@/store/slices/referralsSlice';

export function ReferralsPage() {
  const dispatch = useAppDispatch();
  const { myLinks, analytics, loading } = useAppSelector((s) => s.referrals);

  useEffect(() => {
    dispatch(fetchMyReferrals());
  }, [dispatch]);

  if (loading && myLinks.length === 0) {
    return <SkeletonGrid count={3} />;
  }

  const summary = analytics?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">My Shares &amp; Referrals</h1>
          <p className="mt-0.5 text-sm text-ink-2">
            Earn rewards from verified likes and views on posts you share.
          </p>
        </div>
        <Button size="sm" asChild>
          <Link to="/feed">Find Campaigns to Share</Link>
        </Button>
      </div>

      {summary && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>Share Links</span>
                <Share2 className="h-4 w-4 text-accent" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums">{summary.shareLinksCreated}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>Referral Clicks</span>
                <MousePointerClick className="h-4 w-4 text-success" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums">{summary.referralClicks}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>Attributed Users</span>
                <Users className="h-4 w-4 text-success" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums">
                {summary.attributedRegistrations}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>Likes / Comments / Views</span>
                <ThumbsUp className="h-4 w-4 text-accent" />
              </div>
              <p className="mt-2 text-lg font-bold tabular-nums">
                {summary.validAttributedLikes} / {summary.validAttributedComments ?? 0} /{' '}
                {summary.validAttributedViews}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {analytics && analytics.byCampaign.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Attributed Engagement by Campaign</CardTitle>
            <CardDescription>Server-validated clicks, likes, and qualified views.</CardDescription>
          </CardHeader>
          <CardContent className="h-64 overflow-hidden">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.byCampaign}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-rule)" />
                <XAxis
                  dataKey="campaignTitle"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => String(v).slice(0, 14)}
                />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="clicks" name="Clicks" fill="var(--color-brand)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="attributedLikes" name="Valid Likes" fill="var(--color-success)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="attributedComments" name="Comments" fill="var(--color-brand-deep)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="attributedViews" name="Qualified Views" fill="var(--color-warning)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {myLinks.length === 0 ? (
        <EmptyState
          title="No share links created yet"
          description="Open any reward-enabled campaign in the feed and click Share & Earn to generate your unique referral URL."
          actionLabel="Explore Feed"
          onAction={() => window.location.assign('/feed')}
        />
      ) : (
        <div className="space-y-3">
          {myLinks.map((link) => {
            const sharePath =
              link.sharePath ||
              `/post/${link.postSlug ?? link.postId ?? link.campaignId}?ref=${link.referralCode ?? link.code}&share=${link.code}`;
            const shareUrl = `${window.location.origin}${sharePath}`;
            return (
              <Card key={link.id}>
                <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={link.campaignId ? `/campaigns/${link.campaignId}` : sharePath}
                        className="font-display text-base font-semibold text-ink hover:text-accent"
                      >
                        {link.campaignTitle}
                      </Link>
                      <StatusBadge status={link.status} />
                    </div>
                    <p className="text-xs text-muted">
                      Share: {link.code} {link.referralCode ? `Ã¢â‚¬Â¢ Ref: ${link.referralCode}` : ''} Ã¢â‚¬Â¢ Expires{' '}
                      {formatDate(link.expiresAt)}
                    </p>
                    <div className="flex flex-wrap gap-4 pt-1 text-xs text-ink-2 tabular-nums">
                      <span>{link.clicksCount} clicks</span>
                      <span>{link.uniqueVisitorsCount} unique visitors</span>
                      <span>{link.validAttributedLikes} valid likes</span>
                      <span>{link.validAttributedComments ?? 0} comments</span>
                      <span>{link.validAttributedViews} qualified views</span>
                      <span className="font-semibold text-success">
                        {formatINR(link.totalRewardsPaise)} earned
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void navigator.clipboard.writeText(shareUrl);
                        toast.success('Referral link copied');
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy Link
                    </Button>
                    <Button size="sm" variant="ghost" asChild>
                      <Link to={sharePath}>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
