import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowLeft,
  Bell,
  Compass,
  CreditCard,
  Home,
  LayoutDashboard,
  LogOut,
  Megaphone,
  PlusSquare,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { AuthPromptDialog } from '@/components/AuthPromptDialog';
import { SPRING_SNAPPY } from '@/components/motion';
import { BrandMark } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { logoutUser } from '@/store/slices/authSlice';
import { fetchNotifications } from '@/store/slices/notificationsSlice';

interface TabItem {
  id: string;
  to: string;
  label: string;
  icon: typeof Home;
  requiresAuth?: boolean;
  matchPaths?: string[];
}

const ADMIN_SECTIONS = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'subscriptions', label: 'Subscriptions', icon: CreditCard },
  { id: 'posts', label: 'Moderation', icon: ShieldCheck },
  { id: 'campaigns', label: 'Campaigns', icon: Megaphone },
  { id: 'finance', label: 'Payouts', icon: Wallet },
  { id: 'users_biz', label: 'Accounts', icon: Users },
  { id: 'catalog', label: 'Catalog', icon: Sparkles },
  { id: 'governance', label: 'Audit & Settings', icon: ScrollText },
] as const;

function resolvePageTitle(pathname: string, adminTab: string): string {
  if (pathname === '/' || pathname === '/feed') return 'Community Feed';
  if (pathname === '/search') return 'Discover';
  if (pathname === '/pricing' || pathname === '/plans') return 'Plans & Pricing';
  if (pathname === '/studio' || pathname === '/business/studio') return 'Creative Studio';
  if (pathname === '/wallet') return 'Wallet & Payouts';
  if (pathname === '/referrals') return 'Referrals';
  if (pathname === '/notifications') return 'Notifications';
  if (pathname === '/profile') return 'Profile';
  if (pathname === '/settings') return 'Settings & Activity';
  if (pathname === '/login') return 'Sign in';
  if (pathname === '/register') return 'Create account';
  if (pathname === '/upgrade-business' || pathname === '/business/onboarding') return 'Business Setup';
  if (pathname === '/billing' || pathname === '/business/billing') return 'Billing & Tokens';
  if (pathname === '/business') return 'Business Overview';
  if (pathname === '/business/campaigns') return 'Campaigns';
  if (pathname === '/business/posts') return 'My Posts';
  if (pathname.startsWith('/u/')) return 'Creator Profile';
  if (pathname.startsWith('/campaigns/') || pathname.startsWith('/post/')) return 'Post Details';
  if (pathname === '/admin') {
    const match = ADMIN_SECTIONS.find((s) => s.id === adminTab);
    return match ? `Admin / ${match.label}` : 'Admin Console';
  }
  return 'PracharSetu';
}

