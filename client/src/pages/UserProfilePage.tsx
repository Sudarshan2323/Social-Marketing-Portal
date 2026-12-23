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
        <div className="h-32 animate-pulse rounded-3xl bg-[#EAEAEF]" />
        <div className="grid grid-cols-3 gap-1.5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="aspect-square animate-pulse rounded-lg bg-[#EAEAEF]" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-[#E8E8EC] bg-white px-6 py-12 text-center">
        <p className="text-sm font-semibold text-[#111111]">{error || 'Account not found'}</p>
        <Link
          to="/search"
          className="mt-3 inline-block text-xs font-semibold text-[#F2541B] hover:underline"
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
    <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl border border-[#E8E8EC] bg-white shadow-[0_4px_24px_-12px_rgba(17,17,17,0.06)]">
      {/* Instagram-style Profile Header */}
      <div className="space-y-4 px-5 pb-5 pt-6 sm:px-7">
        <div className="flex items-center gap-5 sm:gap-7">
          <div
            className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-full p-[3px] sm:h-24 sm:w-24 ${
              isBiz ? 'bg-gradient-to-tr from-[#F2541B] to-[#EA580C]' : 'bg-[#E5E7EB]'
            }`}
          >
            {account.avatarUrl ? (
              <img
                src={account.avatarUrl}
                alt={account.name}
                className="h-full w-full rounded-full bg-white object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center rounded-full bg-white font-display text-xl font-bold text-[#111111] sm:text-2xl">
                {initials || 'U'}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate font-display text-lg font-bold text-[#111111] sm:text-xl">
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
                <span className="font-bold text-[#111111]">{stats.postsCount}</span>{' '}
                <span className="text-[#6B7280]">{stats.postsCount === 1 ? 'post' : 'posts'}</span>
              </div>
              <div>
                <span className="font-bold text-[#111111]">
                  {stats.totalLikes.toLocaleString('en-IN')}
                </span>{' '}
                <span className="text-[#6B7280]">likes</span>
              </div>
              <div>
                <span className="font-bold text-[#111111]">
                  {stats.totalViews.toLocaleString('en-IN')}
                </span>{' '}
                <span className="text-[#6B7280]">views</span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-1 text-xs sm:text-sm">
          <p className="font-semibold text-[#111111]">
            {isBiz && account.businessName ? account.businessName : account.name}
          </p>
          {account.categoryName && (
            <p className="text-xs font-medium text-[#F2541B]">{account.categoryName}</p>
          )}
          {account.bio && <p className="leading-relaxed text-[#4B5563]">{account.bio}</p>}
          <p className="flex items-center gap-1 pt-0.5 text-xs text-[#6B7280]">
            <MapPin className="h-3 w-3 text-[#EA580C]" />
            <span>{account.locationLabel}</span>
          </p>
        </div>
      </div>

      {/* Posts Grid Tab Bar */}
      <div className="flex justify-center border-t border-[#E8E8EC]">
        <div className="inline-flex items-center gap-1.5 border-t-2 border-[#111111] px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#111111]">
          <Grid3X3 className="h-4 w-4" />
          Posts
        </div>
      </div>

      {/* Instagram 3-Column Posts Grid */}
      {posts.length === 0 ? (
        <div className="border-t border-[#F1F1F4] px-6 py-14 text-center">
          <p className="text-sm font-semibold text-[#111111]">No posts yet</p>
          <p className="mt-1 text-xs text-[#6B7280]">
            Published posts from {account.handle} will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-0.5 bg-[#FAFAFC] p-0.5 sm:gap-1.5 sm:p-1.5">
          {posts.map((post) => (
            <Link
              key={post.id}
              to={post.slug ? `/post/${post.slug}` : `/campaigns/${post.campaignId}`}
              className="group relative aspect-square overflow-hidden bg-[#071329]"
            >
              <img
                src={post.mediaUrl}
                alt={post.title}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 flex items-center justify-center gap-3 bg-black/45 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-white tabular-nums">
                  <Heart className="h-3.5 w-3.5 fill-white" /> {post.likesCount}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-white tabular-nums">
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
