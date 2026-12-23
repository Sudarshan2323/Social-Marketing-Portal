import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, Eye, EyeOff, Heart, MessageCircle, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState, StatusBadge } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Textarea } from '@/components/ui/input';
import { apiRequest } from '@/lib/api';
import { formatDate } from '@/lib/format';

interface BusinessPostRecord {
  id: string;
  slug: string;
  campaignId: string | null;
  title: string;
  caption: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  ctaText: string;
  destinationUrl: string;
  category: string;
  occasionName: string | null;
  likesCount: number;
  commentsCount: number;
  qualifiedViewsCount: number;
  sharesCount: number;
  isPublished: boolean;
  moderationStatus?: 'active' | 'hidden' | 'removed';
  moderationReason?: string | null;
  createdAt: string;
}

export function BusinessPostsPage() {
  const [posts, setPosts] = useState<BusinessPostRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<BusinessPostRecord | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [editCta, setEditCta] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const loadPosts = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<BusinessPostRecord[]>('/api/posts/mine');
      setPosts(res.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load your posts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPosts();
  }, []);

  const openEdit = (p: BusinessPostRecord) => {
    setEditing(p);
    setEditTitle(p.title);
    setEditCaption(p.caption);
    setEditCta(p.ctaText);
    setEditUrl(p.destinationUrl);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await apiRequest(`/api/posts/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle,
          caption: editCaption,
          ctaText: editCta,
          destinationUrl: editUrl,
        }),
      });
      toast.success('Post updated');
      setEditing(null);
      await loadPosts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update post');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (p: BusinessPostRecord) => {
    try {
      await apiRequest(`/api/posts/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublished: !p.isPublished }),
      });
      toast.success(p.isPublished ? 'Post unpublished' : 'Post published to feed');
      await loadPosts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to change post status');
    }
  };

  const handleDelete = async (p: BusinessPostRecord) => {
    try {
      await apiRequest(`/api/posts/${p.id}`, { method: 'DELETE' });
      toast.success('Post deleted');
      setPosts((prev) => prev.filter((item) => item.id !== p.id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete post');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#111111]">My Posts</h1>
          <p className="text-sm text-[#6B7280]">
            View, edit, publish, unpublish, or delete your business posts.
          </p>
        </div>
        <Button size="sm" asChild>
          <Link to="/studio">
            <Plus className="h-4 w-4" />
            New Post
          </Link>
        </Button>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-72 animate-pulse rounded-2xl bg-[#EAEAEF]" />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <EmptyState
          title="No posts yet"
          description="Create your first poster or video in Studio and publish directly to the feed."
          actionLabel="Create Post"
          onAction={() => {
            window.location.href = '/studio';
          }}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => {
            const statusLabel =
              p.moderationStatus === 'removed'
                ? 'removed'
                : p.moderationStatus === 'hidden'
                  ? 'hidden'
                  : p.isPublished
                    ? 'active'
                    : 'draft';

            return (
              <Card key={p.id} className="overflow-hidden">
                <Link
                  to={p.slug ? `/post/${p.slug}` : `/campaigns/${p.campaignId}`}
                  className="block aspect-[4/5] bg-[#071329]"
                >
                  <img
                    src={p.mediaUrl}
                    alt={p.title}
                    className="h-full w-full object-contain"
                  />
                </Link>
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-semibold text-[#111111]">
                        {p.title}
                      </p>
                      <p className="text-[11px] text-[#6B7280]">{formatDate(p.createdAt)}</p>
                    </div>
                    <StatusBadge status={statusLabel} />
                  </div>

                  <p className="line-clamp-2 text-xs text-[#4B5563]">{p.caption}</p>

                  <div className="flex items-center gap-4 text-xs text-[#6B7280] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Heart className="h-3.5 w-3.5 text-[#F2541B]" /> {p.likesCount}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="h-3.5 w-3.5" /> {p.commentsCount}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3.5 w-3.5" /> {p.qualifiedViewsCount}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 border-t border-[#F1F1F4] pt-3">
                    {p.moderationStatus !== 'removed' && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => openEdit(p)}>
                          <Edit3 className="h-3.5 w-3.5" /> Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleTogglePublish(p)}
                        >
                          {p.isPublished ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" /> Unpublish
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" /> Publish
                            </>
                          )}
                        </Button>
                      </>
                    )}
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => void handleDelete(p)}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Post Dialog */}
      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Post</DialogTitle>
            <DialogDescription>
              Update your post title, caption, or optional button link.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={handleSaveEdit}>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#111111]">Title</label>
              <Input
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#111111]">Caption</label>
              <Textarea
                required
                value={editCaption}
                onChange={(e) => setEditCaption(e.target.value)}
              />
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#111111]">
                  Button Label (Optional)
                </label>
                <Input
                  value={editCta}
                  onChange={(e) => setEditCta(e.target.value)}
                  placeholder="e.g. Visit Shop"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#111111]">
                  Button URL (Optional)
                </label>
                <Input
                  value={editUrl}
                  onChange={(e) => setEditUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <Button type="submit" className="flex-1" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