export function AppShell({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user } = useAppSelector((s) => s.auth);
  const { unreadCount } = useAppSelector((s) => s.notifications);
  const adminSubscriptions = useAppSelector((s) => s.admin.subscriptions);
  const adminPayments = useAppSelector((s) => s.admin.payments);

  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [authActionLabel, setAuthActionLabel] = useState('continue');

  useEffect(() => {
    if (user) {
      dispatch(fetchNotifications());
    }
  }, [dispatch, user]);

  const isAdmin = user?.role === 'admin';
  const isBusiness = user?.role === 'business';
  const currentAdminTab =
    location.pathname === '/admin' ? searchParams.get('tab') || 'overview' : '';

  const pendingSubCount = adminSubscriptions.filter(
    (s) => s.status === 'pending_approval' || s.paymentValidationStatus === 'pending_admin_review',
  ).length;
  const linkedPendingIds = new Set(
    adminSubscriptions
      .filter(
        (s) => s.status === 'pending_approval' || s.paymentValidationStatus === 'pending_admin_review',
      )
      .map((s) => s.paymentId)
      .filter(Boolean),
  );
  const pendingDirectCount = adminPayments.filter(
    (p) =>
      p.status === 'authorized' &&
      !linkedPendingIds.has(p.id) &&
      (p.purpose === 'business_wallet_topup' || p.purpose === 'campaign_funding'),
  ).length;
  const totalPendingUpiCount = pendingSubCount + pendingDirectCount;

  const adminNav: TabItem[] = [
    { id: 'feed', to: '/feed', label: 'Feed', icon: Compass, matchPaths: ['/', '/feed'] },
    { id: 'alerts', to: '/notifications', label: 'Alerts', icon: Bell, matchPaths: ['/notifications'] },
    { id: 'settings', to: '/settings', label: 'Settings', icon: Settings, matchPaths: ['/settings', '/profile'] },
  ];

  const createTarget = isBusiness ? '/studio' : '/upgrade-business';
  const unifiedTabs: TabItem[] = [
    {
      id: 'home',
      to: '/',
      label: 'Feed',
      icon: Home,
      matchPaths: ['/', '/feed'],
    },
    {
      id: 'search',
      to: '/search',
      label: 'Search',
      icon: Search,
      matchPaths: ['/search'],
    },
    {
      id: 'create',
      to: createTarget,
      label: 'Create',
      icon: PlusSquare,
      requiresAuth: true,
      matchPaths: ['/studio', '/business/studio', '/upgrade-business'],
    },
    {
      id: 'wallet',
      to: '/wallet',
      label: 'Wallet',
      icon: Wallet,
      requiresAuth: true,
      matchPaths: ['/wallet', '/referrals'],
    },
    {
      id: 'settings',
      to: '/settings',
      label: 'Settings',
      icon: Settings,
      requiresAuth: true,
      matchPaths: [
        '/settings',
        '/profile',
        '/billing',
        '/business/billing',
        '/business/onboarding',
        '/notifications',
      ],
    },
  ];

  const businessLinks: TabItem[] = [
    { id: 'biz-overview', to: '/business', label: 'Overview', icon: LayoutDashboard, matchPaths: ['/business'] },
    { id: 'biz-campaigns', to: '/business/campaigns', label: 'Campaigns', icon: Megaphone, matchPaths: ['/business/campaigns'] },
    { id: 'biz-posts', to: '/business/posts', label: 'My Posts', icon: Sparkles, matchPaths: ['/business/posts'] },
    { id: 'biz-billing', to: '/business/billing', label: 'Billing', icon: CreditCard, matchPaths: ['/business/billing', '/billing'] },
  ];

  const isTabActive = (item: TabItem) => {
    if (item.id === 'home') {
      return location.pathname === '/' || location.pathname === '/feed';
    }
    if (item.matchPaths) {
      return item.matchPaths.includes(location.pathname);
    }
    return location.pathname === item.to;
  };

  const showGlobalBackArrow =
    location.pathname !== '/' &&
    location.pathname !== '/feed' &&
    location.pathname !== '/pricing' &&
    location.pathname !== '/settings' &&
    !(isAdmin && location.pathname === '/admin');

  const handleGoBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(isAdmin ? '/admin' : '/');
    }
  };

  const handleTabClick = (e: React.MouseEvent, item: TabItem) => {
    if (item.requiresAuth && !user) {
      e.preventDefault();
      setAuthActionLabel(
        item.id === 'create'
          ? 'create posters'
          : item.id === 'wallet'
            ? 'view your wallet'
            : 'open settings',
      );
      setAuthDialogOpen(true);
    }
  };

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate('/');
  };

  const navItems = isAdmin ? adminNav : unifiedTabs;
  const pageTitle = resolvePageTitle(location.pathname, currentAdminTab);
  const initials = (user?.name || 'P')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="app-shell min-h-screen bg-paper text-ink">
      {/* Mobile/Tablet Top Header */}
      <header className="app-mobile-header sticky top-0 z-40 border-b border-rule bg-sheet lg:hidden">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4">
          <Link to={isAdmin ? '/admin' : '/'} className="flex items-center gap-2">
            <BrandMark size={20} />
            <span className="font-display text-[17px] font-bold tracking-tight text-ink">
              PracharSetu
            </span>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <Link
                to="/notifications"
                aria-label="Notifications"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-ink hover:bg-paper-2"
              >
                <Bell className="h-4.5 w-4.5 stroke-[1.8]" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-deep px-1 text-[10px] font-bold text-accent-ink">
                    {unreadCount}
                  </span>
                )}
              </Link>
            ) : (
              <Button
                size="sm"
                onClick={() => {
                  setAuthActionLabel('continue');
                  setAuthDialogOpen(true);
                }}
              >
                Sign in
              </Button>
            )}
          </div>
        </div>

        {/* Mobile Admin Section Strip */}
        {isAdmin && (
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-rule px-3 py-2">
            {ADMIN_SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const active = location.pathname === '/admin' && currentAdminTab === sec.id;
              const badge =
                sec.id === 'subscriptions' && totalPendingUpiCount > 0
                  ? totalPendingUpiCount
                  : undefined;
              return (
                <Link
                  key={sec.id}
                  to={`/admin?tab=${sec.id}`}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
                    active
                      ? 'bg-brand-soft font-semibold text-ink'
                      : 'text-ink-2 hover:bg-paper-2 hover:text-ink',
                  )}
                >
                  <Icon
                    className={cn(
                      'h-3.5 w-3.5 shrink-0',
                      active ? 'text-accent' : 'text-muted',
                    )}
                  />
                  <span>{sec.label}</span>
                  {badge && (
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-deep px-1 text-[10px] font-bold text-accent-ink">
                      {badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        )}
      </header>

      <div className="flex min-h-screen">
        {/* Desktop Left Rail */}
        <aside className="app-rail hidden w-[248px] shrink-0 border-r border-rule bg-sheet lg:block">
          <div className="sticky top-0 flex h-screen flex-col justify-between overflow-y-auto px-3 py-5">
            <div className="space-y-4">
              <Link to={isAdmin ? '/admin' : '/'} className="flex items-center gap-2 px-3 pt-1">
                <BrandMark size={22} />
                <span className="font-display text-[18px] font-bold tracking-tight text-ink">
                  PracharSetu
                </span>
              </Link>

              {/* Primary Navigation */}
              <div className="space-y-1">
                <p className="px-2.5 pb-1 text-[11px] font-medium text-[#64748B]">
                  {isAdmin ? 'Admin Console' : 'Explore'}
                </p>
                <nav className="space-y-0.5">
                  {isAdmin &&
                    ADMIN_SECTIONS.map((sec) => {
                      const Icon = sec.icon;
                      const active = location.pathname === '/admin' && currentAdminTab === sec.id;
                      const badge =
                        sec.id === 'subscriptions' && totalPendingUpiCount > 0
                          ? totalPendingUpiCount
                          : undefined;
                      return (
                        <Link
                          key={sec.id}
                          to={`/admin?tab=${sec.id}`}
                          className={cn(
                            'relative flex min-h-[38px] items-center justify-between rounded-xl px-2.5 py-2 text-[13.5px] whitespace-nowrap transition-all duration-200 hover:translate-x-0.5',
                            active
                              ? 'font-semibold text-[#1D4ED8]'
                              : 'font-medium text-[#475569] hover:text-[#0F172A] hover:bg-white/55',
                          )}
                        >
                          {active && (
                            <motion.span
                              layoutId="sidebar-active-pill"
                              transition={SPRING_SNAPPY}
                              className="absolute inset-0 rounded-xl border border-white/90 bg-white/85 shadow-[0_8px_20px_-14px_rgba(29,78,216,0.45)] ring-1 ring-[#BFDBFE]/50"
                              aria-hidden="true"
                            />
                          )}
                          <span className="relative z-10 flex min-w-0 items-center gap-2.5">
                            <Icon
                              className={cn(
                                'h-[17px] w-[17px] shrink-0',
                                active ? 'stroke-[2.2] text-[#1D4ED8]' : 'stroke-[1.75] text-[#64748B]',
                              )}
                            />
                            <span className="truncate">{sec.label}</span>
                          </span>
                          {badge ? (
                            <span className="relative z-10 font-mono text-[11px] font-semibold text-[#1D4ED8] tabular-nums">
                              {badge}
                            </span>
                          ) : null}
                        </Link>
                      );
                    })}

                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = isTabActive(item);
                    return (
                      <NavLink
                        key={item.id}
                        to={item.to}
                        onClick={(e) => handleTabClick(e, item)}
                        className={cn(
                          'flex min-h-[40px] items-center justify-between rounded-sm border-l-2 px-3 py-2 text-[14px] transition-colors',
                          active
                            ? 'border-accent bg-brand-soft font-semibold text-ink'
                            : 'border-transparent font-normal text-ink hover:bg-paper-2',
                        )}
                      >
                        {active && (
                          <motion.span
                            layoutId="sidebar-active-pill"
                            transition={SPRING_SNAPPY}
                            className="absolute inset-0 rounded-xl border border-white/90 bg-white/85 shadow-[0_8px_20px_-14px_rgba(29,78,216,0.45)] ring-1 ring-[#BFDBFE]/50"
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10 flex items-center gap-2.5">
                          <Icon
                            className={cn(
                              'h-[18px] w-[18px] shrink-0',
                              active ? 'stroke-[2.2] text-accent' : 'stroke-[1.75] text-ink',
                            )}
                          />
                          <span>{item.label}</span>
                        </span>
                        {item.id === 'alerts' && unreadCount > 0 ? (
                          <span className="relative z-10 font-mono text-[11px] font-semibold text-[#1D4ED8] tabular-nums">
                            {unreadCount}
                          </span>
                        ) : null}
                      </NavLink>
                    );
                  })}
                </nav>
              </div>

                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = isTabActive(item);
                  return (
                    <NavLink
                      key={item.id}
                      to={item.to}
                      onClick={(e) => handleTabClick(e, item)}
                      className={cn(
                        'flex min-h-[40px] items-center justify-between rounded-sm border-l-2 px-3 py-2 text-[14px] transition-colors',
                        active
                          ? 'border-accent bg-brand-soft font-semibold text-ink'
                          : 'border-transparent font-normal text-ink hover:bg-paper-2',
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <Icon
                          className={cn(
                            'h-[18px] w-[18px] shrink-0',
                            active ? 'stroke-[2.2] text-accent' : 'stroke-[1.75] text-ink',
                          )}
                        >
                          {active && (
                            <motion.span
                              layoutId="sidebar-active-pill"
                              transition={SPRING_SNAPPY}
                              className="absolute inset-0 rounded-xl border border-white/90 bg-white/85 shadow-[0_8px_20px_-14px_rgba(29,78,216,0.45)] ring-1 ring-[#BFDBFE]/50"
                              aria-hidden="true"
                            />
                          )}
                          <Icon
                            className={cn(
                              'relative z-10 h-[17px] w-[17px] shrink-0',
                              active ? 'stroke-[2.2] text-[#1D4ED8]' : 'stroke-[1.75] text-[#64748B]',
                            )}
                          />
                          <span className="relative z-10">{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </nav>
                </div>
              )}
            </div>

            {user && isAdmin && (
              <div className="border-t border-rule pt-3">
                <div className="flex items-center justify-between px-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink">
                      {user.handle}
                    </p>
                    <p className="truncate text-[11px] text-muted">Super Admin</p>
                  </div>
                  <Button variant="ghost" size="icon" onClick={handleLogout} title="Log out">
                    <LogOut className="h-4 w-4 text-muted" />
                  </Button>
                </div>
              ) : (
                <div className="space-y-2 px-1">
                  <Button
                    className="w-full"
                    size="sm"
                    onClick={() => {
                      setAuthActionLabel('continue');
                      setAuthDialogOpen(true);
                    }}
                  >
                    Sign in
                  </Button>
                  <Link
                    to="/register"
                    className="block text-center text-xs font-medium text-[#64748B] hover:text-[#1D4ED8]"
                  >
                    Create free account
                  </Link>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="app-main mx-auto min-w-0 flex-1 max-w-6xl px-4 py-5 pb-24 sm:px-6 lg:py-8 lg:pb-10">
          {showGlobalBackArrow && (
            <div className="mb-3">
              <button
                type="button"
                aria-label="Go back"
                onClick={handleGoBack}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-rule bg-sheet text-ink shadow-none transition-colors hover:bg-paper-2"
              >
                <ArrowLeft className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              {user && !isAdmin && (
                <Link
                  to="/notifications"
                  aria-label="Notifications"
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#475569] transition-colors hover:bg-white/60 hover:text-[#0F172A]"
                >
                  <Bell className="h-4.5 w-4.5 stroke-[1.75]" />
                  {unreadCount > 0 && (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#1D4ED8]" />
                  )}
                </Link>
              )}

              {user ? (
                isBusiness ? (
                  <Button asChild size="sm" variant="accent">
                    <Link to="/studio">New poster</Link>
                  </Button>
                ) : isAdmin ? (
                  <Button asChild size="sm" variant="outline">
                    <Link to="/feed">View feed</Link>
                  </Button>
                ) : (
                  <Button asChild size="sm" variant="outline">
                    <Link to="/upgrade-business">Start business</Link>
                  </Button>
                )
              ) : (
                <Button
                  size="sm"
                  onClick={() => {
                    setAuthActionLabel('continue');
                    setAuthDialogOpen(true);
                  }}
                >
                  Sign in
                </Button>
              )}
            </div>
          </header>

          {/* Main Content Viewport */}
          <main className="mx-auto w-full min-w-0 flex-1 max-w-[1160px] px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-12">
            {showGlobalBackArrow && (
              <div className="mb-4 lg:hidden">
                <button
                  type="button"
                  aria-label="Go back"
                  onClick={handleGoBack}
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/80 bg-white/75 text-[#0F172A] shadow-xs backdrop-blur-md transition-all hover:bg-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              </div>
            )}
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Primary navigation"
        className="app-mobile-nav fixed bottom-0 left-0 right-0 z-40 flex border-t border-rule bg-sheet lg:hidden"
      >
        {(isAdmin
          ? [
              { id: 'admin', to: '/admin', label: 'Console', icon: ShieldCheck, matchPaths: ['/admin'] },
              ...adminNav,
            ]
          : navItems
        ).map((item) => {
          const Icon = item.icon;
          const active = isTabActive(item);
          return (
            <NavLink
              key={item.id}
              to={item.to}
              aria-label={item.label}
              onClick={(e) => handleTabClick(e, item)}
              className={cn(
                'relative flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-1',
                active ? 'text-accent' : 'text-ink',
              )}
            >
              <Icon className={cn('h-5 w-5', active ? 'stroke-[2.3]' : 'stroke-[1.75]')} />
              <span className="max-w-full truncate px-1 text-[11px] leading-none">{item.label}</span>
              {(item.id === 'settings' || item.id === 'alerts') && unreadCount > 0 && !isAdmin && (
                <span className="absolute right-[23%] top-2 inline-flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-ink">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <AuthPromptDialog
        open={authDialogOpen}
        onOpenChange={setAuthDialogOpen}
        actionLabel={authActionLabel}
      />
    </div>
  );
}
