import { useEffect, useMemo, useState } from 'react';
import { Link, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck,
  Compass,
  Flag,
  LayoutGrid,
  Search,
  Star,
  UserCircle,
} from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '../../components/layout/PortalLayout';
import { ItemVisual } from '../../components/ui/ItemVisual';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { CustomerProductPage } from '../../components/customer/CustomerProductPage';
import { CustomerBookingsView } from '../../components/customer/CustomerBookingsView';
import { CustomerComplaintsView } from '../../components/customer/CustomerComplaintsView';
import { CustomerProfileView } from '../../components/customer/CustomerProfileView';
import { formatINR, listingService } from '../../services/api';
import type { Category, CategoryId, Listing } from '../../types';

const NAV_ITEMS: PortalNavItem[] = [
  { to: '/customer', label: 'Browse', icon: Compass, end: true },
  { to: '/customer/categories', label: 'Categories', icon: LayoutGrid },
  { to: '/customer/bookings', label: 'My bookings', icon: CalendarCheck },
  { to: '/customer/complaints', label: 'Complaints', icon: Flag },
  { to: '/customer/profile', label: 'Profile', icon: UserCircle },
];

type SortOption = 'distance' | 'price_low' | 'price_high' | 'rating';

function CustomerBrowseView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCat = (searchParams.get('category') as CategoryId | 'all') || 'all';

  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryId | 'all'>(initialCat);
  const [maxPrice, setMaxPrice] = useState(1000);
  const [maxDistance, setMaxDistance] = useState(5);
  const [availableOnly, setAvailableOnly] = useState(true);
  const [sortBy, setSortBy] = useState<SortOption>('distance');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [cats, listings] = await Promise.all([
        listingService.getCategories(),
        listingService.getListings({
          query: query.trim() || undefined,
          category,
          maxPrice,
          maxDistanceKm: maxDistance,
          availableOnly,
        }),
      ]);
      setCategories(cats);
      setItems(listings);
    } catch {
      setError('Unable to load nearby listings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [query, category, maxPrice, maxDistance, availableOnly]);

  const sortedItems = useMemo(() => {
    const copy = [...items];
    switch (sortBy) {
      case 'price_low':
        return copy.sort((a, b) => a.dailyPrice - b.dailyPrice);
      case 'price_high':
        return copy.sort((a, b) => b.dailyPrice - a.dailyPrice);
      case 'rating':
        return copy.sort((a, b) => b.ownerRating - a.ownerRating);
      case 'distance':
      default:
        return copy.sort((a, b) => a.distanceKm - b.distanceKm);
    }
  }, [items, sortBy]);

  const resetFilters = () => {
    setQuery('');
    setCategory('all');
    setMaxPrice(1000);
    setMaxDistance(5);
    setAvailableOnly(true);
    setSortBy('distance');
    setSearchParams({});
  };

  const handleCategoryChange = (next: CategoryId | 'all') => {
    setCategory(next);
    if (next === 'all') {
      setSearchParams({});
    } else {
      setSearchParams({ category: next });
    }
  };

  return (
    <PortalLayout
      portalName="Customer Portal"
      pageTitle="Browse nearby items"
      pageSubtitle="Search tools, projectors, cameras, and home equipment by category, daily price, distance, and availability."
      navItems={NAV_ITEMS}
    >
      <div className="space-y-6">
        {/* Filter bar */}
        <section
          aria-label="Search and filters"
          className="rounded-xl border border-border bg-surface p-4 sm:p-5"
        >
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <label htmlFor="browse-search" className="block text-xs font-medium text-ink-muted">
                Search
              </label>
              <div className="relative mt-1.5">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  id="browse-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Drill, projector, camera, Indiranagar..."
                  className="w-full rounded-lg border border-border-strong bg-surface py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted"
                />
              </div>
            </div>

            <div className="sm:col-span-1 lg:col-span-3">
              <label htmlFor="browse-category" className="block text-xs font-medium text-ink-muted">
                Category
              </label>
              <select
                id="browse-category"
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as CategoryId | 'all')}
                className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink"
              >
                <option value="all">All categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="browse-price" className="flex items-center justify-between text-xs font-medium text-ink-muted">
                <span>Max price/day</span>
                <span className="font-mono text-ink tabular-nums">{formatINR(maxPrice)}</span>
              </label>
              <input
                id="browse-price"
                type="range"
                min={150}
                max={1000}
                step={50}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="mt-3 w-full accent-accent"
              />
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="browse-distance" className="flex items-center justify-between text-xs font-medium text-ink-muted">
                <span>Max distance</span>
                <span className="font-mono text-ink tabular-nums">{maxDistance.toFixed(1)} km</span>
              </label>
              <input
                id="browse-distance"
                type="range"
                min={0.5}
                max={5}
                step={0.5}
                value={maxDistance}
                onChange={(e) => setMaxDistance(Number(e.target.value))}
                className="mt-3 w-full accent-accent"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-secondary">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-border-strong accent-accent"
                />
                Available now only
              </label>
              <span className="text-xs text-ink-muted tabular-nums">
                {sortedItems.length} item{sortedItems.length === 1 ? '' : 's'} shown
              </span>
            </div>

            <div className="flex items-center gap-3">
              <label htmlFor="browse-sort" className="sr-only">
                Sort items
              </label>
              <select
                id="browse-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-secondary"
              >
                <option value="distance">Nearest first</option>
                <option value="price_low">Price: low to high</option>
                <option value="price_high">Price: high to low</option>
                <option value="rating">Highest rated owner</option>
              </select>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-ink-muted underline underline-offset-2 hover:text-ink whitespace-nowrap"
              >
                Reset
              </button>
            </div>
          </div>
        </section>

        {/* Results Grid */}
        {loading ? (
          <LoadingState rows={4} label="Searching nearby items" />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : sortedItems.length === 0 ? (
          <EmptyState
            title="No items match those filters"
            description="Try widening the distance, raising the daily price limit, or clearing your search query."
            actionLabel="Reset filters"
            onAction={resetFilters}
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {sortedItems.map((item) => (
              <Link
                key={item.id}
                to={`/customer/items/${item.id}`}
                className="group flex flex-col overflow-hidden rounded-xl border border-border bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong"
              >
                <ItemVisual src={item.imageUrl} alt={item.title} visualKey={item.visualKey} />
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                    <span className="truncate">
                      {item.neighbourhood} · <span className="tabular-nums">{item.distanceKm.toFixed(1)} km</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-ink tabular-nums">
                      <Star className="h-3 w-3 fill-warning text-warning" aria-hidden="true" />
                      {item.ownerRating.toFixed(1)}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-base font-semibold leading-snug text-ink group-hover:text-accent-ink">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-xs text-ink-muted">
                    {item.deliveryAvailable ? `Delivery ${formatINR(item.deliveryFee)} or pickup` : 'Pickup only'}
                    {item.status !== 'active' ? ` · ${item.status.replace('_', ' ')}` : ''}
                  </p>
                  <div className="mt-auto pt-4">
                    <div className="flex items-baseline justify-between border-t border-border pt-3">
                      <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                        {formatINR(item.dailyPrice)}
                        <span className="font-sans text-xs font-normal text-ink-muted">/day</span>
                      </span>
                      <span className="text-xs text-ink-muted tabular-nums">
                        Deposit {formatINR(item.deposit)}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </PortalLayout>
  );
}

function CustomerCategoriesView() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    void listingService
      .getCategories()
      .then(setCategories)
      .finally(() => setLoading(false));
  }, []);

  return (
    <PortalLayout
      portalName="Customer Portal"
      pageTitle="Categories"
      pageSubtitle="Jump straight into a category to compare daily rates, refundable deposits, and nearby pickup distances."
      navItems={NAV_ITEMS}
    >
      {loading ? (
        <LoadingState rows={3} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/customer?category=${cat.id}`)}
              className="group flex flex-col justify-between rounded-xl border border-border bg-surface p-6 text-left transition-colors hover:border-accent"
            >
              <div>
                <h2 className="text-lg font-semibold text-ink">{cat.name}</h2>
                <p className="mt-1.5 text-sm text-ink-secondary">{cat.shortDescription}</p>
              </div>
              <div className="mt-6 flex items-center justify-between border-t border-border pt-3 text-xs">
                <span className="font-mono text-ink-muted tabular-nums">
                  From ~{formatINR(cat.typicalDailyPrice)}/day
                </span>
                <ArrowRight
                  className="h-4 w-4 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                  aria-hidden="true"
                />
              </div>
            </button>
          ))}
        </div>
      )}
    </PortalLayout>
  );
}

export function CustomerPortal() {
  return (
    <Routes>
      <Route index element={<CustomerBrowseView />} />
      <Route path="categories" element={<CustomerCategoriesView />} />
      <Route path="items/:id" element={<CustomerProductPage navItems={NAV_ITEMS} />} />
      <Route path="bookings" element={<CustomerBookingsView navItems={NAV_ITEMS} />} />
      <Route path="complaints" element={<CustomerComplaintsView navItems={NAV_ITEMS} />} />
      <Route path="profile" element={<CustomerProfileView navItems={NAV_ITEMS} />} />
    </Routes>
  );
}
