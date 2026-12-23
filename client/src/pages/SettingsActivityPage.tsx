import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Bell,
  ChevronRight,
  Coins,
  CreditCard,
  Grid3X3,
  LogOut,
  MapPin,
  Megaphone,
  ScrollText,
  Search,
  Share2,
  Shield,
  ShieldCheck,
  Sparkles,
  Store,
  UserCircle,
  Users,
  Wallet,
} from 'lucide-react';
import { BrandMark } from '@/components/shared';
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
  const [query, setQuery] = useState('');

  if (!user) return null;

  const isAdmin = user.role === 'admin';
  const isBusiness = user.role === 'business';
  const effectiveTokens =
    isBusiness && businessProfile
      ? businessProfile.tokenBalance
      : businessTokenBalance || user.tokenBalance || 0;

  const adminRows: SettingsRow[] = [
    { label: 'Overview & KPIs', to: '/admin?tab=overview', icon: Activity },
    { label: 'Subscriptions & Plans', to: '/admin?tab=subscriptions', icon: CreditCard },
    { label: 'Posts Moderation', to: '/admin?tab=posts', icon: ShieldCheck },
    { label: 'Campaigns', to: '/admin?tab=campaigns', icon: Megaphone },
    { label: 'Rewards & Payouts', to: '/admin?tab=finance', icon: Wallet },
    { label: 'Users & Businesses', to: '/admin?tab=users_biz', icon: Users },
    { label: 'Locations, State & Taluka Tables', to: '/admin?tab=catalog', icon: MapPin },
    { label: 'Settings, Risk & Audit Log', to: '/admin?tab=governance', icon: ScrollText },
  ];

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

  const matches = (label: string) =>
    !query.trim() || label.toLowerCase().includes(query.trim().toLowerCase());

  const filteredAdmin = adminRows.filter((r) => matches(r.label));
  const filteredUse = howYouUseRows.filter((r) => matches(r.label));
  const filteredCreator = creatorRows.filter((r) => matches(r.label));

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate('/');
  };

  return (
    <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl border border-[#E8E8EC] bg-white shadow-[0_4px_24px_-12px_rgba(17,17,17,0.06)]">
      {/* Header matching Instagram Settings and activity */}
      <div className="flex items-center gap-3 border-b border-[#F1F1F4] px-4 py-3.5 sm:px-6">
        <button
          type="button"
          aria-label="Go back"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(isAdmin ? '/admin' : '/'))}
          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#111111] hover:bg-[#F4F4F6]"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="font-display text-lg font-bold tracking-tight text-[#111111] sm:text-xl">
          {isAdmin ? 'Admin Settings & Console' : 'Settings and activity'}
        </h1>
      </div>

      {/* Rounded Search Input */}
      <div className="px-4 pt-3.5 pb-2 sm:px-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search settings"
            className="h-10 w-full rounded-xl bg-[#F4F4F6] pl-10 pr-4 text-sm text-[#111111] placeholder:text-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#F2541B]/30"
          />
        </div>
      </div>

      {/* Your account / Accounts Center */}
      {matches('Accounts Center profile password security') && (
        <section className="px-4 py-3 sm:px-6">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#6B7280]">Your account</h2>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111]">
              <BrandMark size={14} />
              PracharSetu
            </span>
          </div>

          <Link
            to="/profile"
            className="flex items-center justify-between gap-3 rounded-2xl border border-[#FFD5BE] bg-[#FFFDFB] p-3.5 transition-colors hover:bg-[#FFF8F4]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFF3ED] text-[#F2541B]">
                <UserCircle className="h-6 w-6 stroke-[1.75]" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111111]">Accounts Center</p>
                <p className="truncate text-xs text-[#6B7280]">
                  Profile, password, phone verification, preferences
                </p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-[#9CA3AF]" />
          </Link>

          <p className="mt-2.5 text-[11px] leading-relaxed text-[#6B7280]">
            Manage your connected experiences, wallet details, and account settings for{' '}
            <span className="font-semibold text-[#111111]">{user.handle}</span>.
          </p>
        </section>
      )}

      <div className="h-1.5 bg-[#F4F4F6]" />

      {/* Admin Console Section */}
      {isAdmin && filteredAdmin.length > 0 && (
        <>
          <section className="px-4 py-3 sm:px-6">
            <h2 className="mb-1.5 text-xs font-semibold text-[#6B7280]">Admin Console</h2>
            <div className="divide-y divide-[#F6F6F8]">
              {filteredAdmin.map((row) => {
                const Icon = row.icon;
                return (
                  <Link
                    key={row.to}
                    to={row.to}
                    className="flex min-h-[50px] items-center justify-between gap-3 py-2.5 text-[#111111] transition-colors hover:bg-[#FAFAFB]"
                  >
                    <span className="flex min-w-0 items-center gap-3.5">
                      <Icon className="h-5 w-5 shrink-0 stroke-[1.75] text-[#111111]" />
                      <span className="truncate text-sm font-normal">{row.label}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                  </Link>
                );
              })}
            </div>
          </section>
          <div className="h-1.5 bg-[#F4F4F6]" />
        </>
      )}

      {/* Non-Admin sections */}
      {!isAdmin && filteredUse.length > 0 && (
        <>
          <section className="px-4 py-3 sm:px-6">
            <h2 className="mb-1.5 text-xs font-semibold text-[#6B7280]">How you use PracharSetu</h2>
            <div className="divide-y divide-[#F6F6F8]">
              {filteredUse.map((row) => {
                const Icon = row.icon;
                return (
                  <Link
                    key={row.to + row.label}
                    to={row.to}
                    className="flex min-h-[50px] items-center justify-between gap-3 py-2.5 text-[#111111] transition-colors hover:bg-[#FAFAFB]"
                  >
                    <span className="flex min-w-0 items-center gap-3.5">
                      <Icon className="h-5 w-5 shrink-0 stroke-[1.75] text-[#111111]" />
                      <span className="truncate text-sm font-normal">{row.label}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {row.badge !== undefined && row.badge > 0 && (
                        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F2541B] px-1.5 text-[11px] font-bold text-white">
                          {row.badge}
                        </span>
                      )}
                      {row.meta && <span className="text-xs font-medium text-[#6B7280]">{row.meta}</span>}
                      <ChevronRight className="h-4 w-4 text-[#9CA3AF]" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
          <div className="h-1.5 bg-[#F4F4F6]" />
        </>
      )}

      {!isAdmin && filteredCreator.length > 0 && (
        <>
          <section className="px-4 py-3 sm:px-6">
            <h2 className="mb-1.5 text-xs font-semibold text-[#6B7280]">
              {isBusiness ? 'Business & creator tools' : 'Grow your account'}
            </h2>
            <div className="divide-y divide-[#F6F6F8]">
              {filteredCreator.map((row) => {
                const Icon = row.icon;
                return (
                  <Link
                    key={row.to}
                    to={row.to}
                    className="flex min-h-[50px] items-center justify-between gap-3 py-2.5 text-[#111111] transition-colors hover:bg-[#FAFAFB]"
                  >
                    <span className="flex min-w-0 items-center gap-3.5">
                      <Icon className="h-5 w-5 shrink-0 stroke-[1.75] text-[#111111]" />
                      <span className="truncate text-sm font-normal">{row.label}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                  </Link>
                );
              })}
            </div>
          </section>
          <div className="h-1.5 bg-[#F4F4F6]" />
        </>
      )}

      {/* Account info & Log out */}
      <section className="px-4 py-3 sm:px-6">
        <h2 className="mb-1.5 text-xs font-semibold text-[#6B7280]">Who can see &amp; account</h2>
        <div className="divide-y divide-[#F6F6F8]">
          <Link
            to="/profile"
            className="flex min-h-[50px] items-center justify-between gap-3 py-2.5 text-[#111111] transition-colors hover:bg-[#FAFAFB]"
          >
            <span className="flex items-center gap-3.5">
              <Shield className="h-5 w-5 shrink-0 stroke-[1.75] text-[#111111]" />
              <span className="text-sm font-normal">Account type</span>
            </span>
            <span className="flex items-center gap-1.5 text-xs font-medium capitalize text-[#6B7280]">
              <span>{user.role}</span>
              <ChevronRight className="h-4 w-4 text-[#9CA3AF]" />
            </span>
          </Link>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex min-h-[50px] w-full cursor-pointer items-center justify-between gap-3 py-2.5 text-left text-rose-700 transition-colors hover:bg-rose-50/50"
          >
            <span className="flex items-center gap-3.5">
              <LogOut className="h-5 w-5 shrink-0 stroke-[1.75]" />
              <span className="text-sm font-semibold">Log out {user.handle}</span>
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
