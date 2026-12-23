import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchFeedPosts } from '@/store/slices/feedSlice';

const PLANS = [
  {
    id: 'starter',
    label: 'Starter',
    audience: 'For local creators & small shops',
    price: '₹199',
    unit: '/mo',
    subtitle: ['199 AI tokens', '₹1 = 1 token'],
    featured: false,
    cta: 'Start Starter',
    to: '/billing',
    features: [
      '7 standard posters (25 tokens each)',
      '3 high-quality posters (50 tokens each)',
      'All festival & occasion themes',
      'Direct UPI QR payment verification',
    ],
  },
  {
    id: 'growth',
    label: 'Growth',
    audience: 'For growing businesses & campaigns',
    price: '₹499',
    unit: '/mo',
    subtitle: ['Most popular plan', '499 tokens'],
    featured: true,
    cta: 'Choose Growth',
    to: '/billing',
    features: [
      '19 standard or 9 high-quality posters',
      'Short video generation support',
      'Unused tokens roll over 1 cycle',
      'Direct feed publish & campaign tracking',
    ],
  },
  {
    id: 'pro',
    label: 'Creator Pro',
    audience: 'For high-volume brands & agencies',
    price: '₹999',
    unit: '/mo',
    subtitle: ['High-volume studio', '999 tokens'],
    featured: false,
    cta: 'Start Pro',
    to: '/billing',
    features: [
      '39 standard or 19 high-quality posters',
      '9 short video generations per cycle',
      'Full token balance rollover',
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

  const targetHref = (fallback: string) => (user ? fallback : '/register');

  return (
    <div className="pricing-index">
      <header className="pricing-masthead">
        <h1 className="font-display">Choose a perfect plan</h1>
        <div className="pricing-intro-copy">
          <p>
            Generate festival &amp; business posters with Nano Banana 3, publish directly to the feed,
            and pay only ₹1 per AI token.
          </p>
          <div className="pricing-intro-actions">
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
        </div>
      </header>

      <section className="pricing-options" aria-label="Plans">
        {PLANS.map((plan) => (
          <article className={`pricing-row${plan.featured ? ' is-featured' : ''}`} key={plan.id}>
            <div className="pricing-name">
              <h2>{plan.pill}</h2>
              <p className="pricing-plan-details">
                {plan.subtitle.map((detail) => (
                  <span key={detail}>{detail}</span>
                ))}
              </p>
            </div>
            <p className="pricing-amount tabular-nums">
              <strong>{plan.price}</strong> <span>{plan.unit}</span>
            </p>
            <ul className="pricing-features">
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            <Button variant={plan.featured ? 'default' : 'outline'} asChild>
              <Link to={targetHref(plan.to)}>{plan.cta}</Link>
            </Button>
          </article>
        ))}
      </section>

      {items.length > 0 && (
        <section className="pricing-feed">
          <header className="pricing-feed-heading">
            <div>
              <h2 className="font-display">Recent creator posts</h2>
              <p>Event-themed greetings published directly by creators &amp; businesses.</p>
            </div>
            <Link to="/feed" className="pricing-feed-link">
              View all posts
            </Link>
          </header>
          <div className="pricing-posts">
            {items.slice(0, 3).map((post) => (
              <Link key={post.id} to="/feed" className="pricing-post">
                <div className="pricing-post-author">
                  <span className="pricing-post-initial">{post.author.name.slice(0, 1)}</span>
                  <span className="pricing-post-author-copy">
                    <strong>{post.author.handle}</strong>
                    <span>{post.author.locationLabel}</span>
                  </span>
                </div>
                <div className="pricing-post-image">
                  <img src={post.mediaUrl} alt={post.occasionName ?? post.title} loading="lazy" />
                </div>
                <div className="pricing-post-meta tabular-nums">
                  <span className="pricing-post-likes">
                    <Heart aria-hidden="true" />
                    {post.likesCount}
                  </span>
                  <span>{post.occasionName ?? 'Greeting'}</span>
                </div>
              </Link>
            ))}
          </StaggerGroup>
        </section>
      </RevealOnScroll>

      {/* Recent Community Creations */}
      {items.length > 0 && (
        <RevealOnScroll>
          <section className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#0F172A]">
                  Recent community posts
                </h2>
                <p className="mt-1 text-sm text-[#64748B]">
                  Live festive greetings published by creators and local businesses.
                </p>
              </div>
              <Link
                to="/feed"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
              >
                View all posts <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid gap-6 sm:grid-cols-3">
              {items.slice(0, 3).map((post) => (
                <Link
                  key={post.id}
                  to="/feed"
                  className="group overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-24px_rgba(15,23,42,0.2)]"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-[#F1F5F9]">
                    <SafeMediaImage
                      src={post.mediaUrl}
                      alt={post.occasionName ?? post.title}
                      fallbackTitle={post.occasionName || post.title}
                      className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="space-y-2 p-4">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
                      <span className="truncate font-semibold text-[#0F172A]">
                        {post.author.handle}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-mono tabular-nums text-[#334155]">
                        <Heart className="h-3.5 w-3.5 text-[#BE123C]" />
                        {post.likesCount}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B]">
                      {post.occasionName ?? 'Greeting'} · {post.author.locationLabel}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </RevealOnScroll>
      )}

      <footer className="pricing-runtime-note">
        In-memory demo runtime (`DATA_STORE_MODE=memory`) with real NPCI UPI QR checkout to{' '}
        <span className="font-medium text-ink">sid08022022@okaxis</span> (manual Admin UTR validation unless live YouPI-PG webhook / Razorpay keys are set).
      </footer>
    </div>
  );
}
