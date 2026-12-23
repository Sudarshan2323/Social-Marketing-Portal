import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Copy,
  Eye,
  Film,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Send,
  SlidersHorizontal,
} from 'lucide-react';
import { toast } from 'sonner';
import { AuthPromptDialog } from '@/components/AuthPromptDialog';
import {
  EASE_OUT_EXPO,
  SafeMediaImage,
  StaggerGroup,
  StaggerItem,
} from '@/components/motion';
import { EmptyState, ErrorBanner, SkeletonGrid } from '@/components/shared';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Select, Textarea } from '@/components/ui/input';
import { apiRequest } from '@/lib/api';
import { formatDate, getOrCreateVisitorSessionId } from '@/lib/format';
import { DEFAULT_FEED_RADIUS_KM, VIEWER_RADIUS_OPTIONS } from '@/lib/geo';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  addPostComment,
  fetchFeedPosts,
  fetchPostComments,
  resetFeedFilters,
  setFeedFilters,
  toggleLikePost,
} from '@/store/slices/feedSlice';
import { createShareLink } from '@/store/slices/referralsSlice';

const OCCASION_STORIES = [
  { label: 'All', value: '' },
  { label: 'Independence', value: 'Independence' },
  { label: 'Lakshmi', value: 'Lakshmi' },
  { label: 'Christmas', value: 'Christmas' },
  { label: 'Diwali', value: 'Diwali' },
  { label: 'Thank You', value: 'Thank You' },
  { label: 'Birthday', value: 'Birthday' },
  { label: 'Ganesh', value: 'Ganesh' },
  { label: 'Holi', value: 'Holi' },
  { label: 'Eid', value: 'Eid' },
  { label: 'Anniversary', value: 'Anniversary' },
];

