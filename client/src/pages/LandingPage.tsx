import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Check, Heart } from 'lucide-react';
import { BrandMark } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchFeedPosts } from '@/store/slices/feedSlice';

const PLANS = [
  {
    id: 'starter',
    pill: 'Starter plan',
    price: '₹199',
    unit: '/mo',
    subtitle: '199 AI tokens • ₹1 = 1 token',
    featured: false,
    cta: 'Get started',
    to: '/billing',
    features: [
      '7 Standard posters (25 tok)',
      '3 High-quality posters (50 tok)',
      'All festival & event themes',
      'Direct UPI QR validation',
    ],
  },
  {
    id: 'growth',
    pill: 'Growth',
    price: '₹499',
    unit: '/mo',
    subtitle: 'Most popular plan • 499 tokens',
    featured: true,
    cta: 'Get plan',
    to: '/billing',
    features: [
      '19 Standard or 9 HQ posters',
      'Supports Nano Banana 3 video',
      'Token rollover for 1 cycle',
      'Direct feed publish & analytics',
    ],
  },
  {
    id: 'pro',
    pill: 'Creator Pro',
    price: '₹999',
    unit: '/mo',
    subtitle: 'High-volume studio • 999 tokens',
    featured: false,
    cta: 'Get started',
    to: '/billing',
    features: [
      '39 Standard or 19 HQ posters',
      '9 Short video generations',
      'Full rollover token balance',
      'Priority payment verification',
    ],
  },
];

export function LandingPage() {
  const dispatch = useAppDispatch();
  const { items } = useAppSelector((s) => s.feed);
  const { user } = useAppSelector((s) => s.auth);

  useEffect(() => {
    if (items.length === 0) {
      dispatch(fetchFeedPosts({ limit: 3, page: 1 }));
    }
  }, [dispatch, items.length]);

  const targetHref = (fallback: string) =>
    user ? fallback : '/register';

  return (
    <div className="space-y-16 py-6 sm:py-10">
      {/* Centered Montra Hero + Pricing Showcase */}
      <section className="mx-auto max-w-5xl text-center">
        <h1 className="font-display text-4xl font-bold tracking-tight text-[#111111] sm:text-[52px] sm:leading-[1.08]">
          Choose a perfect plan
        </h1>
        <p className="mx-auto mt-3.5 max-w-md text-sm leading-relaxed text-[#6B7280] sm:text-[15px]">
          Generate festival &amp; business posters with Nano Banana 3, publish directly to the feed,
          and pay only ₹1 per AI token.
        </p>

        {/* 3-Column Elevated Emblem Cards (Exact Montra Layout — Fixed Admin Plans Only) */}
        <div className="mt-12 grid gap-8 md:grid-cols-3 md:gap-6">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`relative flex flex-col justify-between rounded-3xl border px-6 pb-7 pt-10 text-center transition-transform duration-200 hover:-translate-y-0.5 ${
                plan.featured
                  ? 'montra-featured-card border-[#FFD5BE]'
                  : 'border-[#E8E8EC] bg-white shadow-[0_2px_12px_-6px_rgba(17,17,17,0.05)]'
              }`}
            >
              <div
                className={`absolute -top-6 left-1/2 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full border bg-white p-1 shadow-sm ${
                  plan.featured ? 'border-[#FFD5BE]' : 'border-[#E8E8EC]'
                }`}
              >
                <div
                  className={`flex h-full w-full items-center justify-center rounded-full ${
                    plan.featured ? 'bg-[#F2541B]' : 'bg-[#18181B]'
                  }`}
                >
                  <BrandMark color="#FFFFFF" size={18} />
                </div>
              </div>

              <div>
                <span
                  className={`inline-flex rounded-full border px-3.5 py-1 text-xs font-medium ${
                    plan.featured
                      ? 'border-[#FFD5BE] bg-[#FFF3ED] text-[#F2541B]'
                      : 'border-[#D4D4D8] bg-white text-[#111111]'
                  }`}
                >
                  {plan.pill}
                </span>

                <div className="mt-4 flex items-baseline justify-center gap-0.5 font-display text-[#111111] tabular-nums">
                  <span className="text-[44px] font-bold leading-none tracking-tight">
                    {plan.price}
                  </span>
                  <span className="text-sm font-medium text-[#6B7280]">{plan.unit}</span>
                </div>

                <p className="mt-2 text-xs text-[#6B7280]">{plan.subtitle}</p>

                <Button
                  variant={plan.featured ? 'default' : 'outline'}
                  className="mt-6 w-full"
                  asChild
                >
                  <Link to={targetHref(plan.to)}>{plan.cta}</Link>
                </Button>
              </div>

              <ul className="mt-6 space-y-3 border-t border-[#F1F1F4] pt-5 text-left text-xs text-[#3F3F46]">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-center gap-2.5">
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#F2541B] text-white">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {user ? (
            <Button variant="outline" asChild>
              <Link to={user.role === 'business' ? '/studio' : user.role === 'admin' ? '/admin' : '/feed'}>
                {user.role === 'business'
                  ? 'Open Create Studio'
                  : user.role === 'admin'
                    ? 'Open Admin Console'
                    : 'Browse Feed'}
              </Link>
            </Button>
          ) : (
            <>
              <Button variant="outline" asChild>
                <Link to="/login">Try demo accounts</Link>
              </Button>
              <Button variant="ghost" asChild>
                <Link to="/feed">Browse creator feed</Link>
              </Button>
            </>
          )}
        </div>
      </section>

      {/* Clean Creator Feed Preview */}
      {items.length > 0 && (
        <section className="mx-auto max-w-5xl space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#111111]">
                Recent creator posts
              </h2>
              <p className="text-sm text-[#6B7280]">
                Event-themed greetings published directly by creators &amp; businesses.
              </p>
            </div>
            <Link to="/feed" className="text-xs font-semibold text-[#F2541B] hover:underline">
              View all posts
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            {items.slice(0, 3).map((post) => (
              <Link
                key={post.id}
                to="/feed"
                className="group overflow-hidden rounded-3xl border border-[#E8E8EC] bg-white shadow-[0_2px_10px_-4px_rgba(17,17,17,0.04)] transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="flex items-center gap-2 border-b border-[#F1F1F4] px-4 py-3">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#18181B] text-[11px] font-bold text-white">
                    {post.author.name.slice(0, 1)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#111111]">
                      {post.author.handle}
                    </p>
                    <p className="truncate text-[10px] text-[#6B7280]">
                      {post.author.locationLabel}
                    </p>
                  </div>
                </div>
                <div className="aspect-[4/5] overflow-hidden bg-[#0A162E]">
                  <img
                    src={post.mediaUrl}
                    alt={post.occasionName ?? post.title}
                    className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="flex items-center justify-between px-4 py-3 text-xs text-[#6B7280] tabular-nums">
                  <span className="inline-flex items-center gap-1 font-medium text-[#111111]">
                    <Heart className="h-3.5 w-3.5 fill-[#F2541B] text-[#F2541B]" />
                    {post.likesCount}
                  </span>
                  <span className="truncate">{post.occasionName ?? 'Greeting'}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <footer className="mx-auto max-w-5xl rounded-2xl border border-[#E8E8EC] bg-white px-5 py-4 text-center text-xs text-[#6B7280]">
        In-memory demo runtime (`DATA_STORE_MODE=memory`) with real NPCI UPI QR checkout to{' '}
        <span className="font-mono font-medium text-[#111111]">sid08022022@okaxis</span> (manual
        Admin UTR validation unless live YouPI-PG webhook / Razorpay keys are set).
      </footer>
    </div>
  );
}
