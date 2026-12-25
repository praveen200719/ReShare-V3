import { useEffect, useState, type FormEvent } from 'react';
import { Lock, Plus, X } from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { ItemVisual } from '../ui/ItemVisual';
import { EmptyState, ErrorState, LoadingState } from '../ui/StateViews';
import { AvailabilityCalendar } from '../customer/AvailabilityCalendar';
import { useAuth } from '../../context/AuthContext';
import { DEMO_USERS } from '../../data/mockData';
import {
  bookingService,
  calculatePricing,
  communityService,
  formatINR,
} from '../../services/api';
import type { CategoryId, Community, Listing, VisualKey } from '../../types';

interface Props {
  navItems: PortalNavItem[];
  community: Community | null;
  onCommunityUpdated: () => Promise<void>;
}

export function CommunitySharedItemsView({ navItems, community, onCommunityUpdated }: Props) {
  const { user } = useAuth();
  const activeUser = user ?? DEMO_USERS[2];

  const [items, setItems] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Add shared item form
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CategoryId>('power-tools');
  const [visualKey, setVisualKey] = useState<VisualKey>('ladder');
  const [dailyPrice, setDailyPrice] = useState('100');
  const [deposit, setDeposit] = useState('500');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  // Borrow panel state
  const [borrowingItem, setBorrowingItem] = useState<Listing | null>(null);
  const [unavailableDates, setUnavailableDates] = useState<string[]>([]);
  const [startDate, setStartDate] = useState<string | null>(null);
  const [endDate, setEndDate] = useState<string | null>(null);
  const [borrowError, setBorrowError] = useState<string | null>(null);
  const [bookingBusy, setBookingBusy] = useState(false);

  const load = async () => {
    if (!community) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setItems(await communityService.getSharedItems(community.id));
    } catch {
      setError('Unable to load community shared items.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [community?.id]);

  const handleAddItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!community) return;
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      await communityService.addSharedItem(activeUser, community, {
        title,
        category,
        description,
        dailyPrice: Number(dailyPrice) || 100,
        deposit: Number(deposit) || 0,
        visualKey,
      });
      setTitle('');
      setDescription('');
      setShowAdd(false);
      setFeedback(`Added "${title.trim()}" exclusively for ${community.name} residents.`);
      await Promise.all([load(), onCommunityUpdated()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add shared item.');
    } finally {
      setSaving(false);
    }
  };

  const openBorrow = async (item: Listing) => {
    if (borrowingItem?.id === item.id) {
      setBorrowingItem(null);
      return;
    }
    setBorrowingItem(item);
    setStartDate(null);
    setEndDate(null);
    setBorrowError(null);
    setUnavailableDates(await bookingService.getUnavailableDates(item.id));
  };

  const handleBorrowSubmit = async () => {
    if (!borrowingItem || !startDate || !endDate) {
      setBorrowError('Select a pickup date and return date first.');
      return;
    }
    setBookingBusy(true);
    setBorrowError(null);
    try {
      const booking = await bookingService.createBooking({
        listingId: borrowingItem.id,
        customer: activeUser,
        startDate,
        endDate,
        deliveryMethod: 'pickup',
        paymentMethodLabel: 'com',
      });
      setBorrowingItem(null);
      setFeedback(
        `Community booking ${booking.id} confirmed for ${borrowingItem.title} (${startDate} to ${endDate}).`
      );
      await load();
    } catch (err) {
      setBorrowError(err instanceof Error ? err.message : 'Booking could not be completed.');
    } finally {
      setBookingBusy(false);
    }
  };

  const borrowDays =
    startDate && endDate
      ? Math.max(
          1,
          Math.round(
            (new Date(`${endDate}T00:00:00`).getTime() -
              new Date(`${startDate}T00:00:00`).getTime()) /
              (1000 * 60 * 60 * 24)
          )
        )
      : 1;

  const borrowPricing = borrowingItem
    ? calculatePricing(borrowingItem.dailyPrice, borrowDays, borrowingItem.deposit, 'pickup', 0)
    : null;

  return (
    <PortalLayout
      portalName="Community Portal"
      pageTitle="Shared items"
      pageSubtitle={
        community
          ? `Visible and borrowable only inside ${community.name}. These items never appear in public neighbourhood search.`
          : 'Select or create a community to view private shared items.'
      }
      navItems={navItems}
      action={
        community && (
          <button
            type="button"
            onClick={() => setShowAdd((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Share item
          </button>
        )
      }
    >
      <div className="space-y-6">
        {feedback && (
          <p className="rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm text-ink" role="status">
            {feedback}
          </p>
        )}
        {error && <ErrorState message={error} onRetry={() => void load()} />}

        {showAdd && community && (
          <form
            onSubmit={(e) => void handleAddItem(e)}
            className="space-y-4 rounded-xl border border-border bg-surface p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-ink">
                Share an item with {community.name}
              </h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                aria-label="Close form"
                className="rounded-lg p-1 text-ink-muted hover:bg-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="com-item-title" className="block text-xs font-medium text-ink">
                  Item name
                </label>
                <input
                  id="com-item-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Heavy-Duty Extension Cord (15m)"
                  className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="com-item-cat" className="block text-xs font-medium text-ink">
                    Category
                  </label>
                  <select
                    id="com-item-cat"
                    value={category}
                    onChange={(e) => {
                      const next = e.target.value as CategoryId;
                      setCategory(next);
                      setVisualKey(
                        next === 'projectors'
                          ? 'speaker'
                          : next === 'cleaning'
                            ? 'vacuum'
                            : next === 'travel'
                              ? 'tent'
                              : next === 'cameras'
                                ? 'camera'
                                : next === 'kitchen'
                                  ? 'mixer'
                                  : 'ladder'
                      );
                    }}
                    className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-2.5 py-2 text-sm text-ink"
                  >
                    <option value="power-tools">Power Tools</option>
                    <option value="projectors">Projectors &amp; AV</option>
                    <option value="cleaning">Cleaning</option>
                    <option value="cameras">Cameras</option>
                    <option value="travel">Travel</option>
                    <option value="kitchen">Kitchen</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="com-item-price" className="block text-xs font-medium text-ink">
                    Daily rent (₹)
                  </label>
                  <input
                    id="com-item-price"
                    type="number"
                    min={0}
                    value={dailyPrice}
                    onChange={(e) => setDailyPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 font-mono text-sm text-ink tabular-nums"
                    required
                  />
                </div>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="com-item-dep" className="block text-xs font-medium text-ink">
                  Refundable deposit (₹)
                </label>
                <input
                  id="com-item-dep"
                  type="number"
                  min={0}
                  value={deposit}
                  onChange={(e) => setDeposit(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 font-mono text-sm text-ink tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="com-item-desc" className="block text-xs font-medium text-ink">
                  Pickup &amp; usage note
                </label>
                <input
                  id="com-item-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Collect from Tower B lobby locker; return clean before 8 PM."
                  className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink"
                  required
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg border border-border-strong px-4 py-2 text-xs font-medium text-ink-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
              >
                {saving ? 'Adding...' : 'Publish to community'}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <LoadingState rows={3} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No shared items yet"
            description="Add a ladder, folding table, PA speaker, or tool exclusively for verified residents."
            actionLabel={community ? 'Share first item' : undefined}
            onAction={community ? () => setShowAdd(true) : undefined}
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {items.map((item) => (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-xl border border-border bg-surface"
              >
                <ItemVisual
                  src={item.imageUrl}
                  alt={item.title}
                  visualKey={item.visualKey}
                  aspectClass="aspect-[16/9]"
                />
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Residents only · Shared by {item.ownerName}</span>
                  </div>
                  <h2 className="mt-1.5 text-lg font-semibold text-ink">{item.title}</h2>
                  <p className="mt-1 text-sm text-ink-secondary">{item.description}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                    <div>
                      <p className="font-mono text-sm font-semibold text-ink tabular-nums">
                        {formatINR(item.dailyPrice)}/day
                      </p>
                      <p className="text-xs text-ink-muted tabular-nums">
                        Deposit {formatINR(item.deposit)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void openBorrow(item)}
                      className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover whitespace-nowrap"
                    >
                      {borrowingItem?.id === item.id ? 'Close calendar' : 'Borrow item'}
                    </button>
                  </div>

                  {borrowingItem?.id === item.id && borrowPricing && (
                    <div className="mt-4 space-y-4 border-t border-border pt-4">
                      <AvailabilityCalendar
                        unavailableDates={unavailableDates}
                        startDate={startDate}
                        endDate={endDate}
                        onSelectRange={(s, e) => {
                          setStartDate(s);
                          setEndDate(e);
                          setBorrowError(null);
                        }}
                      />
                      <div className="rounded-lg bg-canvas p-3 text-xs">
                        <div className="flex justify-between">
                          <span className="text-ink-secondary">
                            Rent ({borrowPricing.days}d) + deposit
                          </span>
                          <span className="font-mono font-semibold text-ink tabular-nums">
                            {formatINR(borrowPricing.totalPayable)}
                          </span>
                        </div>
                        <p className="mt-1 text-ink-muted">
                          Demo payment · Pickup inside {community?.name}
                        </p>
                      </div>
                      {borrowError && (
                        <p className="text-xs text-danger" role="alert">
                          {borrowError}
                        </p>
                      )}
                      <button
                        type="button"
                        disabled={bookingBusy}
                        onClick={() => void handleBorrowSubmit()}
                        className="w-full rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                      >
                        {bookingBusy ? 'Booking...' : 'Confirm community booking (Demo)'}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
