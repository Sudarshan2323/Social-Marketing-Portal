import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  ChevronRight,
  Coins,
  Grid3X3,
  LogOut,
  Megaphone,
  Share2,
  Sparkles,
  Store,
  Wallet,
} from 'lucide-react';
import { ProfileSettingsContent } from '@/pages/ProfilePage';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { logoutUser } from '@/store/slices/authSlice';

interface SettingsRow {
  label: string;
  to: string;
  icon: typeof Bell;
  meta?: string;
  badge?: number;
}

export function SettingsActivityPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { user } = useAppSelector((s) => s.auth);
  const { unreadCount } = useAppSelector((s) => s.notifications);
  const businessTokenBalance = useAppSelector((s) => s.business.tokenBalance);
  const businessProfile = useAppSelector((s) => s.business.profile);

  if (!user) return null;

  const isAdmin = user.role === 'admin';
  const isBusiness = user.role === 'business';
  const effectiveTokens =
    isBusiness && businessProfile
      ? businessProfile.tokenBalance
      : businessTokenBalance || user.tokenBalance || 0;

  const howYouUseRows: SettingsRow[] = [
    { label: 'Notifications', to: '/notifications', icon: Bell, badge: unreadCount },
    { label: 'Earnings & Wallet', to: '/wallet', icon: Wallet },
    { label: 'Referrals & Shares', to: '/referrals', icon: Share2 },
    {
      label: 'Tokens & Subscriptions',
      to: '/billing',
      icon: Coins,
      meta: isBusiness ? `${effectiveTokens} tok` : undefined,
    },
  ];

  const creatorRows: SettingsRow[] = isBusiness
    ? [
        { label: 'My Posts', to: '/business/posts', icon: Grid3X3 },
        { label: 'Dashboard & Analytics', to: '/business', icon: BarChart3 },
        { label: 'Create AI Poster / Video', to: '/studio', icon: Sparkles },
        { label: 'Campaigns & Reach Range', to: '/business/campaigns', icon: Megaphone },
        { label: 'Business Profile & GPS Pin', to: '/business/onboarding', icon: Store },
      ]
    : [{ label: 'Upgrade to Business Account', to: '/upgrade-business', icon: Store }];

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate('/');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Go back"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(isAdmin ? '/admin' : '/'))}
          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-ink hover:bg-paper-2"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
            Settings and activity
          </h1>
          <p className="text-xs capitalize text-muted">
            {user.handle} â€¢ {user.role} account
          </p>
        </div>
      </div>

      {/* Direct Account & Profile Settings */}
      <ProfileSettingsContent />

      {/* Non-Admin sections & Log out */}
      <div className="overflow-hidden rounded-3xl border border-rule bg-sheet shadow-none">
        {!isAdmin && howYouUseRows.length > 0 && (
          <>
            <section className="px-4 py-3 sm:px-6">
              <h2 className="mb-1.5 text-xs font-semibold text-muted">How you use PracharSetu</h2>
              <div className="divide-y divide-paper-2">
                {howYouUseRows.map((row) => {
                  const Icon = row.icon;
                  return (
                    <Link
                      key={row.to + row.label}
                      to={row.to}
                      className="flex min-h-[50px] items-center justify-between gap-3 py-2.5 text-ink transition-colors hover:bg-paper"
                    >
                      <span className="flex min-w-0 items-center gap-3.5">
                        <Icon className="h-5 w-5 shrink-0 stroke-[1.75] text-ink" />
                        <span className="truncate text-sm font-normal">{row.label}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        {row.badge !== undefined && row.badge > 0 && (
                          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-deep px-1.5 text-[11px] font-bold text-accent-ink">
                            {row.badge}
                          </span>
                        )}
                        {row.meta && <span className="text-xs font-medium text-muted">{row.meta}</span>}
                        <ChevronRight className="h-4 w-4 text-muted" />
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
            <div className="h-1.5 bg-paper-2" />
          </>
        )}

        {!isAdmin && creatorRows.length > 0 && (
          <>
            <section className="px-4 py-3 sm:px-6">
              <h2 className="mb-1.5 text-xs font-semibold text-muted">
                {isBusiness ? 'Business & creator tools' : 'Grow your account'}
              </h2>
              <div className="divide-y divide-paper-2">
                {creatorRows.map((row) => {
                  const Icon = row.icon;
                  return (
                    <Link
                      key={row.to}
                      to={row.to}
                      className="flex min-h-[50px] items-center justify-between gap-3 py-2.5 text-ink transition-colors hover:bg-paper"
                    >
                      <span className="flex min-w-0 items-center gap-3.5">
                        <Icon className="h-5 w-5 shrink-0 stroke-[1.75] text-ink" />
                        <span className="truncate text-sm font-normal">{row.label}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
                    </Link>
                  );
                })}
              </div>
            </section>
            <div className="h-1.5 bg-paper-2" />
          </>
        )}

        <section className="px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex min-h-[50px] w-full cursor-pointer items-center justify-between gap-3 py-2.5 text-left text-danger transition-colors hover:bg-danger-soft/50"
          >
            <span className="flex items-center gap-3.5">
              <LogOut className="h-5 w-5 shrink-0 stroke-[1.75]" />
              <span className="text-sm font-semibold">Log out {user.handle}</span>
            </span>
          </button>
        </section>
      </div>
    </div>
  );
}
