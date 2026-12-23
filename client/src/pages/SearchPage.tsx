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
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          type="text"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by handle, business name, or category..."
          aria-label="Search accounts"
          className="h-12 w-full rounded-2xl border border-rule bg-sheet pl-11 pr-11 text-sm text-ink shadow-none placeholder:text-muted focus:border-brand-line focus:outline-none"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery('')}
            className="absolute right-3 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-paper-2 hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Accounts list */}
      <div className="overflow-hidden rounded-2xl border border-rule bg-sheet">
        {loading ? (
          <div className="space-y-4 p-5">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <div className="h-11 w-11 animate-pulse rounded-full bg-rule" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-36 animate-pulse rounded bg-rule" />
                  <div className="h-3 w-48 animate-pulse rounded bg-paper-2" />
                </div>
              </div>
            ))}
          </div>
        ) : accounts.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-ink">
              No accounts found{query.trim() ? ` for "${query.trim()}"` : ''}
            </p>
            <p className="mt-1 text-xs text-muted">
              Try searching by username, name, business name, or category.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-rule">
            {accounts.map((acct) => {
              const initials = acct.name
                .split(' ')
                .slice(0, 2)
                .map((s) => s[0])
                .join('')
                .toUpperCase();
              const isBiz = acct.role === 'business';
              return (
                <Link
                  key={acct.id}
                  to={`/u/${encodeURIComponent(acct.handle)}`}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-paper"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-rule-strong bg-brand-soft p-[2px] text-brand-deep"
                    >
                      {acct.avatarUrl ? (
                        <img
                          src={acct.avatarUrl}
                          alt={acct.name}
                          className="h-full w-full rounded-full bg-sheet object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center rounded-full bg-sheet text-xs font-bold text-ink">
                          {initials || 'U'}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-ink">
                          {acct.handle}
                        </span>
                        <Badge variant={isBiz ? 'brand' : 'neutral'} className="px-1.5 py-0 text-[10px]">
                          {isBiz ? (
                            <span className="inline-flex items-center gap-0.5">
                              <Store className="h-2.5 w-2.5" /> Business
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5">
                              <UserRound className="h-2.5 w-2.5" /> User
                            </span>
                          )}
                        </Badge>
                      </div>
                      <p className="truncate text-xs text-muted">
                        {isBiz && acct.businessName ? acct.businessName : acct.name}
                        {acct.categoryName ? ` â€¢ ${acct.categoryName}` : ''}
                      </p>
                      <p className="text-[11px] text-muted tabular-nums">
                        {acct.postsCount} {acct.postsCount === 1 ? 'post' : 'posts'} â€¢ {acct.locationLabel}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
                </Link>
              );
            })}
          </StaggerGroup>
        )}
      </div>
    </div>
  );
}
