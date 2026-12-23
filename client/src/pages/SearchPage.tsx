import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Search, Store, UserRound, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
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

export function SearchPage() {
  const [query, setQuery] = useState('');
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

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* Search Bar (Accounts only: Business & Public users) */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
        <input
          type="text"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search businesses or users..."
          aria-label="Search accounts"
          className="h-12 w-full rounded-2xl border border-[#E8E8EC] bg-white pl-11 pr-11 text-sm text-[#111111] shadow-[0_2px_10px_-6px_rgba(17,17,17,0.08)] placeholder:text-[#6B7280] focus:border-[#F2541B] focus:outline-none"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery('')}
            className="absolute right-3 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#6B7280] hover:bg-[#F4F4F6] hover:text-[#111111]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Accounts list */}
      <div className="overflow-hidden rounded-2xl border border-[#E8E8EC] bg-white">
        {loading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <div className="h-11 w-11 animate-pulse rounded-full bg-[#EAEAEF]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-36 animate-pulse rounded bg-[#EAEAEF]" />
                  <div className="h-3 w-48 animate-pulse rounded bg-[#F3F4F6]" />
                </div>
              </div>
            ))}
          </div>
        ) : accounts.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-[#111111]">
              No accounts found{query.trim() ? ` for "${query.trim()}"` : ''}
            </p>
            <p className="mt-1 text-xs text-[#6B7280]">
              Try searching by username, name, business name, or category.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#F1F1F4]">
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
                  className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-[#FAFAFB]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full p-[2px] ${
                        isBiz
                          ? 'bg-gradient-to-tr from-[#F2541B] to-[#EA580C]'
                          : 'bg-[#E5E7EB]'
                      }`}
                    >
                      {acct.avatarUrl ? (
                        <img
                          src={acct.avatarUrl}
                          alt={acct.name}
                          className="h-full w-full rounded-full bg-white object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center rounded-full bg-white text-xs font-bold text-[#111111]">
                          {initials || 'U'}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-[#111111]">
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
                      <p className="truncate text-xs text-[#6B7280]">
                        {isBiz && acct.businessName ? acct.businessName : acct.name}
                        {acct.categoryName ? ` • ${acct.categoryName}` : ''}
                      </p>
                      <p className="text-[11px] text-[#9CA3AF] tabular-nums">
                        {acct.postsCount} {acct.postsCount === 1 ? 'post' : 'posts'} • {acct.locationLabel}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