export function FeedPage() {
  const dispatch = useAppDispatch();
  const { items, pagination, filters, loading, error, commentsByPost } = useAppSelector(
    (s) => s.feed,
  );
  const { user } = useAppSelector((s) => s.auth);
  const { coords: gpsCoords } = useAppSelector((s) => s.geo);

  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [authActionLabel, setAuthActionLabel] = useState('continue');
  const [expandedCommentsPostId, setExpandedCommentsPostId] = useState<string | null>(null);
  const [inlineCommentByPost, setInlineCommentByPost] = useState<Record<string, string>>({});
  const [heartFlashPostId, setHeartFlashPostId] = useState<string | null>(null);

  const [shareDialogUrl, setShareDialogUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<
    'misleading' | 'abusive' | 'spam' | 'inappropriate' | 'fraud'
  >('misleading');
  const [reportDetails, setReportDetails] = useState('');

  useEffect(() => {
    dispatch(
      fetchFeedPosts({
        limit: 12,
        radiusKm: gpsCoords ? DEFAULT_FEED_RADIUS_KM : 0,
      }),
    );
  }, [dispatch, gpsCoords]);

  const applyFilters = (patch: Partial<typeof filters>) => {
    const next = { ...filters, ...patch, page: patch.page ?? 1 };
    dispatch(setFeedFilters(next));
    dispatch(fetchFeedPosts(next));
  };

  const handleLike = async (
    postId: string,
    campaignId: string | null,
    currentlyLiked: boolean,
  ) => {
    if (!user) {
      setAuthActionLabel('like posts');
      setAuthDialogOpen(true);
      return;
    }
    try {
      const shareCode = localStorage.getItem('pracharsetu_pending_share') ?? undefined;
      const refCode = localStorage.getItem('pracharsetu_pending_ref') ?? undefined;
      await dispatch(
        toggleLikePost({
          postId,
          campaignId,
          currentlyLiked,
          visitorSessionId: getOrCreateVisitorSessionId(),
          shareCode,
          refCode,
        }),
      ).unwrap();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update like');
    }
  };

  const handleDoubleTapLike = (postId: string, campaignId: string | null, hasLiked: boolean) => {
    if (!user) {
      setAuthActionLabel('like posts');
      setAuthDialogOpen(true);
      return;
    }
    setHeartFlashPostId(postId);
    setTimeout(() => setHeartFlashPostId((prev) => (prev === postId ? null : prev)), 650);
    if (!hasLiked) {
      void handleLike(postId, campaignId, false);
    }
  };

  const handleShare = async (postId: string, campaignId: string | null, postTitle: string) => {
    if (!user) {
      setAuthActionLabel('share posts');
      setAuthDialogOpen(true);
      return;
    }
    try {
      const link = await dispatch(
        createShareLink({ postId, ...(campaignId ? { campaignId } : {}) }),
      ).unwrap();
      const fullUrl = `${window.location.origin}${link.sharePath}`;
      setShareDialogUrl(fullUrl);
      setCopied(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : `Could not create share link for "${postTitle}"`,
      );
    }
  };

  const handleToggleComments = (postId: string) => {
    if (expandedCommentsPostId === postId) {
      setExpandedCommentsPostId(null);
      return;
    }
    setExpandedCommentsPostId(postId);
    dispatch(fetchPostComments(postId));
  };

  const handleInlineCommentSubmit = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    const body = (inlineCommentByPost[postId] ?? '').trim();
    if (!body) return;
    if (!user) {
      setAuthActionLabel('comment on posts');
      setAuthDialogOpen(true);
      return;
    }
    try {
      const shareCode = localStorage.getItem('pracharsetu_pending_share') ?? undefined;
      const refCode = localStorage.getItem('pracharsetu_pending_ref') ?? undefined;
      await dispatch(
        addPostComment({
          postId,
          body,
          visitorSessionId: getOrCreateVisitorSessionId(),
          shareCode,
          refCode,
        }),
      ).unwrap();
      setInlineCommentByPost((prev) => ({ ...prev, [postId]: '' }));
      setExpandedCommentsPostId(postId);
      dispatch(fetchPostComments(postId));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to post comment');
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTargetId) return;
    try {
      await apiRequest('/api/moderation/reports', {
        method: 'POST',
        body: JSON.stringify({
          targetType: 'post',
          targetId: reportTargetId,
          reason: reportReason,
          details: reportDetails,
        }),
      });
      toast.success('Report submitted for moderation review');
      setReportTargetId(null);
      setReportDetails('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit report');
    }
  };

  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-5">
      {/* Center Instagram Feed Column */}
      <div className="w-full space-y-5">
        {/* Instagram-Style Occasion Stories Tray */}
        <div className="feed-occasions flex gap-5 overflow-x-auto border-y border-rule bg-transparent py-3.5">
          {user?.role === 'business' && (
            <Link to="/studio" className="flex shrink-0 flex-col items-center gap-1.5">
              <div className="feed-occasion-mark is-create">
                <Plus className="h-5 w-5" />
              </div>
              <span className="max-w-[64px] truncate text-[11px] font-medium text-ink">
                New Post
              </span>
            </Link>
          )}
          {OCCASION_STORIES.map((story) => {
            const active = filters.occasion === story.value;
            return (
              <button
                key={story.label}
                type="button"
                onClick={() => applyFilters({ occasion: story.value })}
                className={`feed-occasion cursor-pointer ${active ? 'is-active' : ''}`}
              >
                <span>{story.label}</span>
              </button>
            );
          })}
        </div>

  const activeRadius = filters.radiusKm ?? DEFAULT_FEED_RADIUS_KM;

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,640px)_280px] xl:justify-center">
      {/* Main Editorial Feed Column */}
      <div className="min-w-0 space-y-6">
        {error && (
          <ErrorBanner message={error} onRetry={() => dispatch(fetchFeedPosts(undefined))} />
        )}

        {loading ? (
          <SkeletonGrid count={2} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No posts match this filter yet"
            description="Reset filters or widen your distance radius to see more local greetings."
            actionLabel="Show all posts"
            onAction={resetAll}
          />
        ) : (
          <StaggerGroup className="space-y-6" stagger={0.07}>
            {items.map((post) => {
              const postComments = commentsByPost[post.id] ?? [];
              const commentsOpen = expandedCommentsPostId === post.id;
              const initials = post.author.name
                .split(' ')
                .slice(0, 2)
                .map((s) => s[0])
                .join('')
                .toUpperCase();

              return (
                <article
                  key={post.id}
                  className="overflow-hidden rounded-2xl border border-rule bg-sheet"
                >
                  {/* Instagram Individual Post Header */}
                  <div className="flex items-start justify-between gap-2 px-4 py-3 sm:items-center">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="feed-post-avatar flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-deep">
                        {initials || 'PS'}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {user && (
                          <button
                            type="button"
                            aria-label="Report post"
                            onClick={() => setReportTargetId(post.id)}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-white/65 hover:text-[#0F172A]"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Media Frame (Double-Click to Like with Spring Heart Burst) */}
                    <div
                      onDoubleClick={() =>
                        handleDoubleTapLike(post.id, post.campaignId, post.hasLiked)
                      }
                      className="group relative aspect-[4/3] w-full cursor-pointer overflow-hidden bg-[#0F172A] select-none sm:aspect-square"
                    >
                      <SafeMediaImage
                        src={post.mediaUrl}
                        alt={post.title}
                        fallbackTitle={post.occasionName || post.title}
                        className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.02]"
                      />
                      {post.mediaType === 'video' && (
                        <span className="absolute right-3.5 top-3.5 inline-flex items-center gap-1 rounded-lg border border-white/25 bg-[#0F172A]/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md">
                          <Film className="h-3 w-3" /> Video
                        </span>
                      )}
                      <AnimatePresence>
                        {heartFlashPostId === post.id && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.45 }}
                            animate={{ opacity: 1, scale: 1.08 }}
                            exit={{ opacity: 0, scale: 1.3 }}
                            transition={{ duration: 0.42, ease: EASE_OUT_EXPO }}
                            className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0F172A]/15"
                          >
                            <Heart className="h-24 w-24 fill-white text-white drop-shadow-xl" />
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Action Bar & Meta */}
                    <div className="space-y-3 px-5 pb-5 pt-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          <motion.button
                            type="button"
                            whileHover={{ scale: 1.04 }}
                            whileTap={{ scale: 0.86 }}
                            aria-label={post.hasLiked ? 'Unlike post' : 'Like post'}
                            onClick={() => handleLike(post.id, post.campaignId, post.hasLiked)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-[#0F172A] transition-colors hover:bg-white/65"
                          >
                            <motion.span
                              animate={post.hasLiked ? { scale: [1, 1.32, 1] } : { scale: 1 }}
                              transition={{ duration: 0.28 }}
                              className="inline-flex"
                            >
                              <Heart
                                className={`h-5 w-5 transition-colors ${
                                  post.hasLiked
                                    ? 'fill-[#BE123C] text-[#BE123C]'
                                    : 'text-[#334155]'
                                }`}
                              />
                            </motion.span>
                            <span className="font-mono text-xs tabular-nums text-[#334155]">
                              {post.likesCount.toLocaleString('en-IN')}
                            </span>
                          </motion.button>

                          <motion.button
                            type="button"
                            whileHover={{ scale: 1.04 }}
                            whileTap={{ scale: 0.9 }}
                            aria-label="Toggle comments"
                            onClick={() => handleToggleComments(post.id)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-[#334155] transition-colors hover:bg-white/65 hover:text-[#0F172A]"
                          >
                            <MessageCircle className="h-5 w-5" />
                            <span className="font-mono text-xs tabular-nums">
                              {post.commentsCount}
                            </span>
                          </motion.button>

                          <motion.button
                            type="button"
                            whileHover={{ scale: 1.04 }}
                            whileTap={{ scale: 0.9 }}
                            aria-label="Share and earn"
                            onClick={() => handleShare(post.id, post.campaignId, post.title)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-[#334155] transition-colors hover:bg-white/65 hover:text-[#0F172A]"
                          >
                            <Send className="h-4.5 w-4.5" />
                            <span className="hidden text-xs sm:inline">Share</span>
                          </motion.button>
                        </div>

                        <div className="flex items-center gap-3 text-xs text-[#64748B]">
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Eye className="h-3.5 w-3.5" />
                            {post.qualifiedViewsCount.toLocaleString('en-IN')}
                          </span>
                          {(post.slug || post.campaignId) && (
                            <Link
                              to={post.slug ? `/post/${post.slug}` : `/campaigns/${post.campaignId}`}
                              className="font-semibold text-[#1D4ED8] hover:underline"
                            >
                              Details
                            </Link>
                          )}
                        </div>
                      </div>

                      {/* Caption & Unboxed Metadata */}
                      <div className="space-y-1.5">
                        <p className="text-[14px] leading-relaxed text-[#0F172A]">
                          <Link
                            to={`/u/${encodeURIComponent(post.author.handle)}`}
                            className="text-sm font-semibold text-ink hover:underline"
                          >
                            {post.author.handle}
                          </Link>
                          <span className="whitespace-nowrap text-[11px] text-muted">
                            {formatDate(post.createdAt)}
                          </span>
                        </div>
                        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted">
                          <span className="truncate">{post.author.locationLabel}</span>
                          {post.occasionName && (
                            <span className="whitespace-nowrap font-medium text-accent">
                              {post.occasionName}
                            </span>
                          )}
                        </p>

                        {(post.hashtags.length > 0 || post.isSponsored) && (
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B]">
                            {post.isSponsored && (
                              <span className="font-medium text-[#047857]">Reward campaign</span>
                            )}
                            {post.isSponsored && post.hashtags.length > 0 && (
                              <span aria-hidden="true" className="text-[#CBD5E1]">
                                ·
                              </span>
                            )}
                            {post.hashtags.length > 0 && (
                              <span className="text-[#1D4ED8]/85">{post.hashtags.join(' ')}</span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Expandable Comments */}
                      {post.commentsCount > 0 && !commentsOpen && (
                        <button
                          type="button"
                          aria-label="Report post"
                          onClick={() => setReportTargetId(post.id)}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-paper-2"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Full-bleed Media Frame (Double-Click to Like) */}
                  <div
                    onDoubleClick={() =>
                      handleDoubleTapLike(post.id, post.campaignId, post.hasLiked)
                    }
                    className="group relative flex aspect-[4/5] w-full cursor-pointer items-center justify-center overflow-hidden bg-night select-none"
                  >
                    <img
                      src={post.mediaUrl}
                      alt={post.title}
                      className="h-full w-full object-contain "
                    />
                    {post.mediaType === 'video' && (
                      <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-overlay/70 px-2.5 py-1 text-[11px] font-semibold text-accent-ink">
                        <Film className="h-3 w-3" /> Video
                      </span>
                    )}
                    {heartFlashPostId === post.id && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-overlay/10">
                        <Heart className="h-20 w-20 fill-white text-accent-ink drop-shadow-lg" />
                      </div>
                    )}
                  </div>

                  {/* Instagram Action Bar */}
                  <div className="space-y-2.5 px-4 pb-4 pt-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={post.hasLiked ? 'Unlike post' : 'Like post'}
                          onClick={() => handleLike(post.id, post.campaignId, post.hasLiked)}
                          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-ink hover:bg-paper-2"
                        >
                          <Heart
                            className={`h-5 w-5 transition-transform active:scale-125 ${
                              post.hasLiked ? 'fill-brand text-accent' : 'text-ink'
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          aria-label="Toggle comments"
                          onClick={() => handleToggleComments(post.id)}
                          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-ink hover:bg-paper-2"
                        >
                          View all {post.commentsCount}{' '}
                          {post.commentsCount === 1 ? 'comment' : 'comments'}
                        </button>
                        <button
                          type="button"
                          aria-label="Share and earn"
                          onClick={() => handleShare(post.id, post.campaignId, post.title)}
                          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-ink hover:bg-paper-2"
                        >
                          <Send className="h-5 w-5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        {(post.slug || post.campaignId) && (
                          <Link
                            to={post.slug ? `/post/${post.slug}` : `/campaigns/${post.campaignId}`}
                            className="text-xs font-semibold text-accent hover:underline"
                          >
                            {postComments.map((c) => (
                              <p key={c.id} className="text-[13px] leading-snug text-[#334155]">
                                <span className="mr-1.5 font-semibold text-[#0F172A]">
                                  {c.userHandle || c.userName}
                                </span>
                                {c.body}
                              </p>
                            ))}
                            {postComments.length === 0 && (
                              <p className="text-xs text-[#94A3B8]">
                                No comments yet. Start the conversation.
                              </p>
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>

                    {/* Bold Likes & Views Counter */}
                    <div className="flex items-center gap-3 text-xs font-semibold text-ink tabular-nums">
                      <span>{post.likesCount.toLocaleString('en-IN')} likes</span>
                      <span className="inline-flex items-center gap-1 font-normal text-muted">
                        <Eye className="h-3.5 w-3.5" /> {post.qualifiedViewsCount.toLocaleString('en-IN')} views
                      </span>
                      {post.isSponsored && (
                        <span className="rounded bg-paper-2 px-1.5 py-0.5 text-[10px] font-medium text-muted">
                          Reward Post
                        </span>
                      )}
                    </div>

                    {/* Caption with @individual handle */}
                    <p className="text-sm leading-snug text-ink">
                      <Link
                        to={`/u/${encodeURIComponent(post.author.handle)}`}
                        className="mr-1.5 font-semibold hover:underline"
                      >
                        {post.author.handle}
                      </Link>
                      <span>{post.caption}</span>
                    </p>

                    {post.hashtags.length > 0 && (
                      <p className="text-xs font-medium text-success">
                        {post.hashtags.join(' ')}
                      </p>
                    )}

                    {/* View Comments Toggle */}
                    {post.commentsCount > 0 && !commentsOpen && (
                      <button
                        type="button"
                        onClick={() => handleToggleComments(post.id)}
                        className="cursor-pointer text-xs font-medium text-muted hover:text-ink"
                      >
                        View all {post.commentsCount} comment(s)
                      </button>
                    )}

                    {commentsOpen && (
                      <div className="space-y-2 border-t border-rule pt-2.5">
                        {postComments.map((c) => (
                          <p key={c.id} className="text-xs text-ink">
                            <span className="mr-1.5 font-semibold">
                              {c.userHandle || c.userName}
                            </span>
                            <span className="text-ink">{c.body}</span>
                          </p>
                        ))}
                        {postComments.length === 0 && (
                          <p className="text-xs text-muted">No comments yet.</p>
                        )}
                      </div>
                    )}

                    {/* Inline Instagram Comment Input (Login Compulsory) */}
                    {user ? (
                      <form
                        onSubmit={(e) => handleInlineCommentSubmit(e, post.id)}
                        className="flex items-center gap-2 border-t border-rule pt-2.5"
                      >
                        <input
                          type="text"
                          value={inlineCommentByPost[post.id] ?? ''}
                          onChange={(e) =>
                            setInlineCommentByPost((prev) => ({
                              ...prev,
                              [post.id]: e.target.value,
                            }))
                          }
                          placeholder="Add a comment..."
                          className="min-w-0 flex-1 bg-transparent text-xs text-ink placeholder:text-muted focus:outline-none"
                        />
                        {(inlineCommentByPost[post.id] ?? '').trim().length > 0 && (
                          <button
                            type="submit"
                            className="cursor-pointer text-xs font-semibold text-accent hover:text-brand-deep"
                          >
                            Post
                          </button>
                        )}
                      </form>
                    ) : (
                      <div className="flex items-center justify-between gap-2 border-t border-rule pt-2.5 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setAuthActionLabel('comment on posts');
                            setAuthDialogOpen(true);
                          }}
                          className="cursor-pointer text-left text-muted hover:text-ink"
                        >
                          Add a comment...
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-muted tabular-nums">
                  Page {pagination.page} of {pagination.totalPages}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pagination.page <= 1}
                    onClick={() => applyFilters({ page: pagination.page - 1 })}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => applyFilters({ page: pagination.page + 1 })}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </StaggerGroup>
        )}
      </div>

      {/* Right Contextual Discovery Rail (Desktop) */}
      <aside className="hidden space-y-6 xl:block">
        <div className="sticky top-[88px] space-y-5">
          {/* Distance Radius Controls */}
          <div className="ps-glass-panel space-y-3.5 rounded-2xl p-5 transition-all duration-300 hover:shadow-[0_18px_40px_-24px_rgba(15,23,42,0.22)]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[#0F172A]">Feed radius</h2>
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#64748B]" />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {VIEWER_RADIUS_OPTIONS.map((opt) => {
                const selected = activeRadius === opt.value;
                return (
                  <motion.button
                    key={opt.value}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => applyFilters({ radiusKm: opt.value })}
                    className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-200 ${
                      selected
                        ? 'bg-[#0F172A] text-white shadow-sm'
                        : 'bg-white/60 text-[#475569] ring-1 ring-[#CBD5E1]/40 hover:bg-white hover:text-[#0F172A]'
                    }`}
                  >
                    {opt.label}
                  </motion.button>
                );
              })}
            </div>
            {gpsCoords && (
              <p className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-[#64748B]">
                <MapPin className="h-3 w-3 shrink-0" />
                {gpsCoords.lat.toFixed(2)}, {gpsCoords.lng.toFixed(2)}
              </p>
            )}
          </div>

          {/* Reward Filter */}
          <div className="ps-glass-panel space-y-3 rounded-2xl p-5 transition-all duration-300 hover:shadow-[0_18px_40px_-24px_rgba(15,23,42,0.22)]">
            <h2 className="font-display text-sm font-semibold text-[#0F172A]">Campaign type</h2>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/50 p-1 ring-1 ring-[#CBD5E1]/35">
              {[
                { key: 'all', label: 'All posts' },
                { key: 'true', label: 'Rewards only' },
              ].map((tab) => {
                const active = (filters.rewardEnabled || 'all') === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() =>
                      applyFilters({
                        rewardEnabled: tab.key as 'all' | 'true',
                      })
                    }
                    className={`cursor-pointer rounded-lg px-2 py-1.5 text-xs font-medium transition-all duration-200 ${
                      active
                        ? 'bg-white text-[#0F172A] shadow-xs ring-1 ring-[#CBD5E1]/40'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quiet Creator Callout */}
          <div className="space-y-3 rounded-2xl border border-white/15 bg-[#0F172A]/88 p-5 text-white shadow-[0_20px_48px_-24px_rgba(15,23,42,0.5)] backdrop-blur-xl transition-transform duration-300 hover:-translate-y-0.5">
            <h2 className="font-display text-base font-semibold leading-snug">
              Design &amp; publish occasion posters in minutes
            </h2>
            <p className="text-xs leading-relaxed text-slate-300">
              Create branded posters, launch local reward campaigns, and track verified shares in
              one place.
            </p>
            <Button asChild variant="accent" size="sm" className="w-full">
              <Link to={user?.role === 'business' ? '/studio' : '/upgrade-business'}>
                {user?.role === 'business' ? 'Open Creative Studio' : 'Start a business'}
              </Link>
            </Button>
          </div>
        </div>
      </aside>

      <AuthPromptDialog
        open={authDialogOpen}
        onOpenChange={setAuthDialogOpen}
        actionLabel={authActionLabel}
      />

      {/* Share Link Dialog */}
      <Dialog
        open={Boolean(shareDialogUrl)}
        onOpenChange={(open) => !open && setShareDialogUrl(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Your share link</DialogTitle>
            <DialogDescription>
              Earn verified rewards when friends view or like this post through your link.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input readOnly value={shareDialogUrl ?? ''} className="font-mono text-xs" />
            <Button
              className="w-full"
              variant="accent"
              onClick={() => {
                if (shareDialogUrl) {
                  void navigator.clipboard.writeText(shareDialogUrl);
                  setCopied(true);
                  toast.success('Share link copied');
                }
              }}
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy link'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Report Post Dialog */}
      <Dialog
        open={Boolean(reportTargetId)}
        onOpenChange={(open) => !open && setReportTargetId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Flag className="h-4 w-4 text-accent" /> Report Post
            </DialogTitle>
            <DialogDescription>
              Flag misleading, abusive, or inappropriate content for moderation review.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={handleSubmitReport}>
            <Select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value as typeof reportReason)}
            >
              <option value="misleading">Misleading details</option>
              <option value="spam">Spam</option>
              <option value="inappropriate">Inappropriate content</option>
              <option value="abusive">Abusive content</option>
              <option value="fraud">Suspicious / fraudulent</option>
            </Select>
            <Textarea
              required
              minLength={5}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Explain why you are reporting this post..."
            />
            <Button type="submit" className="w-full">
              Submit report
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
