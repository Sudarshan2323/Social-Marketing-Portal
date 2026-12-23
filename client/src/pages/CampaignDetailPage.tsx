import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Eye,
  Heart,
  MapPin,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { ErrorBanner, StatusBadge } from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/input';
import { apiRequest } from '@/lib/api';
import { formatDate, formatDateTime, formatINR, getOrCreateVisitorSessionId } from '@/lib/format';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  addPostComment,
  fetchPostComments,
  fetchPublicCampaignDetail,
  fetchPublicPostDetail,
  toggleLikePost,
} from '@/store/slices/feedSlice';
import { createShareLink } from '@/store/slices/referralsSlice';

export function CampaignDetailPage() {
  const { id, slug } = useParams<{ id?: string; slug?: string }>();
  const [searchParams] = useSearchParams();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const { activeCampaignDetail, detailLoading, commentsByPost } = useAppSelector((s) => s.feed);
  const { user } = useAppSelector((s) => s.auth);

  const [commentBody, setCommentBody] = useState('');
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [viewRecorded, setViewRecorded] = useState(false);

  const creativeRef = useRef<HTMLDivElement | null>(null);
  const refCode = searchParams.get('ref') ?? undefined;
  const shareCode = searchParams.get('share') ?? (!refCode ? undefined : undefined);
  const trackingCode = shareCode ?? refCode;

  useEffect(() => {
    if (slug) {
      dispatch(fetchPublicPostDetail(slug));
    } else if (id) {
      dispatch(fetchPublicCampaignDetail(id));
    }
  }, [dispatch, id, slug]);

  useEffect(() => {
    const postId = activeCampaignDetail?.post?.id;
    if (postId) {
      dispatch(fetchPostComments(postId));
    }
  }, [dispatch, activeCampaignDetail?.post?.id]);

  // Record referral visit when ?share=<code> or ?ref=<code> is present & preserve through login/register
  useEffect(() => {
    if (!trackingCode) return;
    if (shareCode) localStorage.setItem('pracharsetu_pending_share', shareCode);
    if (refCode) localStorage.setItem('pracharsetu_pending_ref', refCode);
    const visitorSessionId = getOrCreateVisitorSessionId();
    apiRequest<{ valid: boolean; reason: string }>(`/api/referrals/visit/${trackingCode}`, {
      method: 'POST',
      body: JSON.stringify({
        visitorSessionId,
        ...(shareCode && refCode ? { refCode } : {}),
      }),
    }).catch(() => null);
  }, [trackingCode, shareCode, refCode]);

  // Qualified active-view observer (>= 4.2s visible in viewport)
  useEffect(() => {
    const targetCampaignId = activeCampaignDetail?.campaign?.id ?? id;
    const targetPostId = activeCampaignDetail?.post?.id;
    if ((!targetCampaignId && !targetPostId) || !activeCampaignDetail || viewRecorded) return;
    const node = creativeRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    let visibleStart: number | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          if (visibleStart === null) {
            visibleStart = Date.now();
            timer = setTimeout(() => {
              const duration = Date.now() - (visibleStart ?? Date.now());
              apiRequest<{ counted: boolean }>('/api/engagements/view', {
                method: 'POST',
                body: JSON.stringify({
                  ...(targetCampaignId ? { campaignId: targetCampaignId } : {}),
                  ...(targetPostId ? { postId: targetPostId } : {}),
                  visitorSessionId: getOrCreateVisitorSessionId(),
                  shareCode: trackingCode ?? localStorage.getItem('pracharsetu_pending_share') ?? undefined,
                  activeDurationMs: Math.max(4200, duration),
                  visibilityRatio: Number(entry.intersectionRatio.toFixed(2)),
                }),
              })
                .then((res) => {
                  if (res.data.counted) {
                    setViewRecorded(true);
                    if (slug) dispatch(fetchPublicPostDetail(slug));
                    else if (id) dispatch(fetchPublicCampaignDetail(id));
                  }
                })
                .catch(() => null);
            }, 4200);
          }
        } else {
          visibleStart = null;
          if (timer) clearTimeout(timer);
        }
      },
      { threshold: [0.5] },
    );

    observer.observe(node);
    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [id, slug, activeCampaignDetail, trackingCode, viewRecorded, dispatch]);

  if (detailLoading && !activeCampaignDetail) {
    return <div className="h-72 animate-pulse rounded-2xl bg-stone-200" />;
  }

  if (!activeCampaignDetail) {
    return <ErrorBanner message="Post details could not be loaded or post is no longer active." />;
  }

  const { campaign, business, post, viewerState } = activeCampaignDetail;
  const comments = post ? commentsByPost[post.id] ?? [] : [];
  const activeShareCode =
    shareCode ?? trackingCode ?? localStorage.getItem('pracharsetu_pending_share') ?? undefined;
  const activeRefCode = refCode ?? localStorage.getItem('pracharsetu_pending_ref') ?? undefined;

  const handleLike = async () => {
    if (!user) {
      toast.info('Sign in to like this post');
      navigate(`/login${activeShareCode ? `?share=${activeShareCode}&ref=${activeRefCode ?? ''}` : ''}`);
      return;
    }
    try {
      await dispatch(
        toggleLikePost({
          postId: post?.id ?? campaign?.postId ?? '',
          ...(campaign?.id ? { campaignId: campaign.id } : {}),
          currentlyLiked: viewerState.hasLiked,
          visitorSessionId: getOrCreateVisitorSessionId(),
          shareCode: activeShareCode,
          refCode: activeRefCode,
        }),
      ).unwrap();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to like');
    }
  };

  const handleCreateShare = async () => {
    if (!user) {
      toast.info('Sign in to generate your tracked share link');
      navigate(`/login${activeShareCode ? `?share=${activeShareCode}&ref=${activeRefCode ?? ''}` : ''}`);
      return;
    }
    try {
      const link = await dispatch(
        createShareLink({
          ...(post?.id ? { postId: post.id } : {}),
          ...(campaign?.id ? { campaignId: campaign.id } : {}),
        }),
      ).unwrap();
      const fullUrl = `${window.location.origin}${link.sharePath}`;
      setShareUrl(fullUrl);
      await navigator.clipboard.writeText(fullUrl).catch(() => null);
      toast.success('Tracked share link created and copied!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Share link generation failed');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate(`/login${activeShareCode ? `?share=${activeShareCode}&ref=${activeRefCode ?? ''}` : ''}`);
      return;
    }
    if (!post || !commentBody.trim()) return;
    try {
      await dispatch(
        addPostComment({
          postId: post.id,
          body: commentBody,
          visitorSessionId: getOrCreateVisitorSessionId(),
          shareCode: activeShareCode,
          refCode: activeRefCode,
        }),
      ).unwrap();
      setCommentBody('');
      toast.success('Comment posted');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to post comment');
    }
  };

  const displayTitle = campaign?.title ?? post?.title ?? 'Post Details';
  const displayDescription = campaign?.description ?? post?.caption ?? '';
  const displayMediaUrl = campaign?.creativeUrl ?? post?.mediaUrl ?? '';
  const displayCategory = campaign?.category ?? post?.category ?? 'Featured';
  const displayCta = campaign?.ctaText ?? post?.ctaText ?? 'Visit Link';
  const displayDestinationUrl = campaign?.destinationUrl ?? post?.destinationUrl ?? '';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/feed">
            <ArrowLeft className="h-4 w-4" />
            Back to Feed
          </Link>
        </Button>
        {(trackingCode || refCode) && (
          <Badge variant="emerald">Referral Tracked: {refCode ?? trackingCode}</Badge>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <Card className="overflow-hidden" ref={creativeRef}>
            <div className="aspect-square bg-[#F8F8FA]">
              <img
                src={displayMediaUrl}
                alt={displayTitle}
                className="h-full w-full object-cover"
              />
            </div>
            <CardContent className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="neutral">
                    {campaign?.isSponsored ? 'Sponsored Promotion' : 'Business Post'}
                  </Badge>
                  <Badge variant="brand">{displayCategory}</Badge>
                  {campaign && <StatusBadge status={campaign.status} />}
                </div>
                {viewRecorded && <Badge variant="emerald">Qualified View Recorded</Badge>}
              </div>

              <h1 className="font-display text-2xl font-bold text-[#111111]">{displayTitle}</h1>
              <p className="text-sm leading-relaxed text-[#374151]">{displayDescription}</p>

              <div className="flex flex-wrap gap-2 pt-1">
                <Button variant={viewerState.hasLiked ? 'default' : 'outline'} onClick={handleLike}>
                  <Heart className={`h-4 w-4 ${viewerState.hasLiked ? 'fill-current' : ''}`} />
                  {viewerState.hasLiked ? 'Liked' : 'Like'} ({post?.likesCount ?? 0})
                </Button>
                <Button variant="secondary" onClick={handleCreateShare}>
                  <Share2 className="h-4 w-4" />
                  Share &amp; Earn
                </Button>
                {displayDestinationUrl && (
                  <Button variant="outline" asChild>
                    <a href={displayDestinationUrl} target="_blank" rel="noreferrer">
                      {displayCta}
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </Button>
                )}
              </div>

              {shareUrl && (
                <div className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs text-teal-950">
                  <p className="font-semibold">Your Tracked Referral Link:</p>
                  <p className="mt-1 break-all font-mono">{shareUrl}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Comments */}
          <Card>
            <CardHeader>
              <CardTitle>Comments ({post?.commentsCount ?? 0})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {user ? (
                <form className="space-y-2" onSubmit={handleAddComment}>
                  <Textarea
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    placeholder="Share your feedback or ask the business a question..."
                    required
                  />
                  <Button type="submit" size="sm">
                    Post Comment
                  </Button>
                </form>
              ) : (
                <p className="text-xs text-[#4B5563]">
                  <Link to="/login" className="font-semibold text-[#F2541B] hover:underline">
                    Sign in
                  </Link>{' '}
                  to leave a comment.
                </p>
              )}

              <div className="space-y-3">
                {comments.map((cmt) => (
                  <div key={cmt.id} className="rounded-xl border border-[#E8E8EC] bg-[#F8F8FA] p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#111111]">{cmt.userName}</span>
                      <span className="text-[#6B7280]">{formatDateTime(cmt.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-sm text-[#374151]">{cmt.body}</p>
                  </div>
                ))}
                {comments.length === 0 && (
                  <p className="text-xs text-[#6B7280]">No comments yet. Be the first to comment.</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar: Business + Transparent Reward Terms */}
        <div className="space-y-4 lg:col-span-5">
          {business && (
            <Card>
              <CardHeader>
                <CardTitle>About the Business</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#111111]">{business.name}</span>
                  {business.verificationStatus === 'verified' && (
                    <Badge variant="emerald">
                      <CheckCircle2 className="h-3 w-3" /> Verified
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-[#4B5563]">{business.categoryName}</p>
                <p className="flex items-center gap-1.5 text-xs text-[#4B5563]">
                  <MapPin className="h-3.5 w-3.5 text-[#F2541B]" />
                  {business.locationLabel}
                </p>
              </CardContent>
            </Card>
          )}

          {campaign ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-[#0F766E]" />
                  Reward Rates &amp; Eligibility
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs text-[#374151]">
                <div className="grid grid-cols-2 gap-2.5 tabular-nums">
                  <div className="rounded-xl border border-[#E8E8EC] bg-[#F8F8FA] p-3">
                    <p className="text-[#6B7280]">Like Milestone Rate</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-[#111111]">
                      {formatINR(campaign.rewardRates.likeRewardPaisePerBlock)} /{' '}
                      {campaign.rewardRates.likeMilestoneSize} likes
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E8E8EC] bg-[#F8F8FA] p-3">
                    <p className="text-[#6B7280]">View Milestone Rate</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-[#111111]">
                      {formatINR(campaign.rewardRates.viewRewardPaisePerBlock)} /{' '}
                      {campaign.rewardRates.viewMilestoneSize} views
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E8E8EC] bg-[#F8F8FA] p-3">
                    <p className="text-[#6B7280]">Remaining Reward Pool</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-[#0F766E]">
                      {formatINR(campaign.remainingRewardPoolPaise)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E8E8EC] bg-[#F8F8FA] p-3">
                    <p className="text-[#6B7280]">Attribution Window</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-[#111111]">
                      {campaign.attributionWindowDays} Days (Single-Level)
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-stone-100 pt-3">
                  <p>
                    <span className="font-semibold text-[#111111]">Target Locations:</span>{' '}
                    {campaign.targetLocationLabels.join(', ')}
                  </p>
                  <p>
                    <span className="font-semibold text-[#111111]">Campaign Window:</span>{' '}
                    {formatDate(campaign.startsAt)} â€” {formatDate(campaign.endsAt)}
                  </p>
                  <p>
                    <span className="font-semibold text-[#111111]">Terms:</span> {campaign.termsText}
                  </p>
                  <p>
                    <span className="font-semibold text-[#111111]">Eligibility:</span>{' '}
                    {campaign.eligibilityRules}
                  </p>
                  <div className="flex items-center gap-4 pt-1 text-[#6B7280] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3.5 w-3.5" /> {post?.qualifiedViewsCount ?? 0} qualified views
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Share2 className="h-3.5 w-3.5" /> {post?.sharesCount ?? 0} shares
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Engagement Summary</CardTitle>
              </CardHeader>
              <CardContent className="flex items-center gap-4 text-xs text-[#4B5563] tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Eye className="h-3.5 w-3.5" /> {post?.qualifiedViewsCount ?? 0} qualified views
                </span>
                <span className="inline-flex items-center gap-1">
                  <Share2 className="h-3.5 w-3.5" /> {post?.sharesCount ?? 0} shares
                </span>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
