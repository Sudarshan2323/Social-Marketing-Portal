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
    <div className="relative min-h-screen overflow-x-clip bg-[#F4F7FB] text-[#0F172A]">
      {/* Ambient floating gradient orbs behind glass surfaces */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="ps-orb-a absolute -left-24 -top-20 h-[440px] w-[440px] rounded-full bg-gradient-to-br from-[#93C5FD]/45 via-[#BFDBFE]/35 to-transparent blur-3xl" />
        <div className="ps-orb-b absolute -right-28 top-1/4 h-[520px] w-[520px] rounded-full bg-gradient-to-bl from-[#C7D2FE]/45 via-[#DBEAFE]/30 to-transparent blur-3xl" />
        <div className="ps-orb-c absolute bottom-[-120px] left-1/3 h-[460px] w-[460px] rounded-full bg-gradient-to-tr from-[#BAE6FD]/40 via-[#E0E7FF]/30 to-transparent blur-3xl" />
      </div>

      {/* Mobile/Tablet Top Header */}
      <header className="ps-glass-nav sticky top-0 z-40 border-b border-white/75 shadow-[0_6px_24px_-18px_rgba(15,23,42,0.2)] lg:hidden">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
          <Link
            to={isAdmin ? '/admin' : '/'}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap"
          >
            <BrandMark size={20} />
            <span className="font-display text-[17px] font-bold tracking-tight text-[#0F172A]">
              PracharSetu
            </span>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <Link
                to="/notifications"
                aria-label="Notifications"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#334155] transition-colors hover:bg-white/60"
              >
                <Bell className="h-4.5 w-4.5 stroke-[1.8]" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-md bg-[#1D4ED8] px-1 text-[10px] font-bold text-white tabular-nums">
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
          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-t border-[#F1F5F9] px-3 py-1.5">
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
                      ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]',
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{sec.label}</span>
                  {badge ? (
                    <span className="font-mono text-[10px] font-semibold text-[#1D4ED8] tabular-nums">
                      ({badge})
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        )}
      </header>

      <div className="relative z-10 flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="ps-glass-nav hidden w-[256px] shrink-0 border-r border-white/75 shadow-[12px_0_32px_-28px_rgba(15,23,42,0.25)] lg:block">
          <div className="sticky top-0 flex h-screen flex-col justify-between overflow-y-auto px-3.5 py-5">
            <div className="space-y-6">
              {/* Brand Zone (single crisp wordmark line) */}
              <Link
                to={isAdmin ? '/admin' : '/'}
                className="flex items-center gap-2.5 px-2.5 whitespace-nowrap shrink-0"
              >
                <BrandMark size={22} />
                <span className="font-display text-[19px] font-bold tracking-tight text-[#0F172A]">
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
                        <span className="relative z-10 flex items-center gap-2.5">
                          <Icon
                            className={cn(
                              'h-[17px] w-[17px] shrink-0 transition-transform duration-200',
                              active ? 'stroke-[2.2] text-[#1D4ED8]' : 'stroke-[1.75] text-[#64748B]',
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

              {/* Dedicated Business Tools Group */}
              {isBusiness && (
                <div className="space-y-1 border-t border-[#CBD5E1]/45 pt-4">
                  <p className="px-2.5 pb-1 text-[11px] font-medium text-[#64748B]">Business</p>
                  <nav className="space-y-0.5">
                    {businessLinks.map((item) => {
                      const Icon = item.icon;
                      const active = isTabActive(item);
                      return (
                        <NavLink
                          key={item.id}
                          to={item.to}
                          className={cn(
                            'relative flex min-h-[38px] items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13.5px] whitespace-nowrap transition-all duration-200 hover:translate-x-0.5',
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

            {/* Bottom Account Anchor */}
            <div className="border-t border-[#CBD5E1]/45 pt-4">
              {user ? (
                <div className="flex items-center justify-between gap-2 px-1.5">
                  <Link
                    to="/profile"
                    className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-1 transition-colors hover:opacity-80"
                  >
                    <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg bg-[#0F172A] font-display text-xs font-semibold text-white">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-[#0F172A]">
                        {user.name.replace(/\s*\(Demo.*?\)\s*/gi, '').trim()}
                      </p>
                      <p className="truncate text-[11px] text-[#64748B] capitalize">{user.role}</p>
                    </div>
                  </Link>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={handleLogout}
                    title="Log out"
                    aria-label="Log out"
                  >
                    <LogOut className="h-4 w-4 text-[#64748B]" />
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

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Desktop Context Top Bar */}
          <header className="ps-glass-nav sticky top-0 z-30 hidden h-14 items-center justify-between gap-8 border-b border-white/75 px-8 shadow-[0_8px_28px_-22px_rgba(15,23,42,0.22)] lg:flex">
            <div className="flex min-w-0 items-center gap-3">
              {showGlobalBackArrow && (
                <button
                  type="button"
                  aria-label="Go back"
                  onClick={handleGoBack}
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/80 bg-white/75 text-[#334155] shadow-xs backdrop-blur-md transition-all hover:bg-white hover:text-[#0F172A]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <span className="truncate font-display text-[15px] font-semibold text-[#0F172A]">
                {pageTitle}
              </span>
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
        className="ps-glass-nav fixed bottom-0 left-0 right-0 z-40 flex border-t border-white/75 shadow-[0_-10px_28px_-20px_rgba(15,23,42,0.25)] lg:hidden"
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
                'relative flex min-h-[58px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors',
                active ? 'text-[#1D4ED8]' : 'text-[#64748B]',
              )}
            >
              {active && (
                <motion.span
                  layoutId="mobile-tab-indicator"
                  transition={SPRING_SNAPPY}
                  className="absolute top-0 h-[2px] w-8 rounded-full bg-[#1D4ED8]"
                  aria-hidden="true"
                />
              )}
              <motion.span
                whileTap={{ scale: 0.88 }}
                className="flex flex-col items-center gap-0.5"
              >
                <Icon className={cn('h-5 w-5', active ? 'stroke-[2.25]' : 'stroke-[1.75]')} />
                <span className="truncate">{item.label}</span>
              </motion.span>
              {(item.id === 'settings' || item.id === 'alerts') && unreadCount > 0 && !isAdmin && (
                <span className="absolute right-[26%] top-2 h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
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
