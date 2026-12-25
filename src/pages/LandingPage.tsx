import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PublicLayout } from '../components/layout/PublicLayout';
import { ItemVisual } from '../components/ui/ItemVisual';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateViews';
import { RoleSwitcher } from '../components/ui/RoleSwitcher';
import { getPortalPath, useAuth } from '../context/AuthContext';
import { HERO_IMAGE_PATH } from '../data/mockData';
import { calculatePricing, formatINR, listingService } from '../services/api';
import type { Category, CategoryId, Listing, UserRole } from '../types';

const STEPS = [
  {
    number: '01.',
    title: 'Find gear nearby',
    body: 'Search drills, projectors, cameras, and cleaning machines by distance, daily rate, and open dates.',
  },
  {
    number: '02.',
    title: 'Book with clear pricing',
    body: 'See the exact daily rent, optional delivery fee, and refundable deposit before you confirm.',
  },
  {
    number: '03.',
    title: 'Hand over and use',
    body: 'Meet your neighbour or choose doorstep delivery. Confirm handover once you check the item.',
  },
  {
    number: '04.',
    title: 'Return and review',
    body: 'Bring the item back on time, confirm return with photos, and release the refundable deposit.',
  },
];

const PORTAL_CARDS: { role: UserRole; title: string; description: string; phaseLabel: string }[] = [
  {
    role: 'customer',
    title: 'Customer portal',
    description: 'Browse nearby gear, inspect deposits, track bookings, and submit returns.',
    phaseLabel: 'Full workflow in Phase 2',
  },
  {
    role: 'owner',
    title: 'Owner portal',
    description: 'Manage listings, approve requests, confirm handovers, and track net payouts.',
    phaseLabel: 'Full workflow in Phase 3',
  },
  {
    role: 'community',
    title: 'Community portal',
    description: 'Private borrowing circles for apartments and gated lanes with invite codes.',
    phaseLabel: 'Full workflow in Phase 4',
  },
  {
    role: 'admin',
    title: 'Admin portal',
    description: 'Listing moderation, user oversight, deposit disputes, and commission rules.',
    phaseLabel: 'Full workflow in Phase 5',
  },
];

