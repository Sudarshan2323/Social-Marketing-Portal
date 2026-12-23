import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronRight, Search, X } from 'lucide-react';
import { SPRING_SNAPPY, StaggerGroup, StaggerItem } from '@/components/motion';
import { apiRequest } from '@/lib/api';

export interface PublicAccountSummary {
  id: string;
  handle: string;
  name: string;
  role: 'public' | 'business';
  avatarUrl: string | null;
  bio: string;
  locationLabel: string;
  businessName: string | null;
  categoryName: string | null;
  verificationStatus: string | null;
  postsCount: number;
}

const ROLE_FILTERS = [
  { key: 'all', label: 'All accounts' },
  { key: 'business', label: 'Businesses' },
  { key: 'public', label: 'Creators' },
] as const;

export function SearchPage() {
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'business' | 'public'>('all');
  const [accounts, setAccounts] = useState<PublicAccountSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) {
          params.set('q', query.trim().replace(/^@+/, ''));
        }
        const suffix = params.toString() ? `?${params.toString()}` : '';
        const res = await apiRequest<PublicAccountSummary[]>(`/api/users/accounts${suffix}`);
        setAccounts(res.data);
      } catch {
        setAccounts([]);
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => window.clearTimeout(timer);
  }, [query]);

  const filtered =
    roleFilter === 'all' ? accounts : accounts.filter((a) => a.role === roleFilter);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
          Discover creators &amp; businesses
        </h1>
        <p className="text-sm text-[#64748B]">
          Find local shops, festival greeting creators, and community accounts.
        </p>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
        <input
          type="text"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by handle, business name, or category..."
          aria-label="Search accounts"
          className="h-12 w-full rounded-xl border border-[#E2E8F0] bg-white pl-11 pr-11 text-sm text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery('')}
            className="absolute right-3 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Animated Role Segmented Control */}
      <div className="inline-flex rounded-lg bg-[#F1F5F9] p-1">
        {ROLE_FILTERS.map((item) => {
          const active = roleFilter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setRoleFilter(item.key)}
              className={`relative cursor-pointer whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                active ? 'text-[#0F172A]' : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="search-role-tab"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-md bg-white shadow-xs"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Accounts List */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
        {loading ? (
          <div className="space-y-4 p-5">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="flex items-center gap-3.5">
                <div className="ps-shimmer h-11 w-11 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <div className="ps-shimmer h-3.5 w-36 rounded" />
                  <div className="ps-shimmer h-3 w-48 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-display text-sm font-semibold text-[#0F172A]">
              No accounts found{query.trim() ? ` for "${query.trim()}"` : ''}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Try searching by username, business name, or category.
            </p>
          </div>
        ) : (
          <StaggerGroup className="divide-y divide-[#F1F5F9]" stagger={0.04}>
            {filtered.map((acct) => {
              const initials = acct.name
                .split(' ')
                .slice(0, 2)
                .map((s) => s[0])
                .join('')
                .toUpperCase();
              const isBiz = acct.role === 'business';
              return (
                <StaggerItem key={acct.id}>
                  <Link
                    to={`/u/${encodeURIComponent(acct.handle)}`}
                    className="flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-[#F8FAFC]"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                          isBiz ? 'bg-[#EFF6FF] text-[#1D4ED8]' : 'bg-[#F1F5F9] text-[#0F172A]'
                        }`}
                      >
                        {acct.avatarUrl ? (
                          <img
                            src={acct.avatarUrl}
                            alt={acct.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full rounded-xl object-cover"
                          />
                        ) : (
                          initials || 'U'
                        )}
                      </div>

                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-x-2 text-sm">
                          <span className="truncate font-semibold text-[#0F172A]">
                            {acct.handle}
                          </span>
                          <span
                            className={`text-xs font-medium ${
                              isBiz ? 'text-[#1D4ED8]' : 'text-[#64748B]'
                            }`}
                          >
                            {isBiz ? 'Business' : 'Creator'}
                          </span>
                        </div>
                        <p className="truncate text-xs text-[#475569]">
                          {isBiz && acct.businessName ? acct.businessName : acct.name}
                          {acct.categoryName ? ` · ${acct.categoryName}` : ''}
                        </p>
                        <p className="text-[11px] text-[#64748B] tabular-nums">
                          {acct.postsCount} {acct.postsCount === 1 ? 'post' : 'posts'} ·{' '}
                          {acct.locationLabel}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                  </Link>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        )}
      </div>
    </div>
  );
}
