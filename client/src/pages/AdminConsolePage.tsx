import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Coins,
  CreditCard,
  Megaphone,
  QrCode,
  ScrollText,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { toast } from 'sonner';
import { EmptyState, SkeletonGrid, StatusBadge } from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Select } from '@/components/ui/input';
import { apiRequest } from '@/lib/api';
import { formatDateTime, formatINR } from '@/lib/format';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchAdminAnalyticsRange, fetchAdminWorkspace } from '@/store/slices/adminSlice';
import type { BusinessSubscription, SubscriptionPlan } from '@/types';

type AdminTab =
  | 'overview'
  | 'subscriptions'
  | 'posts'
  | 'campaigns'
  | 'finance'
  | 'users_biz'
  | 'catalog'
  | 'governance';

export function AdminConsolePage() {
  const dispatch = useAppDispatch();
  const {
    analytics,
    settings,
    users,
    businesses,
    campaigns,
    posts,
    rewards,
    withdrawals,
    payments,
    tokenLedger,
    plans,
    subscriptions,
    templates,
    occasions,
    locations,
    reports,
    fraudSignals,
    auditLogs,
    loading,
  } = useAppSelector((s) => s.admin);

  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as AdminTab) || 'overview';
  const validTabs: AdminTab[] = ['overview', 'subscriptions', 'posts', 'campaigns', 'finance', 'users_biz', 'catalog', 'governance'];
  const [tab, setTab] = useState<AdminTab>(validTabs.includes(initialTab) ? initialTab : 'overview');
  const [navMenuOpen, setNavMenuOpen] = useState(false);
  const navMenuRef = useRef<HTMLDivElement | null>(null);
  const [newOccasionName, setNewOccasionName] = useState('');
  const [newOccasionCategory, setNewOccasionCategory] = useState<'festival' | 'national' | 'seasonal' | 'business_milestone' | 'custom'>('festival');

  // 4 separate location table form states: State -> District -> Taluka -> City
  const [newStateName, setNewStateName] = useState('');
  const [newDistrictName, setNewDistrictName] = useState('');
  const [newDistrictStateId, setNewDistrictStateId] = useState('loc_mh');
  const [newTalukaName, setNewTalukaName] = useState('');
  const [newTalukaDistrictId, setNewTalukaDistrictId] = useState('loc_mh_pune');
  const [newCityName, setNewCityName] = useState('');
  const [newCityParentId, setNewCityParentId] = useState('loc_tal_haveli');

  // Plan & Subscription edit modal state
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [editPlanName, setEditPlanName] = useState('');
  const [editPlanRupees, setEditPlanRupees] = useState('');
  const [editPlanTokens, setEditPlanTokens] = useState('');
  const [editPlanDays, setEditPlanDays] = useState('30');
  const [editPlanRollover, setEditPlanRollover] = useState<'expire' | 'rollover'>('rollover');
  const [editPlanDesc, setEditPlanDesc] = useState('');
  const [editPlanActive, setEditPlanActive] = useState(true);

  const [editingSub, setEditingSub] = useState<BusinessSubscription | null>(null);
  const [editSubPlanId, setEditSubPlanId] = useState('');
  const [editSubTokens, setEditSubTokens] = useState('');
  const [editSubExpires, setEditSubExpires] = useState('');
  const [editSubStatus, setEditSubStatus] = useState<BusinessSubscription['status']>('active');
  const [editSubReason, setEditSubReason] = useState('Updated by Super Admin');

  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcementBody, setAnnouncementBody] = useState('');

  // Focused Admin Overview date range & withdrawal UTR input map
  const [revRange, setRevRange] = useState<'day' | 'week' | 'month' | 'year' | 'custom'>('month');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [payoutUtrById, setPayoutUtrById] = useState<Record<string, string>>({});

  const [minWithdrawRupees, setMinWithdrawRupees] = useState('100');
  const [likeRateRupees, setLikeRateRupees] = useState('10');
  const [viewRateRupees, setViewRateRupees] = useState('10');
  const [attributionDays, setAttributionDays] = useState('7');

  const [upiVpa, setUpiVpa] = useState('sid08022022@okaxis');
  const [upiMerchantName, setUpiMerchantName] = useState('PracharSetu');
  const [subFilter, setSubFilter] = useState<string>('all');
  const [planName, setPlanName] = useState('');
  const [planCode, setPlanCode] = useState('');
  const [planRupees, setPlanRupees] = useState('299');
  const [planTokens, setPlanTokens] = useState('299');
  const [planCycleDays, setPlanCycleDays] = useState('30');
  const [planRollover, setPlanRollover] = useState<'expire' | 'rollover'>('rollover');
  const [planDesc, setPlanDesc] = useState('');

  useEffect(() => {
    dispatch(fetchAdminWorkspace());
  }, [dispatch]);

  useEffect(() => {
    const paramTab = searchParams.get('tab') as AdminTab | null;
    if (paramTab && validTabs.includes(paramTab) && paramTab !== tab) {
      setTab(paramTab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    if (!navMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (navMenuRef.current && !navMenuRef.current.contains(e.target as Node)) {
        setNavMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNavMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [navMenuOpen]);

  useEffect(() => {
    if (settings) {
      setMinWithdrawRupees(String(settings.minWithdrawalPaise / 100));
      setLikeRateRupees(String(settings.defaultLikeRewardPaisePerBlock / 100));
      setViewRateRupees(String(settings.defaultViewRewardPaisePerBlock / 100));
      setAttributionDays(String(settings.defaultAttributionWindowDays));
      if (settings.upiMerchantVpa) setUpiVpa(settings.upiMerchantVpa);
      if (settings.upiMerchantName) setUpiMerchantName(settings.upiMerchantName);
    }
  }, [settings]);

  if (loading && !analytics) {
    return <SkeletonGrid count={3} />;
  }

  const refresh = () => dispatch(fetchAdminWorkspace());

  const pendingSubCount = subscriptions.filter(
    (s) => s.status === 'pending_approval' || s.paymentValidationStatus === 'pending_admin_review',
  ).length;
  const linkedPendingPaymentIds = new Set(
    subscriptions
      .filter((s) => s.status === 'pending_approval' || s.paymentValidationStatus === 'pending_admin_review')
      .map((s) => s.paymentId)
      .filter(Boolean),
  );
  const pendingDirectPayments = payments.filter(
    (p) =>
      p.status === 'authorized' &&
      !linkedPendingPaymentIds.has(p.id) &&
      (p.purpose === 'business_wallet_topup' || p.purpose === 'campaign_funding'),
  );
  const totalPendingUpiCount = pendingSubCount + pendingDirectPayments.length;

  const tabs: Array<{
    id: AdminTab;
    label: string;
    description: string;
    icon: typeof Activity;
    badge?: number;
  }> = [
    {
      id: 'overview',
      label: 'Overview',
      description: 'Revenue, wallet, visitors, pie chart & pending approvals',
      icon: Activity,
    },
    {
      id: 'subscriptions',
      label: 'Subscriptions & Plans',
      description: 'UPI payment validations, create & edit plans',
      icon: CreditCard,
      badge: totalPendingUpiCount > 0 ? totalPendingUpiCount : undefined,
    },
    {
      id: 'posts',
      label: 'Posts Moderation',
      description: 'Hide, restore, remove, or delete published posts',
      icon: ShieldCheck,
    },
    {
      id: 'campaigns',
      label: 'Campaigns',
      description: 'Review and moderate regional campaigns',
      icon: Megaphone,
    },
    {
      id: 'finance',
      label: 'Rewards & Payouts',
      description: 'Treasury status, reward reviews & withdrawals',
      icon: Wallet,
    },
    {
      id: 'users_biz',
      label: 'Users & Businesses',
      description: 'Account status, verification & token adjustments',
      icon: Users,
    },
    {
      id: 'catalog',
      label: 'Locations & Occasions',
      description: 'State, district, taluka, city tables & occasions',
      icon: Sparkles,
    },
    {
      id: 'governance',
      label: 'Settings, Risk & Audit',
      description: 'Global rules, reports, fraud flags & audit logs',
      icon: ScrollText,
    },
  ];

  const activeTabItem = tabs.find((t) => t.id === tab) ?? tabs[0]!;
  const ActiveTabIcon = activeTabItem.icon;

  const country = locations.find((l) => l.level === 'country') ?? null;
  const states = locations.filter((l) => l.level === 'state');
  const districts = locations.filter((l) => l.level === 'district');
  const talukas = locations.filter((l) => l.level === 'taluka');
  const cities = locations.filter((l) => l.level === 'city');
  const locById = new Map(locations.map((l) => [l.id, l]));

  const selectTab = (next: AdminTab) => {
    setTab(next);
    setSearchParams({ tab: next });
    setNavMenuOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-[#111111]">Super Admin Platform</h1>
            <Badge variant="indigo">RBAC Enforced</Badge>
          </div>
          <p className="text-sm text-[#4B5563]">
            {activeTabItem.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* BuildBetter-style Section Switcher Dropdown (Montra palette) */}
          <div className="relative" ref={navMenuRef}>
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={navMenuOpen}
              aria-label="Select Admin Console section"
              onClick={() => setNavMenuOpen((v) => !v)}
              className={`inline-flex h-10 min-w-[220px] cursor-pointer items-center justify-between gap-2.5 rounded-xl border bg-white px-2.5 text-sm font-semibold text-[#111111] transition-all ${
                navMenuOpen
                  ? 'border-[#F2541B] ring-2 ring-[#F2541B]/20'
                  : 'border-[#E5E7EB] shadow-[0_1px_3px_rgba(17,17,17,0.06)] hover:border-[#D1D5DB]'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#18181B] text-white">
                  <ActiveTabIcon className="h-3.5 w-3.5" />
                </span>
                <span className="truncate">{activeTabItem.label}</span>
                {activeTabItem.badge && (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#F2541B]" />
                )}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-[#6B7280] transition-transform duration-150 ${
                  navMenuOpen ? 'rotate-180 text-[#F2541B]' : ''
                }`}
              />
            </button>

            {navMenuOpen && (
              <div
                role="menu"
                aria-label="Admin Console sections"
                className="absolute left-0 z-50 mt-2 w-[272px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[#323238] bg-[#222226] p-1.5 text-white shadow-[0_20px_50px_-14px_rgba(0,0,0,0.55)] sm:left-auto sm:right-0"
              >
                {/* Account identity header matching reference */}
                <div className="px-3 pb-2.5 pt-2">
                  <p className="truncate text-xs font-semibold text-white">Super Admin</p>
                  <p className="truncate text-[11px] text-[#A1A1AA]">
                    {settings?.upiMerchantVpa || 'sid08022022@okaxis'}
                  </p>
                </div>

                <div className="mx-1.5 mb-1.5 h-px bg-white/10" />

                <div className="space-y-0.5">
                  {tabs.map((t) => {
                    const Icon = t.icon;
                    const active = tab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="menuitem"
                        onClick={() => selectTab(t.id)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                          active
                            ? 'bg-white/12 text-white'
                            : 'text-[#E4E4E7] hover:bg-white/8 hover:text-white'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                              active
                                ? 'bg-[#F2541B] text-white'
                                : 'bg-[#111113] text-[#D4D4D8]'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <span className="truncate text-[13px] font-medium">
                            {t.label}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          {t.badge && (
                            <span className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#F2541B] px-1 text-[10px] font-bold text-white">
                              {t.badge}
                            </span>
                          )}
                          {active && <Check className="h-3.5 w-3.5 text-white" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <Button size="sm" variant="outline" className="h-10" onClick={refresh}>
            Refresh Data
          </Button>
        </div>
      </div>

      {/* OVERVIEW — Focused Revenue, Wallet, Verifications, Pie Chart & Withdrawals */}
      {tab === 'overview' && analytics && (
        <div className="space-y-6">
          {/* Date Range Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8E8EC] bg-white p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'day', label: 'Today' },
                  { id: 'week', label: 'Week' },
                  { id: 'month', label: 'Month' },
                  { id: 'year', label: 'Year' },
                  { id: 'custom', label: 'Custom' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setRevRange(opt.id);
                    if (opt.id !== 'custom') {
                      void dispatch(fetchAdminAnalyticsRange({ range: opt.id }));
                    }
                  }}
                  className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    revRange === opt.id
                      ? 'montra-orange-cta text-white'
                      : 'bg-[#F4F4F6] text-[#52525B] hover:text-[#111111]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {revRange === 'custom' && (
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="h-9 w-36 text-xs"
                />
                <span className="text-xs text-[#6B7280]">to</span>
                <Input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="h-9 w-36 text-xs"
                />
                <Button
                  size="sm"
                  onClick={() =>
                    void dispatch(
                      fetchAdminAnalyticsRange({
                        range: 'custom',
                        from: customFrom || undefined,
                        to: customTo || undefined,
                      }),
                    )
                  }
                >
                  Apply
                </Button>
              </div>
            )}
          </div>

          {/* 4 Focused KPI Cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="border-[#FFD5BE] bg-[#FFF8F4]">
              <CardContent className="p-4">
                <p className="text-xs font-medium text-[#6B7280]">
                  Revenue ({analytics.rangeLabel ?? revRange})
                </p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#111111] tabular-nums">
                  {formatINR(analytics.summary.rangeRevenuePaise ?? 0)}
                </p>
                <p className="mt-1 text-[11px] text-[#6B7280]">
                  Subs/Tokens {formatINR(analytics.summary.rangeSubTokenRevenuePaise ?? 0)} • Pending{' '}
                  {formatINR(analytics.summary.rangePendingPaymentsPaise ?? 0)}
                </p>
              </CardContent>
            </Card>

            <Card className="border-teal-200 bg-teal-50/60">
              <CardContent className="p-4">
                <p className="text-xs font-medium text-teal-900">Admin Wallet (Available)</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#0D7A52] tabular-nums">
                  {formatINR(analytics.summary.adminTreasuryAvailablePaise ?? 0)}
                </p>
                <p className="mt-1 truncate text-[11px] text-teal-800">
                  {settings?.upiMerchantVpa || 'sid08022022@okaxis'} • Reserved{' '}
                  {formatINR(analytics.summary.adminTreasuryReservedPaise ?? 0)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-[#6B7280]">New Accounts ({analytics.rangeLabel ?? revRange})</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#111111] tabular-nums">
                  {analytics.summary.rangeNewUsers ?? analytics.summary.totalUsers}
                </p>
                <p className="mt-1 text-[11px] text-[#6B7280]">
                  Total {analytics.summary.totalUsers} users • {analytics.summary.registeredBusinesses} businesses
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-[#6B7280]">Daily Visitors</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#F2541B] tabular-nums">
                  {analytics.summary.todayVisitors ?? 0}
                </p>
                <p className="mt-1 text-[11px] text-[#6B7280]">
                  {analytics.summary.rangeDailyVisitors ?? 0} unique session-days in range
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Pie Chart (How New Users Joined) + Accept & Verify Tokens / Subscriptions */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle className="text-base">New Users by Source</CardTitle>
                <CardDescription>
                  Real signup attribution for {analytics.rangeLabel ?? 'selected range'}.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {(() => {
                  const sourceData = analytics.userSourceBreakdown ?? [];
                  const totalSrc = sourceData.reduce((acc, s) => acc + s.value, 0);
                  const COLORS = ['#F2541B', '#0D7A52', '#18181B'];
                  if (totalSrc === 0) {
                    return (
                      <p className="py-12 text-center text-xs text-[#6B7280]">
                        No new accounts created in this date range.
                      </p>
                    );
                  }
                  return (
                    <div className="space-y-4">
                      <div className="h-52">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={sourceData}
                              dataKey="value"
                              nameKey="name"
                              cx="50%"
                              cy="50%"
                              innerRadius={48}
                              outerRadius={78}
                              paddingAngle={3}
                            >
                              {sourceData.map((entry, idx) => (
                                <Cell key={entry.key} fill={COLORS[idx % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="grid gap-2 text-xs">
                        {sourceData.map((entry, idx) => (
                          <div key={entry.key} className="flex items-center justify-between">
                            <span className="flex items-center gap-2 text-[#4B5563]">
                              <span
                                className="h-2.5 w-2.5 rounded-full"
                                style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                              />
                              {entry.name}
                            </span>
                            <span className="font-mono font-semibold text-[#111111] tabular-nums">
                              {entry.value} ({totalSrc > 0 ? Math.round((entry.value / totalSrc) * 100) : 0}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </CardContent>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2 text-base">
                  <span>Verify Token &amp; Subscription Payments</span>
                  <Badge variant={totalPendingUpiCount > 0 ? 'warning' : 'emerald'}>
                    {totalPendingUpiCount} Pending
                  </Badge>
                </CardTitle>
                <CardDescription>
                  Accept or reject submitted UPI UTRs before crediting tokens or activating subscriptions.
                </CardDescription>
              </CardHeader>
              <CardContent className="max-h-80 space-y-2.5 overflow-y-auto text-xs">
                {subscriptions
                  .filter((s) => s.status === 'pending_approval' || s.paymentValidationStatus === 'pending_admin_review')
                  .map((sub) => (
                    <div
                      key={sub.id}
                      className="flex flex-col gap-2.5 rounded-xl border border-amber-200 bg-amber-50/40 p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-0.5">
                        <p className="font-semibold text-[#111111]">
                          {sub.businessName || sub.userName} • {sub.planName}
                        </p>
                        <p className="font-mono text-[11px] text-[#4B5563]">
                          {formatINR(sub.pricePaise)} → {sub.tokensAllocated} tok • UTR: {sub.paymentReference ?? '—'}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={async () => {
                            await apiRequest(`/api/subscriptions/${sub.id}/approve`, {
                              method: 'POST',
                              body: JSON.stringify({
                                decision: 'approve',
                                reason: 'Verified in Admin Overview dashboard',
                              }),
                            });
                            toast.success('Payment verified & tokens credited');
                            refresh();
                          }}
                        >
                          Verify &amp; Credit
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={async () => {
                            await apiRequest(`/api/subscriptions/${sub.id}/approve`, {
                              method: 'POST',
                              body: JSON.stringify({
                                decision: 'reject',
                                reason: 'Payment UTR not found in bank statement',
                              }),
                            });
                            toast.success('Payment rejected');
                            refresh();
                          }}
                        >
                          Reject
                        </Button>
                      </div>
                    </div>
                  ))}

                {pendingDirectPayments.map((pay) => (
                  <div
                    key={pay.id}
                    className="flex flex-col gap-2.5 rounded-xl border border-amber-200 bg-amber-50/40 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-[#111111]">
                        {pay.businessName || 'Business'} • {pay.purpose.replace(/_/g, ' ')}
                      </p>
                      <p className="font-mono text-[11px] text-[#4B5563]">
                        {formatINR(pay.amountPaise)} • UTR: {pay.providerPaymentId ?? '—'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          await apiRequest(`/api/admin/payments/${pay.id}/approve`, {
                            method: 'POST',
                            body: JSON.stringify({
                              decision: 'approve',
                              reason: 'Verified UPI credit in Admin Overview',
                            }),
                          });
                          toast.success('Payment verified & credited');
                          refresh();
                        }}
                      >
                        Verify &amp; Credit
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={async () => {
                          await apiRequest(`/api/admin/payments/${pay.id}/approve`, {
                            method: 'POST',
                            body: JSON.stringify({
                              decision: 'reject',
                              reason: 'Payment UTR could not be verified',
                            }),
                          });
                          toast.success('Payment rejected');
                          refresh();
                        }}
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}

                {totalPendingUpiCount === 0 && (
                  <p className="py-10 text-center text-[#6B7280]">
                    No pending token or subscription payments right now.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Withdrawal Payment Confirmation & UPI Transfer Verification */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2 text-base">
                <span>Withdrawal Confirmation &amp; UPI Transfer Verification</span>
                <Badge variant="neutral">
                  {withdrawals.filter((w) => w.status === 'requested' || w.status === 'approved').length} Pending
                </Badge>
              </CardTitle>
              <CardDescription>
                After sending money from your bank/UPI app ({settings?.upiMerchantVpa || 'sid08022022@okaxis'}), enter the real UTR reference and confirm paid.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {withdrawals.filter((w) => w.status === 'requested' || w.status === 'approved' || w.status === 'processing').length === 0 ? (
                <p className="py-6 text-center text-[#6B7280]">
                  No pending withdrawal requests awaiting transfer confirmation.
                </p>
              ) : (
                withdrawals
                  .filter((w) => w.status === 'requested' || w.status === 'approved' || w.status === 'processing')
                  .map((w) => (
                    <div
                      key={w.id}
                      className="flex flex-col gap-3 rounded-xl border border-[#E8E8EC] bg-[#FAFAFB] p-3.5 lg:flex-row lg:items-center lg:justify-between"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold text-[#111111] tabular-nums">
                            {w.userName} • {formatINR(w.amountPaise)}
                          </span>
                          <StatusBadge status={w.status} />
                        </div>
                        <p className="text-[#4B5563]">
                          Payout: {w.payoutMaskedLabel} • Requested {formatDateTime(w.createdAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Input
                          placeholder="Enter transfer UTR (e.g. UTR-4298...)"
                          value={payoutUtrById[w.id] ?? ''}
                          onChange={(e) =>
                            setPayoutUtrById((prev) => ({ ...prev, [w.id]: e.target.value }))
                          }
                          className="h-9 w-56 font-mono text-xs"
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={async () => {
                            const ref = (payoutUtrById[w.id] ?? '').trim();
                            try {
                              await apiRequest(`/api/withdrawals/${w.id}/process`, {
                                method: 'POST',
                                body: JSON.stringify({
                                  action: 'mark_paid',
                                  reason: ref
                                    ? `UPI transfer verified with ref ${ref}`
                                    : 'Processed withdrawal via Admin Overview',
                                  ...(ref ? { payoutReference: ref.startsWith('UTR-') ? ref : `UTR-${ref}` } : {}),
                                }),
                              });
                              setPayoutUtrById((prev) => {
                                const next = { ...prev };
                                delete next[w.id];
                                return next;
                              });
                              toast.success('Withdrawal confirmed & marked paid');
                              refresh();
                            } catch (err) {
                              toast.error(err instanceof Error ? err.message : 'Unable to confirm payout');
                            }
                          }}
                        >
                          Confirm Paid
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={async () => {
                            await apiRequest(`/api/withdrawals/${w.id}/process`, {
                              method: 'POST',
                              body: JSON.stringify({
                                action: 'reject',
                                reason: 'UPI transfer verification rejected; funds returned to wallet',
                              }),
                            });
                            toast.success('Withdrawal rejected & funds released');
                            refresh();
                          }}
                        >
                          Reject &amp; Release
                        </Button>
                      </div>
                    </div>
                  ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* SUBSCRIPTIONS MANAGEMENT & YOGI UPI PAYMENT VALIDATION */}
      {tab === 'subscriptions' && (
        <div className="space-y-6">
          {/* Admin UPI Receiving Account Live Summary */}
          <div className="grid gap-3 sm:grid-cols-3">
            <Card className="border-teal-200 bg-teal-50/40">
              <CardContent className="p-4">
                <p className="text-xs font-medium text-teal-900">Admin Receiving UPI ID</p>
                <p className="mt-1 font-mono text-base font-bold text-[#0F766E]">
                  {settings?.upiMerchantVpa || 'sid08022022@okaxis'}
                </p>
                <p className="mt-0.5 text-[11px] text-teal-800">
                  Direct NPCI QR payments land in this bank account
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-stone-500">Verified Received Amount</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#0F766E] tabular-nums">
                  {formatINR(analytics?.summary.adminUpiCollectedPaise ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-stone-500">
                  {analytics?.summary.adminUpiPaidCount ?? 0} validated payment(s)
                </p>
              </CardContent>
            </Card>
            <Card className="border-amber-200 bg-amber-50/40">
              <CardContent className="p-4">
                <p className="text-xs font-medium text-amber-900">Pending Bank UTR Verification</p>
                <p className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                  {formatINR(analytics?.summary.adminUpiPendingPaise ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-amber-800">
                  {analytics?.summary.adminUpiPendingCount ?? 0} submitted UTR(s) awaiting check
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Yogi UPI Merchant Gateway Config */}
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <QrCode className="h-4 w-4 text-[#F2541B]" />
                  Yogi UPI (YouPI-PG) Merchant Config
                </CardTitle>
                <CardDescription>
                  Configure the UPI VPA used on dynamic Scan &amp; Pay QR codes across checkout.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  className="space-y-3"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiRequest('/api/admin/settings', {
                      method: 'PATCH',
                      body: JSON.stringify({
                        reason: 'Updated Yogi UPI (YouPI-PG) merchant VPA & display name',
                        settings: {
                          upiMerchantVpa: upiVpa.trim(),
                          upiMerchantName: upiMerchantName.trim(),
                        },
                      }),
                    });
                    toast.success('Yogi UPI merchant settings updated');
                    refresh();
                  }}
                >
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">
                      Merchant UPI ID (VPA)
                    </label>
                    <Input
                      required
                      value={upiVpa}
                      onChange={(e) => setUpiVpa(e.target.value)}
                      placeholder="merchant@ybl"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">
                      Merchant Payee Name
                    </label>
                    <Input
                      required
                      value={upiMerchantName}
                      onChange={(e) => setUpiMerchantName(e.target.value)}
                      placeholder="PracharSetu"
                    />
                  </div>
                  <Button type="submit" size="sm">
                    Save Yogi UPI Config
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Pending Yogi UPI Scan & Pay Approvals */}
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle className="text-base">
                  Pending Yogi UPI Payment Validations ({totalPendingUpiCount})
                </CardTitle>
                <CardDescription>
                  Verify submitted UTR references before activating subscriptions, crediting wallets, or funding campaigns.
                </CardDescription>
              </CardHeader>
              <CardContent className="max-h-80 space-y-2.5 overflow-y-auto">
                {totalPendingUpiCount === 0 ? (
                  <EmptyState
                    title="No pending Yogi UPI approvals"
                    description="New Scan & Pay UTR submissions appear here for payment validation."
                  />
                ) : (
                  <>
                    {pendingDirectPayments.map((pay) => (
                      <div
                        key={pay.id}
                        className="flex flex-col gap-3 rounded-xl border border-[#FFD5BE] bg-[#FFF8F4] p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#111111]">
                              {pay.businessName || pay.invoiceNumber} •{' '}
                              {pay.purpose === 'business_wallet_topup'
                                ? 'Business Wallet Top-Up'
                                : 'Campaign Funding'}
                            </span>
                            <Badge variant="brand">UPI Pending</Badge>
                          </div>
                          <p className="font-mono text-[#4B5563] tabular-nums">
                            {formatINR(pay.amountPaise)} • UTR:{' '}
                            <span className="font-bold text-[#111111]">
                              {pay.providerPaymentId ?? '—'}
                            </span>
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={async () => {
                              await apiRequest(`/api/admin/payments/${pay.id}/approve`, {
                                method: 'POST',
                                body: JSON.stringify({
                                  decision: 'approve',
                                  reason: 'Yogi UPI UTR verified by Super Admin',
                                }),
                              });
                              toast.success(
                                pay.purpose === 'business_wallet_topup'
                                  ? 'Wallet top-up validated & rupees credited'
                                  : 'Campaign fund validated & activated',
                              );
                              refresh();
                            }}
                          >
                            Validate &amp; Credit
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={async () => {
                              await apiRequest(`/api/admin/payments/${pay.id}/approve`, {
                                method: 'POST',
                                body: JSON.stringify({
                                  decision: 'reject',
                                  reason: 'Yogi UPI UTR could not be verified',
                                }),
                              });
                              toast.success('UPI payment rejected');
                              refresh();
                            }}
                          >
                            Reject
                          </Button>
                        </div>
                      </div>
                    ))}
                    {subscriptions
                    .filter(
                      (s) =>
                        s.status === 'pending_approval' ||
                        s.paymentValidationStatus === 'pending_admin_review',
                    )
                    .map((sub) => (
                      <div
                        key={sub.id}
                        className="flex flex-col gap-3 rounded-xl border border-[#E8E8EC] p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#111111]">
                              {sub.businessName || sub.userName || sub.accountType} • {sub.planName}
                            </span>
                            <StatusBadge status={sub.status} />
                          </div>
                          <p className="font-mono text-[#4B5563] tabular-nums">
                            {formatINR(sub.pricePaise)} → {sub.tokensAllocated} tokens • UTR:{' '}
                            <span className="font-bold text-[#111111]">
                              {sub.paymentReference ?? '—'}
                            </span>
                          </p>
                          {sub.userEmail && <p className="text-[#6B7280]">{sub.userEmail}</p>}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={async () => {
                              await apiRequest(`/api/subscriptions/${sub.id}/approve`, {
                                method: 'POST',
                                body: JSON.stringify({
                                  decision: 'approve',
                                  reason: 'Yogi UPI UTR validated by Super Admin',
                                }),
                              });
                              toast.success('Payment validated, subscription active & tokens credited');
                              refresh();
                            }}
                          >
                            Validate &amp; Credit Tokens
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={async () => {
                              await apiRequest(`/api/subscriptions/${sub.id}/approve`, {
                                method: 'POST',
                                body: JSON.stringify({
                                  decision: 'reject',
                                  reason: 'Yogi UPI UTR could not be verified',
                                }),
                              });
                              toast.success('Subscription payment rejected');
                              refresh();
                            }}
                          >
                            Reject
                          </Button>
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* All User & Business Subscriptions Lifecycle */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base">
                    All Subscriptions ({subscriptions.length})
                  </CardTitle>
                  <CardDescription>
                    Manage active, expired, pending, and cancelled subscriptions with audit logging.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['all', 'active', 'pending_approval', 'expired', 'cancelled', 'rejected'].map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setSubFilter(st)}
                        className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize ${
                          subFilter === st
                            ? 'border-[#F2541B] bg-[#F2541B] text-white'
                            : 'border-[#E8E8EC] bg-white text-[#4B5563]'
                        }`}
                      >
                        {st.replace('_', ' ')}
                      </button>
                    ),
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="max-h-96 space-y-2.5 overflow-y-auto">
              {subscriptions
                .filter((s) => (subFilter === 'all' ? true : s.status === subFilter))
                .map((sub) => (
                  <div
                    key={sub.id}
                    className="flex flex-col gap-3 rounded-xl border border-[#E8E8EC] p-3 text-xs lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#111111]">
                          {sub.businessName || sub.userName} ({sub.planName})
                        </span>
                        <Badge variant="neutral">{sub.accountType}</Badge>
                        <StatusBadge status={sub.status} />
                      </div>
                      <p className="font-mono text-[#4B5563] tabular-nums">
                        {formatINR(sub.pricePaise)} • {sub.tokensAllocated} tokens • UTR:{' '}
                        {sub.paymentReference ?? '—'} • Expires {formatDateTime(sub.expiresAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingSub(sub);
                          setEditSubPlanId(sub.planId);
                          setEditSubTokens(String(sub.tokensAllocated));
                          setEditSubExpires(sub.expiresAt.slice(0, 10));
                          setEditSubStatus(sub.status);
                          setEditSubReason('Updated subscription details via Admin Console');
                        }}
                      >
                        Edit
                      </Button>
                      {sub.status !== 'pending_approval' && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              await apiRequest(`/api/admin/subscriptions/${sub.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({
                                  action: 'extend_30d',
                                  reason: 'Extended subscription by 30 days via Admin Console',
                                }),
                              });
                              toast.success('Subscription extended +30 days');
                              refresh();
                            }}
                          >
                            +30 Days
                          </Button>
                          {sub.status === 'active' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={async () => {
                                await apiRequest(`/api/admin/subscriptions/${sub.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({
                                    action: 'expire',
                                    reason: 'Marked expired via Admin Console',
                                  }),
                                });
                                toast.success('Subscription marked expired');
                                refresh();
                              }}
                            >
                              Expire
                            </Button>
                          )}
                          {sub.status === 'active' && (
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={async () => {
                                await apiRequest(`/api/admin/subscriptions/${sub.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({
                                    action: 'cancel',
                                    reason: 'Cancelled by Super Admin',
                                  }),
                                });
                                toast.success('Subscription cancelled');
                                refresh();
                              }}
                            >
                              Cancel
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}
            </CardContent>
          </Card>

          {/* Recent UPI Payment Receipts */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Recent Admin UPI Payment Receipts ({payments.length})
              </CardTitle>
              <CardDescription>
                Every QR payment order and UTR submission targeting{' '}
                <span className="font-mono font-semibold">
                  {settings?.upiMerchantVpa || 'sid08022022@okaxis'}
                </span>
                .
              </CardDescription>
            </CardHeader>
            <CardContent className="max-h-72 space-y-2 overflow-y-auto text-xs">
              {payments.length === 0 ? (
                <p className="text-gray-500">No UPI payment receipts yet.</p>
              ) : (
                payments.slice(0, 20).map((pay) => (
                  <div
                    key={pay.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8E8EC] p-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-[#111111]">
                          {pay.invoiceNumber}
                        </span>
                        <Badge variant="neutral">{pay.purpose.replace('_', ' ')}</Badge>
                        <StatusBadge status={pay.status} />
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-[#4B5563]">
                        UTR/Ref: {pay.providerPaymentId ?? '—'} • To:{' '}
                        {typeof pay.metadata?.recipientUpiVpa === 'string'
                          ? pay.metadata.recipientUpiVpa
                          : settings?.upiMerchantVpa || 'sid08022022@okaxis'}{' '}
                        • {formatDateTime(pay.createdAt)}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#0F766E] tabular-nums">
                      {formatINR(pay.amountPaise)}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Subscription Plans Manager */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Subscription Plans &amp; Packages ({plans.length})</CardTitle>
              <CardDescription>Create new token packages or toggle plan availability (₹1 = 1 Token).</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                className="grid gap-3 rounded-xl border border-[#E8E8EC] bg-[#F8F8FA] p-4 sm:grid-cols-6"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const pricePaise = Math.round(Number(planRupees) * 100);
                  await apiRequest('/api/subscriptions/plans', {
                    method: 'POST',
                    body: JSON.stringify({
                      code: planCode.toUpperCase(),
                      name: planName,
                      description: planDesc || `${planName} token package (₹1 = 1 Token)`,
                      pricePaise,
                      billingCycleDays: Number(planCycleDays) || 30,
                      monthlyTokens: Number(planTokens) || Math.floor(pricePaise / 100),
                      rolloverPolicy: planRollover,
                      features: [
                        `${Number(planTokens) || Math.floor(pricePaise / 100)} AI Tokens (₹1 = 1 Token)`,
                        'Yogi UPI Scan & Pay validation',
                      ],
                      isEnterpriseCustom: false,
                      isActive: true,
                    }),
                  });
                  setPlanName('');
                  setPlanCode('');
                  setPlanDesc('');
                  toast.success('Subscription plan created');
                  refresh();
                }}
              >
                <Input
                  required
                  placeholder="Plan Name (e.g. Festival Plus)"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  className="sm:col-span-2"
                />
                <Input
                  required
                  placeholder="Code (e.g. FEST_PLUS)"
                  value={planCode}
                  onChange={(e) => setPlanCode(e.target.value)}
                />
                <Input
                  required
                  type="number"
                  min={1}
                  placeholder="Price ₹"
                  value={planRupees}
                  onChange={(e) => {
                    setPlanRupees(e.target.value);
                    setPlanTokens(e.target.value);
                  }}
                />
                <Input
                  required
                  type="number"
                  min={1}
                  placeholder="Tokens"
                  value={planTokens}
                  onChange={(e) => setPlanTokens(e.target.value)}
                />
                <Select
                  value={planRollover}
                  onChange={(e) => setPlanRollover(e.target.value as 'expire' | 'rollover')}
                >
                  <option value="rollover">Rollover</option>
                  <option value="expire">Expire</option>
                </Select>
                <Input
                  placeholder="Short description"
                  value={planDesc}
                  onChange={(e) => setPlanDesc(e.target.value)}
                  className="sm:col-span-3"
                />
                <Input
                  type="number"
                  min={1}
                  max={366}
                  placeholder="Cycle Days"
                  value={planCycleDays}
                  onChange={(e) => setPlanCycleDays(e.target.value)}
                />
                <Button type="submit" size="sm" className="sm:col-span-2">
                  Create Subscription Plan
                </Button>
              </form>

              <div className="space-y-2 text-xs">
                {plans.filter((p) => !p.isEnterpriseCustom).map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8E8EC] p-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#111111]">{p.name}</span>
                        <Badge variant="neutral">{p.code}</Badge>
                        <StatusBadge status={p.isActive ? 'active' : 'paused'} />
                      </div>
                      <p className="mt-0.5 text-[#4B5563]">
                        {formatINR(p.pricePaise)} • {p.monthlyTokens} tokens • {p.billingCycleDays} days ({p.rolloverPolicy})
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingPlan(p);
                          setEditPlanName(p.name);
                          setEditPlanRupees(String(p.pricePaise / 100));
                          setEditPlanTokens(String(p.monthlyTokens));
                          setEditPlanDays(String(p.billingCycleDays));
                          setEditPlanRollover(p.rolloverPolicy);
                          setEditPlanDesc(p.description);
                          setEditPlanActive(p.isActive);
                        }}
                      >
                        Edit Plan
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await apiRequest(`/api/subscriptions/plans/${p.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isActive: !p.isActive }),
                          });
                          toast.success(`Plan ${p.isActive ? 'disabled' : 'enabled'}`);
                          refresh();
                        }}
                      >
                        {p.isActive ? 'Disable Plan' : 'Enable Plan'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* POSTS MODERATION (Admin Moderation-Only) */}
      {tab === 'posts' && (
        <div className="space-y-3">
          {posts.length === 0 ? (
            <EmptyState
              title="No posts found"
              description="Published, hidden, and moderated posts appear here for review."
            />
          ) : (
            posts.map((p) => (
              <Card key={p.id}>
                <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-start gap-3">
                    <img
                      src={p.mediaUrl}
                      alt={p.title}
                      className="h-16 w-16 shrink-0 rounded-xl border border-[#E8E8EC] object-cover"
                    />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-semibold text-[#111111]">
                          {p.title}
                        </span>
                        <StatusBadge status={p.moderationStatus ?? (p.isPublished ? 'active' : 'hidden')} />
                        <Badge variant="neutral">{p.isPublished ? 'Published' : 'Unpublished'}</Badge>
                      </div>
                      <p className="text-xs text-gray-600">
                        {p.authorHandle} {p.businessName ? `• ${p.businessName}` : ''} • {p.category}
                      </p>
                      <p className="font-mono text-[11px] text-gray-500 tabular-nums">
                        {p.likesCount} likes • {p.commentsCount} comments • {p.qualifiedViewsCount} views •{' '}
                        {p.sharesCount} shares
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {p.isPublished ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await apiRequest(`/api/admin/posts/${p.id}/moderate`, {
                            method: 'PATCH',
                            body: JSON.stringify({
                              action: 'hide',
                              reason: 'Hidden by Super Admin moderation review',
                            }),
                          });
                          toast.success('Post hidden from feed');
                          refresh();
                        }}
                      >
                        Hide Post
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          await apiRequest(`/api/admin/posts/${p.id}/moderate`, {
                            method: 'PATCH',
                            body: JSON.stringify({
                              action: 'restore',
                              reason: 'Restored by Super Admin moderation review',
                            }),
                          });
                          toast.success('Post restored to feed');
                          refresh();
                        }}
                      >
                        Restore
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await apiRequest(`/api/admin/posts/${p.id}/moderate`, {
                          method: 'PATCH',
                          body: JSON.stringify({
                            action: 'remove',
                            reason: 'Removed by Super Admin for policy violation',
                          }),
                        });
                        toast.success('Post removed from feed');
                        refresh();
                      }}
                    >
                      Remove
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={async () => {
                        await apiRequest(`/api/admin/posts/${p.id}?reason=${encodeURIComponent('Permanently deleted by Super Admin')}`, {
                          method: 'DELETE',
                        });
                        toast.success('Post permanently deleted');
                        refresh();
                      }}
                    >
                      Delete Permanently
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* CAMPAIGNS MODERATION */}
      {tab === 'campaigns' && (
        <div className="space-y-3">
          {campaigns.map((c) => (
            <Card key={c.id}>
              <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-semibold text-stone-900">{c.title}</span>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="text-xs text-stone-600">
                    {c.businessName} • Target: {c.targetLocationLabels.join(', ')}
                  </p>
                  <p className="font-mono text-xs text-stone-700 tabular-nums">
                    Pool {formatINR(c.allocation.rewardPoolPaise)} • Spent {formatINR(c.spentRewardPaise)} •
                    Reserved {formatINR(c.reservedRewardPaise)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {c.status !== 'active' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        try {
                          await apiRequest(`/api/admin/campaigns/${c.id}/moderate`, {
                            method: 'PATCH',
                            body: JSON.stringify({
                              status: 'active',
                              reason: 'Approved by Super Admin after moderation review',
                            }),
                          });
                          toast.success('Campaign approved and published');
                          refresh();
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : 'Action failed');
                        }
                      }}
                    >
                      Approve
                    </Button>
                  )}
                  {c.status === 'active' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await apiRequest(`/api/admin/campaigns/${c.id}/moderate`, {
                          method: 'PATCH',
                          body: JSON.stringify({
                            status: 'paused',
                            reason: 'Paused by Super Admin for review',
                          }),
                        });
                        toast.success('Campaign paused');
                        refresh();
                      }}
                    >
                      Pause
                    </Button>
                  )}
                  {c.status !== 'rejected' && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={async () => {
                        await apiRequest(`/api/admin/campaigns/${c.id}/moderate`, {
                          method: 'PATCH',
                          body: JSON.stringify({
                            status: 'rejected',
                            reason: 'Rejected by Super Admin moderation',
                          }),
                        });
                        toast.success('Campaign rejected');
                        refresh();
                      }}
                    >
                      Reject
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* REWARDS & WITHDRAWALS */}
      {tab === 'finance' && (
        <div className="space-y-6">
          {analytics && (
            <Card className="border-[#FFD5BE] bg-[#FFF8F4]">
              <CardHeader className="pb-3">
                <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
                  <span>Admin Treasury &amp; Payout Status</span>
                  <Badge variant="warning">Manual UPI Mode ({settings?.upiMerchantVpa || 'sid08022022@okaxis'})</Badge>
                </CardTitle>
                <CardDescription>
                  Personal @okaxis UPI IDs do not support auto-debit payout APIs. Verify incoming payments within 24 hrs and process valid withdrawals manually within 24–48 hrs.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-xl border border-[#E8E8EC] bg-white p-3">
                    <p className="text-[11px] font-medium text-[#6B7280]">Verified Inflow (Paid)</p>
                    <p className="mt-1 font-mono text-lg font-bold text-[#0D7A52] tabular-nums">
                      {formatINR(analytics.summary.adminTreasuryVerifiedInflowPaise ?? analytics.summary.adminUpiCollectedPaise ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E8E8EC] bg-white p-3">
                    <p className="text-[11px] font-medium text-[#6B7280]">Reserved Payouts</p>
                    <p className="mt-1 font-mono text-lg font-bold text-[#F2541B] tabular-nums">
                      {formatINR(analytics.summary.adminTreasuryReservedPaise ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E8E8EC] bg-white p-3">
                    <p className="text-[11px] font-medium text-[#6B7280]">Paid Out (Real / Sim)</p>
                    <p className="mt-1 font-mono text-lg font-bold text-[#111111] tabular-nums">
                      {formatINR(analytics.summary.adminTreasuryPaidOutPaise ?? 0)}{' '}
                      <span className="text-xs font-normal text-[#6B7280]">
                        / {formatINR(analytics.summary.adminTreasurySimulatedPaidOutPaise ?? 0)}
                      </span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3">
                    <p className="text-[11px] font-medium text-teal-900">Available Treasury</p>
                    <p className="mt-1 font-mono text-lg font-bold text-[#0D7A52] tabular-nums">
                      {formatINR(analytics.summary.adminTreasuryAvailablePaise ?? 0)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
          <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Reward Review Queue</CardTitle>
              <CardDescription>Approve pending milestone rewards to available balance or reject.</CardDescription>
            </CardHeader>
            <CardContent className="max-h-96 space-y-2.5 overflow-y-auto">
              {rewards.length === 0 ? (
                <EmptyState title="No rewards" description="Reward milestones will appear here." />
              ) : (
                rewards.map((r) => (
                  <div key={r.id} className="rounded-xl border border-stone-200 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-stone-900">
                        {r.userName} • {formatINR(r.amountPaise)}
                      </span>
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="mt-1 text-stone-600">{r.campaignTitle} ({r.metricType})</p>
                    {r.status === 'pending_review' && (
                      <div className="mt-2 flex gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={async () => {
                            await apiRequest(`/api/rewards/${r.id}/review`, {
                              method: 'POST',
                              body: JSON.stringify({
                                decision: 'available',
                                reason: 'Verified genuine attribution engagement',
                              }),
                            });
                            toast.success('Reward approved to available balance');
                            refresh();
                          }}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={async () => {
                            await apiRequest(`/api/rewards/${r.id}/review`, {
                              method: 'POST',
                              body: JSON.stringify({
                                decision: 'rejected',
                                reason: 'Failed authenticity review',
                              }),
                            });
                            toast.success('Reward rejected');
                            refresh();
                          }}
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Withdrawal Requests</CardTitle>
              <CardDescription>
                Approve, mark paid (labelled simulated_paid in sandbox), or reject to release reserved funds.
              </CardDescription>
            </CardHeader>
            <CardContent className="max-h-96 space-y-2.5 overflow-y-auto">
              {withdrawals.length === 0 ? (
                <EmptyState title="No withdrawal requests" description="User payout requests appear here." />
              ) : (
                withdrawals.map((w) => (
                  <div key={w.id} className="rounded-xl border border-stone-200 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-bold text-stone-900 tabular-nums">
                        {w.userName} • {formatINR(w.amountPaise)}
                      </span>
                      <StatusBadge status={w.status} />
                    </div>
                    <p className="mt-1 text-stone-600">{w.payoutMaskedLabel}</p>
                    {(w.status === 'requested' || w.status === 'approved') && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={async () => {
                            await apiRequest(`/api/withdrawals/${w.id}/process`, {
                              method: 'POST',
                              body: JSON.stringify({
                                action: 'mark_paid',
                                reason: 'Processed sandbox payout',
                              }),
                            });
                            toast.success('Withdrawal marked paid (sandbox)');
                            refresh();
                          }}
                        >
                          Mark Paid
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={async () => {
                            await apiRequest(`/api/withdrawals/${w.id}/process`, {
                              method: 'POST',
                              body: JSON.stringify({
                                action: 'reject',
                                reason: 'Rejected by admin; funds released back to wallet',
                              }),
                            });
                            toast.success('Withdrawal rejected and funds released');
                            refresh();
                          }}
                        >
                          Reject &amp; Release
                        </Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Subscription Payment Approvals</CardTitle>
              <CardDescription>
                Validate and approve pending UPI UTR or package subscriptions before crediting AI tokens (₹1 = 1 Token).
              </CardDescription>
            </CardHeader>
            <CardContent className="max-h-96 space-y-2.5 overflow-y-auto">
              {subscriptions.length === 0 ? (
                <EmptyState
                  title="No subscriptions yet"
                  description="Package and token top-up subscriptions will appear here."
                />
              ) : (
                subscriptions.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex flex-col gap-3 rounded-xl border border-[#E8E8EC] p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#111111]">
                          {sub.businessName || sub.userName || sub.accountType} • {sub.planName}
                        </span>
                        <Badge variant="neutral">{sub.accountType}</Badge>
                        <StatusBadge status={sub.paymentValidationStatus || sub.status} />
                      </div>
                      <p className="font-mono text-[#4B5563] tabular-nums">
                        {formatINR(sub.pricePaise)} → {sub.tokensAllocated} tokens
                        {sub.paymentMethod ? ` • ${sub.paymentMethod.toUpperCase()}` : ''}
                        {sub.paymentReference ? ` • Ref: ${sub.paymentReference}` : ''}
                      </p>
                      {sub.userEmail && <p className="text-[#6B7280]">{sub.userEmail}</p>}
                    </div>
                    {(sub.status === 'pending_approval' || sub.paymentValidationStatus === 'pending_admin_review') && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={async () => {
                            try {
                              await apiRequest(`/api/subscriptions/${sub.id}/approve`, {
                                method: 'POST',
                                body: JSON.stringify({
                                  decision: 'approve',
                                  reason: 'Payment reference verified by Super Admin',
                                }),
                              });
                              toast.success('Subscription approved & tokens credited');
                              refresh();
                            } catch (err) {
                              toast.error(err instanceof Error ? err.message : 'Approval failed');
                            }
                          }}
                        >
                          Approve &amp; Credit Tokens
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={async () => {
                            try {
                              await apiRequest(`/api/subscriptions/${sub.id}/approve`, {
                                method: 'POST',
                                body: JSON.stringify({
                                  decision: 'reject',
                                  reason: 'Payment reference could not be verified',
                                }),
                              });
                              toast.success('Subscription rejected');
                              refresh();
                            } catch (err) {
                              toast.error(err instanceof Error ? err.message : 'Rejection failed');
                            }
                          }}
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Platform Payments &amp; Invoices</CardTitle>
            </CardHeader>
            <CardContent className="max-h-72 space-y-2 overflow-y-auto">
              {payments.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border border-stone-200 p-2.5 text-xs">
                  <div>
                    <span className="font-mono font-semibold">{p.invoiceNumber}</span> • {p.businessName} •{' '}
                    <span className="capitalize">{p.purpose.replace('_', ' ')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={p.status} />
                    <span className="font-mono font-bold tabular-nums">{formatINR(p.amountPaise)}</span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
          </div>
        </div>
      )}

      {/* USERS & BUSINESSES */}
      {tab === 'users_biz' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#F2541B]" />
                Users Management
              </CardTitle>
            </CardHeader>
            <CardContent className="max-h-96 space-y-2.5 overflow-y-auto">
              {users.map((u) => (
                <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 p-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-stone-900">{u.name}</span>
                      <Badge variant="neutral">{u.role}</Badge>
                      <StatusBadge status={u.status} />
                    </div>
                    <p className="text-stone-500">{u.email} • {u.phone}</p>
                  </div>
                  {u.role !== 'admin' && (
                    <Button
                      size="sm"
                      variant={u.status === 'suspended' ? 'secondary' : 'outline'}
                      onClick={async () => {
                        const nextStatus = u.status === 'suspended' ? 'active' : 'suspended';
                        await apiRequest(`/api/admin/users/${u.id}/status`, {
                          method: 'PATCH',
                          body: JSON.stringify({
                            status: nextStatus,
                            reason: `Admin toggled status to ${nextStatus}`,
                          }),
                        });
                        toast.success(`User updated to ${nextStatus}`);
                        refresh();
                      }}
                    >
                      {u.status === 'suspended' ? 'Reactivate' : 'Suspend'}
                    </Button>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#0F766E]" />
                Business Verification &amp; Token Adjustments
              </CardTitle>
            </CardHeader>
            <CardContent className="max-h-96 space-y-2.5 overflow-y-auto">
              {businesses.map((b) => (
                <div key={b.id} className="space-y-2 rounded-xl border border-stone-200 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-stone-900">{b.name}</span>
                      <p className="text-stone-500">{b.categoryName} • {b.tokenBalance} tokens</p>
                    </div>
                    <StatusBadge status={b.verificationStatus} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        await apiRequest(`/api/admin/businesses/${b.id}/verification`, {
                          method: 'PATCH',
                          body: JSON.stringify({
                            verificationStatus: 'verified',
                            reason: 'KYB verified by Super Admin',
                          }),
                        });
                        toast.success('Business verified');
                        refresh();
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await apiRequest(`/api/admin/businesses/${b.id}/tokens`, {
                          method: 'POST',
                          body: JSON.stringify({
                            amount: 10,
                            reason: 'Admin promotional token bonus (+10)',
                          }),
                        });
                        toast.success('Added +10 tokens with audit log');
                        refresh();
                      }}
                    >
                      <Coins className="h-3.5 w-3.5" /> +10 Tokens
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* CATALOG: PLANS, OCCASIONS, AND 4 SEPARATE LOCATION TABLES (STATE -> DISTRICT -> TALUKA -> CITY) */}
      {tab === 'catalog' && (
        <div className="space-y-6">
          {/* 4 Separate Location Hierarchy Tables */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Table 1: States */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">States Table ({states.length})</CardTitle>
                <CardDescription>Add and manage States under {country?.name ?? 'India'}.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <form
                  className="flex gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newStateName.trim() || !country) return;
                    try {
                      await apiRequest('/api/locations', {
                        method: 'POST',
                        body: JSON.stringify({ name: newStateName, level: 'state', parentId: country.id }),
                      });
                      setNewStateName('');
                      toast.success('State added');
                      refresh();
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Unable to add state');
                    }
                  }}
                >
                  <Input
                    placeholder="New state (e.g. Rajasthan)"
                    value={newStateName}
                    onChange={(e) => setNewStateName(e.target.value)}
                    className="flex-1"
                  />
                  <Button type="submit" size="sm">Add State</Button>
                </form>
                <div className="max-h-56 overflow-y-auto rounded-xl border border-[#E8E8EC]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8F8FA] text-[#6B7280]">
                      <tr>
                        <th className="px-3 py-2 font-medium">State</th>
                        <th className="px-3 py-2 font-medium">Status</th>
                        <th className="px-3 py-2 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F1F4]">
                      {states.map((st) => (
                        <tr key={st.id}>
                          <td className="px-3 py-2 font-medium text-[#111111]">{st.name}</td>
                          <td className="px-3 py-2"><StatusBadge status={st.isActive ? 'active' : 'paused'} /></td>
                          <td className="px-3 py-2 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={async () => {
                                  await apiRequest(`/api/locations/${st.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ isActive: !st.isActive }),
                                  });
                                  refresh();
                                }}
                              >
                                {st.isActive ? 'Disable' : 'Enable'}
                              </Button>
                              <button
                                type="button"
                                aria-label={`Delete ${st.name}`}
                                onClick={async () => {
                                  try {
                                    await apiRequest(`/api/locations/${st.id}`, { method: 'DELETE' });
                                    toast.success('State deleted');
                                    refresh();
                                  } catch (err) {
                                    toast.error(err instanceof Error ? err.message : 'Cannot delete state');
                                  }
                                }}
                                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Table 2: Districts (under State) */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Districts Table ({districts.length})</CardTitle>
                <CardDescription>Add Districts mapped under their parent State.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <form
                  className="flex flex-wrap gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newDistrictName.trim()) return;
                    try {
                      await apiRequest('/api/locations', {
                        method: 'POST',
                        body: JSON.stringify({ name: newDistrictName, level: 'district', parentId: newDistrictStateId }),
                      });
                      setNewDistrictName('');
                      toast.success('District added');
                      refresh();
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Unable to add district');
                    }
                  }}
                >
                  <Input
                    placeholder="New district (e.g. Sangli)"
                    value={newDistrictName}
                    onChange={(e) => setNewDistrictName(e.target.value)}
                    className="flex-1 min-w-[140px]"
                  />
                  <Select className="w-40" value={newDistrictStateId} onChange={(e) => setNewDistrictStateId(e.target.value)}>
                    {states.map((st) => (
                      <option key={st.id} value={st.id}>{st.name}</option>
                    ))}
                  </Select>
                  <Button type="submit" size="sm">Add District</Button>
                </form>
                <div className="max-h-56 overflow-y-auto rounded-xl border border-[#E8E8EC]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8F8FA] text-[#6B7280]">
                      <tr>
                        <th className="px-3 py-2 font-medium">District</th>
                        <th className="px-3 py-2 font-medium">State</th>
                        <th className="px-3 py-2 font-medium">Status</th>
                        <th className="px-3 py-2 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F1F4]">
                      {districts.map((d) => (
                        <tr key={d.id}>
                          <td className="px-3 py-2 font-medium text-[#111111]">{d.name}</td>
                          <td className="px-3 py-2 text-[#6B7280]">{d.parentId ? locById.get(d.parentId)?.name ?? '—' : '—'}</td>
                          <td className="px-3 py-2"><StatusBadge status={d.isActive ? 'active' : 'paused'} /></td>
                          <td className="px-3 py-2 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={async () => {
                                  await apiRequest(`/api/locations/${d.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ isActive: !d.isActive }),
                                  });
                                  refresh();
                                }}
                              >
                                {d.isActive ? 'Disable' : 'Enable'}
                              </Button>
                              <button
                                type="button"
                                aria-label={`Delete ${d.name}`}
                                onClick={async () => {
                                  try {
                                    await apiRequest(`/api/locations/${d.id}`, { method: 'DELETE' });
                                    toast.success('District deleted');
                                    refresh();
                                  } catch (err) {
                                    toast.error(err instanceof Error ? err.message : 'Cannot delete district');
                                  }
                                }}
                                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Table 3: Talukas (under District) */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Talukas Table ({talukas.length})</CardTitle>
                <CardDescription>Add Talukas mapped under their parent District.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <form
                  className="flex flex-wrap gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newTalukaName.trim()) return;
                    try {
                      await apiRequest('/api/locations', {
                        method: 'POST',
                        body: JSON.stringify({ name: newTalukaName, level: 'taluka', parentId: newTalukaDistrictId }),
                      });
                      setNewTalukaName('');
                      toast.success('Taluka added');
                      refresh();
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Unable to add taluka');
                    }
                  }}
                >
                  <Input
                    placeholder="New taluka (e.g. Miraj)"
                    value={newTalukaName}
                    onChange={(e) => setNewTalukaName(e.target.value)}
                    className="flex-1 min-w-[140px]"
                  />
                  <Select className="w-40" value={newTalukaDistrictId} onChange={(e) => setNewTalukaDistrictId(e.target.value)}>
                    {districts.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </Select>
                  <Button type="submit" size="sm">Add Taluka</Button>
                </form>
                <div className="max-h-56 overflow-y-auto rounded-xl border border-[#E8E8EC]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8F8FA] text-[#6B7280]">
                      <tr>
                        <th className="px-3 py-2 font-medium">Taluka</th>
                        <th className="px-3 py-2 font-medium">District</th>
                        <th className="px-3 py-2 font-medium">Status</th>
                        <th className="px-3 py-2 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F1F4]">
                      {talukas.map((t) => (
                        <tr key={t.id}>
                          <td className="px-3 py-2 font-medium text-[#111111]">{t.name}</td>
                          <td className="px-3 py-2 text-[#6B7280]">{t.parentId ? locById.get(t.parentId)?.name ?? '—' : '—'}</td>
                          <td className="px-3 py-2"><StatusBadge status={t.isActive ? 'active' : 'paused'} /></td>
                          <td className="px-3 py-2 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={async () => {
                                  await apiRequest(`/api/locations/${t.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ isActive: !t.isActive }),
                                  });
                                  refresh();
                                }}
                              >
                                {t.isActive ? 'Disable' : 'Enable'}
                              </Button>
                              <button
                                type="button"
                                aria-label={`Delete ${t.name}`}
                                onClick={async () => {
                                  try {
                                    await apiRequest(`/api/locations/${t.id}`, { method: 'DELETE' });
                                    toast.success('Taluka deleted');
                                    refresh();
                                  } catch (err) {
                                    toast.error(err instanceof Error ? err.message : 'Cannot delete taluka');
                                  }
                                }}
                                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {talukas.length === 0 && (
                        <tr><td colSpan={4} className="px-3 py-4 text-center text-[#6B7280]">No talukas added yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Table 4: Cities (under Taluka or District) */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Cities Table ({cities.length})</CardTitle>
                <CardDescription>Add Cities mapped under a Taluka or directly under a District.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <form
                  className="flex flex-wrap gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newCityName.trim()) return;
                    try {
                      await apiRequest('/api/locations', {
                        method: 'POST',
                        body: JSON.stringify({ name: newCityName, level: 'city', parentId: newCityParentId }),
                      });
                      setNewCityName('');
                      toast.success('City added');
                      refresh();
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Unable to add city');
                    }
                  }}
                >
                  <Input
                    placeholder="New city (e.g. Baner)"
                    value={newCityName}
                    onChange={(e) => setNewCityName(e.target.value)}
                    className="flex-1 min-w-[140px]"
                  />
                  <Select className="w-44" value={newCityParentId} onChange={(e) => setNewCityParentId(e.target.value)}>
                    <optgroup label="Talukas">
                      {talukas.map((t) => (
                        <option key={t.id} value={t.id}>{t.name} (Taluka)</option>
                      ))}
                    </optgroup>
                    <optgroup label="Districts">
                      {districts.map((d) => (
                        <option key={d.id} value={d.id}>{d.name} (District)</option>
                      ))}
                    </optgroup>
                  </Select>
                  <Button type="submit" size="sm">Add City</Button>
                </form>
                <div className="max-h-56 overflow-y-auto rounded-xl border border-[#E8E8EC]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8F8FA] text-[#6B7280]">
                      <tr>
                        <th className="px-3 py-2 font-medium">City</th>
                        <th className="px-3 py-2 font-medium">Parent</th>
                        <th className="px-3 py-2 font-medium">Status</th>
                        <th className="px-3 py-2 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F1F4]">
                      {cities.map((c) => {
                        const parent = c.parentId ? locById.get(c.parentId) : null;
                        return (
                          <tr key={c.id}>
                            <td className="px-3 py-2 font-medium text-[#111111]">{c.name}</td>
                            <td className="px-3 py-2 text-[#6B7280]">
                              {parent ? `${parent.name} (${parent.level})` : '—'}
                            </td>
                            <td className="px-3 py-2"><StatusBadge status={c.isActive ? 'active' : 'paused'} /></td>
                            <td className="px-3 py-2 text-right">
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={async () => {
                                    await apiRequest(`/api/locations/${c.id}`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ isActive: !c.isActive }),
                                    });
                                    refresh();
                                  }}
                                >
                                  {c.isActive ? 'Disable' : 'Enable'}
                                </Button>
                                <button
                                  type="button"
                                  aria-label={`Delete ${c.name}`}
                                  onClick={async () => {
                                    try {
                                      await apiRequest(`/api/locations/${c.id}`, { method: 'DELETE' });
                                      toast.success('City deleted');
                                      refresh();
                                    } catch (err) {
                                      toast.error(err instanceof Error ? err.message : 'Cannot delete city');
                                    }
                                  }}
                                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Occasions &amp; Templates</CardTitle>
                <CardDescription>
                  {occasions.length} configurable occasions • {templates.length} templates
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <form
                  className="flex flex-wrap gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newOccasionName.trim()) return;
                    await apiRequest('/api/templates/occasions', {
                      method: 'POST',
                      body: JSON.stringify({
                        name: newOccasionName,
                        category: newOccasionCategory,
                        description: 'Admin added occasion',
                      }),
                    });
                    setNewOccasionName('');
                    toast.success('Occasion added');
                    refresh();
                  }}
                >
                  <Input
                    placeholder="New occasion (e.g. Pongal)"
                    value={newOccasionName}
                    onChange={(e) => setNewOccasionName(e.target.value)}
                    className="flex-1"
                  />
                  <Select
                    className="w-36"
                    value={newOccasionCategory}
                    onChange={(e) => setNewOccasionCategory(e.target.value as typeof newOccasionCategory)}
                  >
                    <option value="festival">Festival</option>
                    <option value="national">National</option>
                    <option value="seasonal">Seasonal</option>
                    <option value="business_milestone">Milestone</option>
                  </Select>
                  <Button type="submit" size="sm">Add</Button>
                </form>

                <div className="max-h-56 space-y-1.5 overflow-y-auto text-xs">
                  {occasions.map((o) => (
                    <div key={o.id} className="flex items-center justify-between rounded-lg border border-stone-200 px-3 py-2">
                      <span>{o.name}</span>
                      <StatusBadge status={o.isActive ? 'active' : 'paused'} />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Subscription Plans ({plans.filter((p) => !p.isEnterpriseCustom).length})</CardTitle>
                <CardDescription>
                  {tokenLedger.length} token ledger rows • Manage plans in the Subscriptions tab
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {plans.filter((p) => !p.isEnterpriseCustom).map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-lg border border-stone-200 px-3 py-2">
                    <div>
                      <span className="font-semibold">{p.name}</span>{' '}
                      <StatusBadge status={p.isActive ? 'active' : 'paused'} />
                    </div>
                    <span className="font-mono">
                      {formatINR(p.pricePaise)} • {p.monthlyTokens} tokens
                    </span>
                  </div>
                ))}
                <Button size="sm" variant="outline" onClick={() => selectTab('subscriptions')}>
                  Create / Edit Plans
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* SETTINGS, FRAUD, REPORTS & AUDIT LOGS */}
      {tab === 'governance' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-4 w-4 text-[#F2541B]" />
                  Global Platform Settings
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  className="space-y-3"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiRequest('/api/admin/settings', {
                      method: 'PATCH',
                      body: JSON.stringify({
                        reason: 'Updated global reward & withdrawal defaults via Admin Console',
                        settings: {
                          minWithdrawalPaise: Math.round(Number(minWithdrawRupees) * 100),
                          defaultLikeRewardPaisePerBlock: Math.round(Number(likeRateRupees) * 100),
                          defaultViewRewardPaisePerBlock: Math.round(Number(viewRateRupees) * 100),
                          defaultAttributionWindowDays: Number(attributionDays),
                        },
                      }),
                    });
                    toast.success('Platform settings saved and audited');
                    refresh();
                  }}
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-stone-700">
                        Min Withdrawal (₹)
                      </label>
                      <Input value={minWithdrawRupees} onChange={(e) => setMinWithdrawRupees(e.target.value)} type="number" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-stone-700">
                        Attribution Window (Days)
                      </label>
                      <Input value={attributionDays} onChange={(e) => setAttributionDays(e.target.value)} type="number" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-stone-700">
                        Like Reward (₹ / 100 likes)
                      </label>
                      <Input value={likeRateRupees} onChange={(e) => setLikeRateRupees(e.target.value)} type="number" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-stone-700">
                        View Reward (₹ / 1,000 views)
                      </label>
                      <Input value={viewRateRupees} onChange={(e) => setViewRateRupees(e.target.value)} type="number" />
                    </div>
                  </div>
                  <Button type="submit" size="sm">
                    Save Platform Defaults
                  </Button>
                </form>

                <form
                  className="mt-5 space-y-2 border-t border-stone-200 pt-4"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiRequest('/api/admin/announcements', {
                      method: 'POST',
                      body: JSON.stringify({ title: announcementTitle, message: announcementBody }),
                    });
                    setAnnouncementTitle('');
                    setAnnouncementBody('');
                    toast.success('Announcement broadcast to active users');
                    refresh();
                  }}
                >
                  <p className="text-xs font-semibold text-stone-800">Broadcast Platform Announcement</p>
                  <Input
                    placeholder="Announcement title"
                    value={announcementTitle}
                    onChange={(e) => setAnnouncementTitle(e.target.value)}
                    required
                  />
                  <Input
                    placeholder="Message body"
                    value={announcementBody}
                    onChange={(e) => setAnnouncementBody(e.target.value)}
                    required
                  />
                  <Button type="submit" size="sm" variant="outline">
                    Send Announcement
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-700" />
                  Fraud Signals &amp; Content Reports
                </CardTitle>
              </CardHeader>
              <CardContent className="max-h-96 space-y-3 overflow-y-auto text-xs">
                {reports.map((rep) => (
                  <div key={rep.id} className="rounded-xl border border-stone-200 p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold capitalize">{rep.reason} report ({rep.targetType})</span>
                      <StatusBadge status={rep.status} />
                    </div>
                    <p className="mt-1 text-stone-700">{rep.details}</p>
                    {rep.status === 'open' && (
                      <div className="mt-2 flex gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={async () => {
                            await apiRequest(`/api/moderation/reports/${rep.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({
                                status: 'resolved_action_taken',
                                resolutionNote: 'Reviewed and resolved by admin',
                              }),
                            });
                            refresh();
                          }}
                        >
                          Resolve
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            await apiRequest(`/api/moderation/reports/${rep.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({
                                status: 'dismissed',
                                resolutionNote: 'No violation found',
                              }),
                            });
                            refresh();
                          }}
                        >
                          Dismiss
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
                {fraudSignals.map((sig) => (
                  <div key={sig.id} className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-stone-900">{sig.campaignTitle}</span>
                      <StatusBadge status={sig.validationStatus} />
                    </div>
                    <p className="mt-1 text-stone-600">{sig.validationReason}</p>
                  </div>
                ))}
                {reports.length === 0 && fraudSignals.length === 0 && (
                  <p className="text-stone-500">No open reports or suspicious engagement flags.</p>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
                Immutable Admin Audit Log ({auditLogs.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="max-h-72 space-y-2 overflow-y-auto text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 p-2.5">
                  <div>
                    <span className="font-mono font-semibold text-[#F2541B]">{log.action}</span>{' '}
                    <span className="text-stone-600">
                      on {log.targetType} ({log.targetId}) by {log.actorEmail}
                    </span>
                    <p className="text-stone-700">{log.reason}</p>
                  </div>
                  <span className="text-[11px] text-stone-400">{formatDateTime(log.createdAt)}</span>
                </div>
              ))}
              {auditLogs.length === 0 && (
                <p className="text-stone-500">Admin audit events will appear here whenever administrative actions run.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Edit Subscription Plan Dialog */}
      <Dialog open={Boolean(editingPlan)} onOpenChange={(o) => !o && setEditingPlan(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Subscription Plan</DialogTitle>
            <DialogDescription>
              Update pricing, tokens, billing cycle, rollover policy, or availability.
            </DialogDescription>
          </DialogHeader>
          {editingPlan && (
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiRequest(`/api/subscriptions/plans/${editingPlan.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({
                      name: editPlanName,
                      description: editPlanDesc,
                      pricePaise: Math.round(Number(editPlanRupees) * 100),
                      monthlyTokens: Number(editPlanTokens),
                      billingCycleDays: Number(editPlanDays) || 30,
                      rolloverPolicy: editPlanRollover,
                      isActive: editPlanActive,
                    }),
                  });
                  toast.success('Subscription plan updated');
                  setEditingPlan(null);
                  refresh();
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : 'Unable to update plan');
                }
              }}
            >
              <Input required placeholder="Plan name" value={editPlanName} onChange={(e) => setEditPlanName(e.target.value)} />
              <Input required placeholder="Description" value={editPlanDesc} onChange={(e) => setEditPlanDesc(e.target.value)} />
              <div className="grid grid-cols-2 gap-2.5">
                <Input required type="number" min={1} placeholder="Price ₹" value={editPlanRupees} onChange={(e) => setEditPlanRupees(e.target.value)} />
                <Input required type="number" min={1} placeholder="Tokens" value={editPlanTokens} onChange={(e) => setEditPlanTokens(e.target.value)} />
                <Input required type="number" min={1} max={366} placeholder="Cycle Days" value={editPlanDays} onChange={(e) => setEditPlanDays(e.target.value)} />
                <Select value={editPlanRollover} onChange={(e) => setEditPlanRollover(e.target.value as 'expire' | 'rollover')}>
                  <option value="rollover">Rollover</option>
                  <option value="expire">Expire</option>
                </Select>
              </div>
              <label className="flex items-center gap-2 text-xs text-[#111111]">
                <input type="checkbox" checked={editPlanActive} onChange={(e) => setEditPlanActive(e.target.checked)} className="accent-[#F2541B]" />
                Plan is active and selectable by users
              </label>
              <div className="flex gap-2">
                <Button type="submit" className="flex-1">Save Plan</Button>
                <Button type="button" variant="outline" onClick={() => setEditingPlan(null)}>Cancel</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit User/Business Subscription Dialog */}
      <Dialog open={Boolean(editingSub)} onOpenChange={(o) => !o && setEditingSub(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Subscription</DialogTitle>
            <DialogDescription>
              Change assigned plan, tokens, expiry date, or status (recorded in audit log).
            </DialogDescription>
          </DialogHeader>
          {editingSub && (
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiRequest(`/api/admin/subscriptions/${editingSub.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({
                      action: 'edit',
                      planId: editSubPlanId,
                      tokensAllocated: Number(editSubTokens),
                      expiresAt: new Date(editSubExpires).toISOString(),
                      status: editSubStatus,
                      reason: editSubReason,
                    }),
                  });
                  toast.success('Subscription updated');
                  setEditingSub(null);
                  refresh();
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : 'Unable to update subscription');
                }
              }}
            >
              <Select value={editSubPlanId} onChange={(e) => setEditSubPlanId(e.target.value)}>
                {plans.filter((p) => !p.isEnterpriseCustom).map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({formatINR(p.pricePaise)})</option>
                ))}
              </Select>
              <div className="grid grid-cols-2 gap-2.5">
                <Input required type="number" min={0} placeholder="Tokens" value={editSubTokens} onChange={(e) => setEditSubTokens(e.target.value)} />
                <Input required type="date" value={editSubExpires} onChange={(e) => setEditSubExpires(e.target.value)} />
              </div>
              <Select value={editSubStatus} onChange={(e) => setEditSubStatus(e.target.value as BusinessSubscription['status'])}>
                <option value="active">Active</option>
                <option value="pending_approval">Pending Approval</option>
                <option value="expired">Expired</option>
                <option value="cancelled">Cancelled</option>
                <option value="rejected">Rejected</option>
              </Select>
              <Input required minLength={3} placeholder="Audit reason" value={editSubReason} onChange={(e) => setEditSubReason(e.target.value)} />
              <div className="flex gap-2">
                <Button type="submit" className="flex-1">Save Subscription</Button>
                <Button type="button" variant="outline" onClick={() => setEditingSub(null)}>Cancel</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
