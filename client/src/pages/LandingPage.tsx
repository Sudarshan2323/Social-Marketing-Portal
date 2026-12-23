import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Check, Heart } from 'lucide-react';
import studioHeroImg from '@/assets/images/landing-studio-hero.jpg';
import {
  EASE_OUT_EXPO,
  RevealOnScroll,
  SafeMediaImage,
  StaggerGroup,
  StaggerItem,
} from '@/components/motion';
import { Button } from '@/components/ui/button';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchFeedPosts } from '@/store/slices/feedSlice';

const PLANS = [
  {
    id: 'starter',
    label: 'Starter',
    audience: 'For local creators & small shops',
    price: '₹199',
    unit: '/month',
    tokens: '199 AI tokens included',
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
    unit: '/month',
    tokens: '499 AI tokens included',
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
    unit: '/month',
    tokens: '999 AI tokens included',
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
    <div className="space-y-20 py-4 sm:py-6">
      {/* Asymmetric Editorial Hero Split */}
      <section className="grid items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-center space-y-6 lg:col-span-5">
          <div className="space-y-4">
            <p className="text-xs font-semibold text-[#1D4ED8]">
              Transparent pricing · ₹1 per AI token
            </p>
            <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.06] tracking-tight text-[#0F172A]">
              Design occasion posters and reach your city
            </h1>
            <p className="max-w-md text-[15px] leading-relaxed text-[#475569]">
              Create festive and business greetings in minutes, publish directly to the local
              community feed, and reward verified shares with transparent token pricing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button asChild size="lg" variant="accent">
              <Link to={user ? '/studio' : '/register'}>
                {user ? 'Open Studio' : 'Create free account'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/feed">Explore feed</Link>
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#E2E8F0] pt-5 text-xs text-[#64748B]">
            <span>Festival templates included</span>
            <span aria-hidden="true" className="text-[#CBD5E1]">
              ·
            </span>
            <span>UPI checkout</span>
            <span aria-hidden="true" className="text-[#CBD5E1]">
              ·
            </span>
            <span>Cancel anytime</span>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
          className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#F1F5F9] lg:col-span-7"
        >
          <SafeMediaImage
            src={studioHeroImg}
            alt="Modern creative design studio in India displaying festive greeting cards on a minimalist oak table"
            className="h-full min-h-[280px] w-full object-cover lg:min-h-[400px]"
          />
        </motion.div>
      </section>

      {/* Pricing Grid */}
      <RevealOnScroll>
        <section className="space-y-10">
          <div className="max-w-xl space-y-2">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#0F172A]">
              Simple plans built for every pace
            </h2>
            <p className="text-[15px] text-[#475569]">
              Every rupee converts straight into one creative token. No hidden platform markups.
            </p>
          </div>

          <StaggerGroup className="grid gap-6 md:grid-cols-3" stagger={0.08}>
            {PLANS.map((plan) => (
              <StaggerItem key={plan.id}>
                <motion.div
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                  className={`flex h-full flex-col justify-between rounded-2xl border p-6 sm:p-7 ${
                    plan.featured
                      ? 'border-[#1D4ED8] bg-[#EFF6FF]/40 shadow-[0_18px_40px_-28px_rgba(29,78,216,0.35)]'
                      : 'border-[#E2E8F0] bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-lg font-bold text-[#0F172A]">
                        {plan.label}
                      </h3>
                      {plan.featured && (
                        <span className="text-xs font-semibold text-[#1D4ED8]">Recommended</span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#64748B]">{plan.audience}</p>

                    <div className="mt-6 flex items-baseline gap-1 font-display text-[#0F172A] tabular-nums">
                      <span className="text-4xl font-bold tracking-tight">{plan.price}</span>
                      <span className="text-sm font-medium text-[#64748B]">{plan.unit}</span>
                    </div>
                    <p className="mt-1.5 font-mono text-xs text-[#475569] tabular-nums">
                      {plan.tokens}
                    </p>

                    <Button
                      variant={plan.featured ? 'accent' : 'outline'}
                      className="mt-6 w-full"
                      asChild
                    >
                      <Link to={targetHref(plan.to)}>{plan.cta}</Link>
                    </Button>
                  </div>

                  <ul className="mt-7 space-y-3 border-t border-[#E2E8F0] pt-5 text-[13px] text-[#334155]">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            plan.featured ? 'text-[#1D4ED8]' : 'text-[#0F172A]'
                          }`}
                          strokeWidth={2.25}
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              </StaggerItem>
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

      {/* Quiet Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-6 text-xs text-[#64748B]">
        <span>PracharSetu — Local greetings, creative tools, and verified rewards.</span>
        <div className="flex items-center gap-5">
          <Link to="/feed" className="hover:text-[#0F172A]">
            Feed
          </Link>
          <Link to="/search" className="hover:text-[#0F172A]">
            Discover
          </Link>
          <Link to="/login" className="hover:text-[#0F172A]">
            Sign in
          </Link>
        </div>
      </footer>
    </div>
  );
}