export function LandingPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heroFailed, setHeroFailed] = useState(false);

  const { user, isDemoMode, switchDemoRole } = useAuth();
  const navigate = useNavigate();

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [cats, items] = await Promise.all([
        listingService.getCategories(),
        listingService.getListings({ availableOnly: true }),
      ]);
      setCategories(cats);
      setListings(items);
    } catch {
      setError('Could not load neighbourhood items right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const filteredListings =
    selectedCategory === 'all'
      ? listings.slice(0, 4)
      : listings.filter((item) => item.category === selectedCategory);

  const sampleSplit = calculatePricing(200, 1, 1000, 'pickup', 0, 0.15);

  const openPortal = async (role: UserRole) => {
    if (!isDemoMode) {
      navigate(user ? getPortalPath(user.role) : '/login');
      return;
    }
    await switchDemoRole(role);
    navigate(getPortalPath(role));
  };

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6 lg:px-8 lg:pb-14 lg:pt-14">
        <div className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="flex flex-col justify-between lg:col-span-6">
            <div>
              <p className="text-xs font-medium text-ink-muted">
                Indiranagar, Domlur &amp; Koramangala · Bengaluru
              </p>
              <h1 className="mt-4 text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.08] tracking-tight text-ink">
                Rent rarely used gear from neighbours nearby.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
                Skip buying a drill, projector, camera, or pressure washer you only need twice a year. Borrow it a few streets away and keep your money in the neighbourhood.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-5">
                <Link
                  to="/customer"
                  onClick={async (e) => {
                    e.preventDefault();
                    await openPortal('customer');
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
                >
                  Browse nearby items
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/signup"
                  className="text-sm font-medium text-ink-secondary underline decoration-border-strong underline-offset-4 transition-colors hover:text-ink whitespace-nowrap shrink-0"
                >
                  List an idle item
                </Link>
              </div>
            </div>

            <div className="mt-10 border-t border-border pt-5 text-xs text-ink-muted">
              Transparent pricing: refundable security deposits are never charged commission.
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[280px] overflow-hidden rounded-2xl border border-border bg-surface-muted">
              {!heroFailed ? (
                <img
                  src={HERO_IMAGE_PATH}
                  alt="Cordless drill, projector, and mirrorless camera arranged on a sunlit neighbourhood veranda workbench"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[300px] items-center justify-center p-8 text-center text-sm text-ink-secondary">
                  Neighbourhood shared gear workbench
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full-width 4-column neighbourhood strip */}
        <div className="mt-8 grid grid-cols-2 divide-y divide-border rounded-xl border border-border bg-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-5">
            <p className="font-mono text-2xl font-semibold text-ink tabular-nums">₹120–₹750</p>
            <p className="mt-1 text-xs text-ink-muted">Typical daily rent</p>
          </div>
          <div className="p-5">
            <p className="font-mono text-2xl font-semibold text-ink tabular-nums">0.6 km</p>
            <p className="mt-1 text-xs text-ink-muted">Median pickup distance</p>
          </div>
          <div className="p-5">
            <p className="font-mono text-2xl font-semibold text-ink tabular-nums">15%</p>
            <p className="mt-1 text-xs text-ink-muted">Fee on rent only</p>
          </div>
          <div className="p-5">
            <p className="font-mono text-2xl font-semibold text-ink tabular-nums">₹0</p>
            <p className="mt-1 text-xs text-ink-muted">Fee on refundable deposit</p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="border-y border-border bg-surface py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight text-ink">How ReShare works</h2>
            <p className="mt-2.5 text-base text-ink-secondary">
              A straightforward four-step loop designed around trust, clear deposits, and fast handovers.
            </p>
          </div>

          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step) => (
              <div key={step.number} className="border-t border-border-strong pt-5">
                <p className="font-mono text-xs font-medium text-accent-ink">{step.number}</p>
                <h3 className="mt-2.5 text-lg font-semibold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Categories & Featured Items */}
      <section id="categories" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight text-ink">Categories near you</h2>
            <p className="mt-2 text-base text-ink-secondary">
              Sample listings from Bengaluru owners available for preview in Phase 1.
            </p>
          </div>

          <div
            className="flex items-center gap-1 overflow-x-auto rounded-lg bg-surface-muted p-1"
            role="tablist"
            aria-label="Filter items by category"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === 'all'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Featured
            </button>
            {categories.slice(0, 4).map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat.id
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8">
          {loading ? (
            <LoadingState rows={3} label="Loading featured items" />
          ) : error ? (
            <ErrorState message={error} onRetry={() => void loadData()} />
          ) : filteredListings.length === 0 ? (
            <EmptyState
              title="No active items in this category yet"
              description="Try another category filter or browse all featured neighbourhood gear."
              actionLabel="Show featured items"
              onAction={() => setSelectedCategory('all')}
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {filteredListings.map((item) => (
                <article
                  key={item.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-border bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong"
                >
                  <ItemVisual
                    src={item.imageUrl}
                    alt={item.title}
                    visualKey={item.visualKey}
                  />
                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                      <span className="truncate">{item.neighbourhood}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums shrink-0">{item.distanceKm.toFixed(1)} km</span>
                    </div>
                    <h3 className="mt-1.5 text-base font-semibold leading-snug text-ink">
                      {item.title}
                    </h3>
                    <div className="mt-auto pt-4">
                      <div className="flex items-baseline justify-between border-t border-border pt-3">
                        <p className="font-mono text-sm font-semibold text-ink tabular-nums">
                          {formatINR(item.dailyPrice)}
                          <span className="font-sans text-xs font-normal text-ink-muted">/day</span>
                        </p>
                        <p className="text-xs text-ink-muted tabular-nums">
                          Deposit {formatINR(item.deposit)}
                        </p>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Benefits & Commission Transparency */}
      <section id="benefits" className="border-y border-border bg-surface py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-start gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h2 className="text-3xl font-semibold tracking-tight text-ink">
                Practical savings for borrowers. Steady income for owners.
              </h2>
              <div className="mt-8 grid gap-8 sm:grid-cols-2">
                <div>
                  <h3 className="text-base font-semibold text-ink">For residents borrowing</h3>
                  <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-ink-secondary">
                    <li>Pay a fraction of retail price for one-weekend tools and appliances.</li>
                    <li>Pick up within your locality instead of waiting days for courier rentals.</li>
                    <li>Join private apartment circles to borrow ladders and event gear from neighbours you know.</li>
                  </ul>
                </div>
                <div>
                  <h3 className="text-base font-semibold text-ink">For owners lending</h3>
                  <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-ink-secondary">
                    <li>Keep full control over availability dates, pickup or delivery, and deposits.</li>
                    <li>Confirm condition at handover and return before deposits are released.</li>
                    <li>Simple 15% commission applies strictly to rent — deposits stay untouched.</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-canvas p-6 lg:col-span-5">
              <p className="text-xs font-medium text-ink-muted">Example rent-only payout split</p>
              <h3 className="mt-1 text-xl font-semibold text-ink">
                20V Cordless Hammer Drill · 1 day
              </h3>

              <dl className="mt-6 space-y-3 border-t border-border pt-4 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-ink-secondary">Daily rent</dt>
                  <dd className="font-mono font-medium text-ink tabular-nums">
                    {formatINR(sampleSplit.rentSubtotal)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-ink-secondary">Platform commission (15% on rent)</dt>
                  <dd className="font-mono font-medium text-ink tabular-nums">
                    −{formatINR(sampleSplit.commissionAmount)}
                  </dd>
                </div>
                <div className="flex items-center justify-between border-t border-border pt-3">
                  <dt className="font-semibold text-ink">Owner earns</dt>
                  <dd className="font-mono text-base font-semibold text-accent-ink tabular-nums">
                    {formatINR(sampleSplit.ownerPayout)}
                  </dd>
                </div>
                <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-ink-muted">
                  <dt>Refundable security deposit (held separately)</dt>
                  <dd className="font-mono tabular-nums">{formatINR(sampleSplit.deposit)}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* Four Portal Preview */}
      <section id="portals" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-xl">
            <h2 className="text-3xl font-semibold tracking-tight text-ink">
              Explore all four portal layouts
            </h2>
            <p className="mt-2 text-base text-ink-secondary">
              {isDemoMode
                ? 'Explore each portal role in preview mode while Supabase browser keys are unset.'
                : 'Sign in with your ReShare account to open your assigned portal.'}
            </p>
          </div>
        </div>

        {isDemoMode && (
          <div className="mt-6">
            <RoleSwitcher />
          </div>
        )}

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PORTAL_CARDS.map((portal) => (
            <button
              key={portal.role}
              type="button"
              onClick={() => void openPortal(portal.role)}
              className="group flex flex-col justify-between rounded-xl border border-border bg-surface p-5 text-left transition-colors hover:border-accent"
            >
              <div>
                <h3 className="text-base font-semibold text-ink">{portal.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  {portal.description}
                </p>
              </div>
              <div className="mt-6 flex items-center justify-between border-t border-border pt-3 text-xs">
                <span className="text-ink-muted">{portal.phaseLabel}</span>
                <ArrowRight
                  className="h-4 w-4 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                  aria-hidden="true"
                />
              </div>
            </button>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}
