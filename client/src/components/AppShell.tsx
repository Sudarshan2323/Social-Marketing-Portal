import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  Compass,
  Grid3X3,
  Home,
  LogOut,
  PlusSquare,
  Search,
  Settings,
  ShieldCheck,
  UserCircle,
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

export function AppShell({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAppSelector((s) => s.auth);
  const { unreadCount } = useAppSelector((s) => s.notifications);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [authActionLabel, setAuthActionLabel] = useState('continue');

  useEffect(() => {
    if (user) {
      dispatch(fetchNotifications());
    }
  }, [dispatch, user]);

  const isAdmin = user?.role === 'admin';

  // Dedicated Admin moderation navigation with Settings tab hub
  const adminNav: TabItem[] = [
    { id: 'admin', to: '/admin', label: 'Admin Console', icon: ShieldCheck, matchPaths: ['/admin'] },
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
    ...(user?.role === 'business'
      ? [
          {
            id: 'posts',
            to: '/business/posts',
            label: 'Posts',
            icon: Grid3X3,
            requiresAuth: true,
            matchPaths: ['/business/posts'],
          },
        ]
      : []),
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
      label: 'Profile',
      icon: UserCircle,
      requiresAuth: true,
      matchPaths: [
        '/settings',
        '/profile',
        '/billing',
        '/business',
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
    location.pathname !== '/settings';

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
      {/* Minimal Instagram Top Header (Mobile/Tablet only; clean brand + bell, NO Pricing / Demo!) */}
      <header className="sticky top-0 z-40 border-b border-[#E8E8EC] bg-white/95 backdrop-blur-xs lg:hidden">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2">
            <BrandMark size={21} />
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
      </header>

      <div className="flex min-h-screen">
        {/* Desktop Persistent Left Rail (Unified Instagram 5-Tab Navigation for all non-admin; dedicated rail for admin) */}
        <aside className="hidden w-[228px] shrink-0 border-r border-[#E8E8EC] bg-white lg:block">
          <div className="sticky top-0 flex h-screen flex-col justify-between px-3 py-5">
            <div className="space-y-6">
              <Link to={isAdmin ? '/admin' : '/'} className="flex items-center gap-2 px-3 pt-1">
                <BrandMark size={22} />
                <span className="font-display text-[18px] font-bold tracking-tight text-[#111111]">
                  PracharSetu
                </span>
              </Link>

              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = isTabActive(item);
                  return (
                    <NavLink
                      key={item.id}
                      to={item.to}
                      onClick={(e) => handleTabClick(e, item)}
                      className={cn(
                        'flex min-h-[46px] items-center justify-between rounded-xl px-3 py-2 text-[15px] transition-colors',
                        active
                          ? 'bg-[#FFF3ED] font-semibold text-[#111111]'
                          : 'font-normal text-[#111111] hover:bg-[#F4F4F6]',
                      )}
                    >
                      <span className="flex items-center gap-3.5">
                        <Icon
                          className={cn(
                            'h-[22px] w-[22px] shrink-0',
                            active ? 'stroke-[2.3] text-[#F2541B]' : 'stroke-[1.75] text-[#111111]',
                          )}
                        />
                        <span>{item.label}</span>
                      </span>
                      {(item.id === 'alerts' || item.id === 'settings') && unreadCount > 0 && (
                        <Badge variant="brand">{unreadCount}</Badge>
                      )}
                    </NavLink>
                  );
                })}
              </nav>
            </div>

            {user && isAdmin && (
              <div className="border-t border-[#EEEEF1] pt-4">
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
        <main className="mx-auto min-w-0 flex-1 max-w-5xl px-3 py-5 pb-24 sm:px-6 lg:py-8 lg:pb-10">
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

      {/* Unified Mobile & Tablet Bottom 5-Icon Instagram Tab Bar */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 left-0 right-0 z-40 flex border-t border-[#E8E8EC] bg-white/95 backdrop-blur-xs lg:hidden"
      >
        {navItems.map((item) => {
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
              {item.id === 'settings' && unreadCount > 0 && (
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
