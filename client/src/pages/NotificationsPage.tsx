import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { EmptyState } from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatDateTime, formatStatusLabel } from '@/lib/format';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  fetchNotifications,
  markAllNotificationsReadThunk,
  markNotificationReadThunk,
} from '@/store/slices/notificationsSlice';

export function NotificationsPage() {
  const dispatch = useAppDispatch();
  const { items, unreadCount } = useAppSelector((s) => s.notifications);

  useEffect(() => {
    dispatch(fetchNotifications());
  }, [dispatch]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-stone-950">Notifications</h1>
          <p className="text-sm text-stone-600">
            AI generation, budget alerts, referral clicks, reward lifecycle, and payout updates.
          </p>
        </div>
        {unreadCount > 0 && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => dispatch(markAllNotificationsReadThunk())}
          >
            <CheckCheck className="h-4 w-4" />
            Mark All Read ({unreadCount})
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="You are all caught up"
          description="Notifications for campaign reviews, referrals, AI studio runs, and wallet updates appear here."
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <Card key={n.id} className={n.isRead ? 'opacity-80' : 'border-[#F2541B]/30 bg-rose-50/40'}>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Bell className="h-4 w-4 text-[#F2541B]" />
                    <span className="font-display text-sm font-semibold text-stone-900">{n.title}</span>
                    <Badge variant="neutral">{formatStatusLabel(n.type)}</Badge>
                    {!n.isRead && <Badge variant="brand">New</Badge>}
                  </div>
                  <p className="text-xs text-stone-700">{n.message}</p>
                  <p className="text-[11px] text-stone-500">{formatDateTime(n.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  {n.link && (
                    <Button size="sm" variant="outline" asChild>
                      <Link to={n.link}>Open</Link>
                    </Button>
                  )}
                  {!n.isRead && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => dispatch(markNotificationReadThunk(n.id))}
                    >
                      Mark Read
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
