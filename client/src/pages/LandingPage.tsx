import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchFeedPosts } from '@/store/slices/feedSlice';

const PLANS = [
  {
    id: 'starter',
    pill: 'Starter plan',
    price: '₹199',
    unit: '/mo',
    subtitle: ['199 AI tokens', '₹1 = 1 token'],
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
    subtitle: ['Most popular plan', '499 tokens'],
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
    subtitle: ['High-volume studio', '999 tokens'],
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
          </div>
        </section>
      )}

      <footer className="pricing-runtime-note">
        In-memory demo runtime (`DATA_STORE_MODE=memory`) with real NPCI UPI QR checkout to{' '}
        <span className="font-medium text-ink">sid08022022@okaxis</span> (manual Admin UTR validation unless live YouPI-PG webhook / Razorpay keys are set).
      </footer>
    </div>
  );
}
