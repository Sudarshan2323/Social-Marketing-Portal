import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  Bell,
  Compass,
  CreditCard,
  Home,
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
import { BrandMark } from '@/components/shared';
import { Badge } from '@/components/ui/badge';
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
  { id: 'subscriptions', label: 'Subscriptions & Plans', icon: CreditCard },
  { id: 'posts', label: 'Posts Moderation', icon: ShieldCheck },
  { id: 'campaigns', label: 'Campaigns', icon: Megaphone },
  { id: 'finance', label: 'Rewards & Payouts', icon: Wallet },
  { id: 'users_biz', label: 'Users & Businesses', icon: Users },
  { id: 'catalog', label: 'Locations & Occasions', icon: Sparkles },
  { id: 'governance', label: 'Settings, Risk & Audit', icon: ScrollText },
] as const;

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
  const currentAdminTab =
    location.pathname === '/admin' ? searchParams.get('tab') || 'overview' : '';

  const pendingSubCount = adminSubscriptions.filter(
    (s) => s.status === 'pending_approval' || s.paymentValidationStatus === 'pending_admin_review',
  ).length;
  const linkedPendingIds = new Set(
    adminSubscriptions
      .filter((s) => s.status === 'pending_approval' || s.paymentValidationStatus === 'pending_admin_review')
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

  // Dedicated Admin sidebar links (Admin Console sections live in the sidebar dropdown above)
  const adminNav: TabItem[] = [
    { id: 'feed', to: '/feed', label: 'Feed', icon: Compass, matchPaths: ['/', '/feed'] },
    { id: 'alerts', to: '/notifications', label: 'Alerts', icon: Bell, matchPaths: ['/notifications'] },
    { id: 'settings', to: '/settings', label: 'Settings', icon: Settings, matchPaths: ['/settings', '/profile'] },
  ];

  // Unified Instagram-style navigation (Business gets My Posts tab to manage their posts!)
  const createTarget = user?.role === 'business' ? '/studio' : '/upgrade-business';
  const unifiedTabs: TabItem[] = [
    {
      id: 'home',
      to: '/',
      label: 'Home',
      icon: Home,
      matchPaths: ['/'],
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
        '/business',
        '/business/posts',
        '/business/campaigns',
        '/business/onboarding',
        '/business/billing',
        '/notifications',
      ],
    },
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
      setAuthActionLabel(item.id === 'create' ? 'create posts' : item.id === 'wallet' ? 'view earnings' : 'open settings');
      setAuthDialogOpen(true);
    }
  };

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate('/');
  };

  const navItems = isAdmin ? adminNav : unifiedTabs;

  return (
    <div className="min-h-screen bg-[#FAFAFC] text-[#111111]">
      {/* Mobile/Tablet Top Header */}
      <header className="sticky top-0 z-40 border-b border-[#E8E8EC] bg-white/95 backdrop-blur-xs lg:hidden">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4">
          <Link to={isAdmin ? '/admin' : '/'} className="flex items-center gap-2">
            <BrandMark size={20} />
            <span className="font-display text-[17px] font-bold tracking-tight text-[#111111]">
              PracharSetu
            </span>
          </Link>

          <div className="flex items-center gap-1.5">
            {user ? (
              <Link
                to="/notifications"
                aria-label="Notifications"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-[#111111] hover:bg-[#F4F4F6]"
              >
                <Bell className="h-5 w-5 stroke-[1.75]" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F2541B] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>
            ) : null}
          </div>
        </div>

        {/* Mobile/Tablet Admin Section Pills (one-by-one, no dropdown) */}
        {isAdmin && (
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-[#F1F1F4] px-3 py-2">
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
                    'inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
                    active
                      ? 'bg-[#FFF3ED] font-semibold text-[#111111]'
                      : 'text-[#4B5563] hover:bg-[#F4F4F6] hover:text-[#111111]',
                  )}
                >
                  <Icon
                    className={cn(
                      'h-3.5 w-3.5 shrink-0',
                      active ? 'text-[#F2541B]' : 'text-[#6B7280]',
                    )}
                  />
                  <span>{sec.label}</span>
                  {badge && (
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F2541B] px-1 text-[10px] font-bold text-white">
                      {badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </header>

      <div className="flex min-h-screen">
        {/* Desktop Left Rail */}
        <aside className="hidden w-[248px] shrink-0 border-r border-[#E8E8EC] bg-white lg:block">
          <div className="sticky top-0 flex h-screen flex-col justify-between overflow-y-auto px-3 py-5">
            <div className="space-y-4">
              <Link to={isAdmin ? '/admin' : '/'} className="flex items-center gap-2 px-3 pt-1">
                <BrandMark size={22} />
                <span className="font-display text-[18px] font-bold tracking-tight text-[#111111]">
                  PracharSetu
                </span>
              </Link>

              <nav className="space-y-1 pt-1">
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
                          'flex min-h-[40px] items-center justify-between rounded-xl px-3 py-2 text-[14px] transition-colors',
                          active
                            ? 'bg-[#FFF3ED] font-semibold text-[#111111]'
                            : 'font-normal text-[#111111] hover:bg-[#F4F4F6]',
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <Icon
                            className={cn(
                              'h-[18px] w-[18px] shrink-0',
                              active ? 'stroke-[2.2] text-[#F2541B]' : 'stroke-[1.75] text-[#111111]',
                            )}
                          />
                          <span className="truncate">{sec.label}</span>
                        </span>
                        {badge && <Badge variant="brand">{badge}</Badge>}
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
                        'flex min-h-[40px] items-center justify-between rounded-xl px-3 py-2 text-[14px] transition-colors',
                        active
                          ? 'bg-[#FFF3ED] font-semibold text-[#111111]'
                          : 'font-normal text-[#111111] hover:bg-[#F4F4F6]',
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <Icon
                          className={cn(
                            'h-[18px] w-[18px] shrink-0',
                            active ? 'stroke-[2.2] text-[#F2541B]' : 'stroke-[1.75] text-[#111111]',
                          )}
                        />
                        <span>{item.label}</span>
                      </span>
                      {item.id === 'alerts' && unreadCount > 0 && (
                        <Badge variant="brand">{unreadCount}</Badge>
                      )}
                    </NavLink>
                  );
                })}
              </nav>
            </div>

            {user && isAdmin && (
              <div className="border-t border-[#EEEEF1] pt-3">
                <div className="flex items-center justify-between px-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#111111]">
                      {user.handle}
                    </p>
                    <p className="truncate text-[11px] text-[#6B7280]">Super Admin</p>
                  </div>
                  <Button variant="ghost" size="icon" onClick={handleLogout} title="Log out">
                    <LogOut className="h-4 w-4 text-[#6B7280]" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Main Content */}
        <main className="mx-auto min-w-0 flex-1 max-w-5xl px-4 py-5 pb-24 sm:px-6 lg:py-8 lg:pb-10">
          {showGlobalBackArrow && (
            <div className="mb-3">
              <button
                type="button"
                aria-label="Go back"
                onClick={handleGoBack}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#E8E8EC] bg-white text-[#111111] shadow-[0_1px_3px_rgba(17,17,17,0.05)] transition-colors hover:bg-[#F4F4F6]"
              >
                <ArrowLeft className="h-4.5 w-4.5" />
              </button>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Unified Mobile & Tablet Bottom Tab Bar */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 left-0 right-0 z-40 flex border-t border-[#E8E8EC] bg-white/95 backdrop-blur-xs lg:hidden"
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
                'relative flex min-h-[56px] min-w-0 flex-1 items-center justify-center',
                active ? 'text-[#F2541B]' : 'text-[#111111]',
              )}
            >
              <Icon className={cn('h-6 w-6', active ? 'stroke-[2.3]' : 'stroke-[1.75]')} />
              {item.id === 'home' && active && (
                <span className="absolute bottom-2 h-1 w-1 rounded-full bg-[#F2541B]" />
              )}
              {(item.id === 'settings' || item.id === 'alerts') && unreadCount > 0 && !isAdmin && (
                <span className="absolute right-[30%] top-3 h-2 w-2 rounded-full bg-[#F2541B]" />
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
