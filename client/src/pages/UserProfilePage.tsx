import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Grid3X3, Heart, MapPin, MessageCircle, Store, UserRound } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { apiRequest } from '@/lib/api';
import type { PublicAccountSummary } from '@/pages/SearchPage';

interface AccountPostItem {
  id: string;
  slug: string;
  campaignId: string | null;
  title: string;
  caption: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  category: string;
  occasionName: string | null;
  rewardEnabled: boolean;
  likesCount: number;
  commentsCount: number;
  qualifiedViewsCount: number;
  sharesCount: number;
  createdAt: string;
}

interface AccountProfilePayload {
  account: PublicAccountSummary;
  stats: {
    postsCount: number;
    totalLikes: number;
    totalViews: number;
  };
  posts: AccountPostItem[];
}

export function UserProfilePage() {
  const { handle = '' } = useParams();
  const [data, setData] = useState<AccountProfilePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiRequest<AccountProfilePayload>(
      `/api/users/accounts/${encodeURIComponent(handle.replace(/^@+/, ''))}`,
    )
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Account not found');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [handle]);

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="h-32 animate-pulse rounded-3xl bg-rule" />
        <div className="grid grid-cols-3 gap-1.5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="aspect-square animate-pulse rounded-lg bg-rule" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-rule bg-sheet px-6 py-12 text-center">
        <p className="text-sm font-semibold text-ink">{error || 'Account not found'}</p>
        <Link
          to="/search"
          className="mt-3 inline-block text-xs font-semibold text-accent hover:underline"
        >
          Search other accounts
        </Link>
      </div>
    );
  }

  const { account, stats, posts } = data;
  const isBiz = account.role === 'business';
  const initials = account.name
    .split(' ')
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();

  return (
    <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl border border-rule bg-sheet shadow-none">
      {/* Instagram-style Profile Header */}
      <div className="space-y-4 px-5 pb-5 pt-6 sm:px-7">
        <div className="flex items-center gap-5 sm:gap-7">
          <div
            className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-rule-strong bg-brand-soft p-[3px] text-brand-deep sm:h-24 sm:w-24"
          >
            {account.avatarUrl ? (
              <img
                src={account.avatarUrl}
                alt={account.name}
                className="h-full w-full rounded-full bg-sheet object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center rounded-full bg-sheet font-display text-xl font-bold text-ink sm:text-2xl">
                {initials || 'U'}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate font-display text-lg font-bold text-ink sm:text-xl">
                {account.handle}
              </h1>
              <Badge variant={isBiz ? 'brand' : 'neutral'} className="text-[10px]">
                {isBiz ? (
                  <span className="inline-flex items-center gap-1">
                    <Store className="h-3 w-3" /> Business
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <UserRound className="h-3 w-3" /> User
                  </span>
                )}
              </Badge>
            </div>

            <div className="flex items-center gap-5 text-xs sm:gap-7 sm:text-sm tabular-nums">
              <div>
                <span className="font-bold text-ink">{stats.postsCount}</span>{' '}
                <span className="text-muted">{stats.postsCount === 1 ? 'post' : 'posts'}</span>
              </div>
              <div>
                <span className="font-bold text-ink">
                  {stats.totalLikes.toLocaleString('en-IN')}
                </span>{' '}
                <span className="text-muted">likes</span>
              </div>
              <div>
                <span className="font-bold text-ink">
                  {stats.totalViews.toLocaleString('en-IN')}
                </span>{' '}
                <span className="text-muted">views</span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-1 text-xs sm:text-sm">
          <p className="font-semibold text-ink">
            {isBiz && account.businessName ? account.businessName : account.name}
          </p>
          {account.categoryName && (
            <p className="text-xs font-medium text-accent">{account.categoryName}</p>
          )}
          {account.bio && <p className="leading-relaxed text-ink-2">{account.bio}</p>}
          <p className="flex items-center gap-1 pt-0.5 text-xs text-muted">
            <MapPin className="h-3 w-3 text-brand-deep" />
            <span>{account.locationLabel}</span>
          </p>
        </div>
      </div>

      {/* Posts Grid Tab Bar */}
      <div className="flex justify-center border-t border-rule">
        <div className="inline-flex items-center gap-1.5 border-t-2 border-ink px-4 py-3 text-xs font-semibold text-ink">
          <Grid3X3 className="h-4 w-4" />
          Posts
        </div>
      </div>

      {/* Instagram 3-Column Posts Grid */}
      {posts.length === 0 ? (
        <div className="border-t border-rule px-6 py-14 text-center">
          <p className="text-sm font-semibold text-ink">No posts yet</p>
          <p className="mt-1 text-xs text-muted">
            Published posts from {account.handle} will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-0.5 bg-paper p-0.5 sm:gap-1.5 sm:p-1.5">
          {posts.map((post) => (
            <Link
              key={post.id}
              to={post.slug ? `/post/${post.slug}` : `/campaigns/${post.campaignId}`}
              className="group relative aspect-square overflow-hidden bg-night"
            >
              <img
                src={post.mediaUrl}
                alt={post.title}
                className="h-full w-full object-cover "
              />
              <div className="absolute inset-0 flex items-center justify-center gap-3 bg-overlay/45 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-accent-ink tabular-nums">
                  <Heart className="h-3.5 w-3.5 fill-white" /> {post.likesCount}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-accent-ink tabular-nums">
                  <MessageCircle className="h-3.5 w-3.5 fill-white" /> {post.commentsCount}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
