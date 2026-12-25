import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ShieldCheck, Star } from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { ItemVisual } from '../ui/ItemVisual';
import { ErrorState, LoadingState } from '../ui/StateViews';
import { AvailabilityCalendar } from './AvailabilityCalendar';
import { useAuth } from '../../context/AuthContext';
import {
  bookingService,
  calculatePricing,
  formatINR,
  listingService,
} from '../../services/api';
import { DEMO_USERS } from '../../data/mockData';
import type { Booking, DeliveryMethod, Listing, Review } from '../../types';

const DEMO_PAYMENT_METHODS = [
  { id: 'upi', label: 'Demo UPI', hint: 'Instant mock verification (Razorpay-ready)' },
  { id: 'card', label: 'Demo Card', hint: 'Simulated Visa/RuPay test charge' },
  { id: 'netbanking', label: 'Demo Netbanking', hint: 'Simulated bank redirect' },
];

export function CustomerProductPage({ navItems }: { navItems: PortalNavItem[] }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [listing, setListing] = useState<Listing | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [unavailableDates, setUnavailableDates] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [startDate, setStartDate] = useState<string | null>(null);
  const [endDate, setEndDate] = useState<string | null>(null);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('pickup');
  const [showCheckout, setShowCheckout] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  const loadProduct = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [item, revs, blocked] = await Promise.all([
        listingService.getListingById(id),
        listingService.getReviews(id),
        bookingService.getUnavailableDates(id),
      ]);
      if (!item) {
        setError('This listing could not be found.');
        return;
      }
      setListing(item);
      setReviews(revs);
      setUnavailableDates(blocked);
    } catch {
      setError('Unable to load item details right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProduct();
  }, [id]);

  const selectedDays = useMemo(() => {
    if (!startDate || !endDate) return 1;
    const s = new Date(`${startDate}T00:00:00`);
    const e = new Date(`${endDate}T00:00:00`);
    const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(1, diff);
  }, [startDate, endDate]);

  const pricing = useMemo(() => {
    if (!listing) return null;
    return calculatePricing(
      listing.dailyPrice,
      selectedDays,
      listing.deposit,
      deliveryMethod,
      listing.deliveryFee
    );
  }, [listing, selectedDays, deliveryMethod]);

  const handleConfirmDemoPayment = async () => {
    if (!listing || !startDate || !endDate) {
      setBookingError('Please select both a pickup date and a return date.');
      return;
    }
    setSubmitting(true);
    setBookingError(null);
    try {
      const activeCustomer = user ?? DEMO_USERS[0];
      const booking = await bookingService.createBooking({
        listingId: listing.id,
        customer: activeCustomer,
        startDate,
        endDate,
        deliveryMethod,
        paymentMethodLabel: paymentMethod,
      });
      setConfirmedBooking(booking);
      setShowCheckout(false);
      setUnavailableDates(await bookingService.getUnavailableDates(listing.id));
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Booking could not be completed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalLayout
      portalName="Customer Portal"
      pageTitle={listing ? listing.title : 'Item details'}
      navItems={navItems}
      action={
        <Link
          to="/customer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-surface-muted whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to browse
        </Link>
      }
    >
      {loading ? (
        <LoadingState rows={4} label="Loading item details" />
      ) : error || !listing || !pricing ? (
        <ErrorState
          title="Item unavailable"
          message={error ?? 'This listing does not exist.'}
          onRetry={() => void loadProduct()}
        />
      ) : (
        <div className="space-y-8">
          {confirmedBooking && (
            <div
              className="rounded-xl border border-success/25 bg-success-soft p-5"
              role="status"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
                  <div>
                    <h2 className="text-base font-semibold text-ink">
                      Booking request sent · {confirmedBooking.id}
                    </h2>
                    <p className="mt-1 text-sm text-ink-secondary">
                      Demo payment recorded ({confirmedBooking.paymentReference}) for{' '}
                      {confirmedBooking.startDate} to {confirmedBooking.endDate}. Total:{' '}
                      <span className="font-mono font-semibold tabular-nums">
                        {formatINR(confirmedBooking.pricing.totalPayable)}
                      </span>{' '}
                      (includes {formatINR(confirmedBooking.pricing.deposit)} refundable deposit).
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/customer/bookings')}
                  className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover whitespace-nowrap shrink-0"
                >
                  View in My bookings
                </button>
              </div>
            </div>
          )}

          <div className="grid items-start gap-8 lg:grid-cols-12">
            {/* Left column: Photo, details, calendar, reviews */}
            <div className="space-y-8 lg:col-span-7">
              <div className="overflow-hidden rounded-2xl border border-border bg-surface">
                <ItemVisual
                  src={listing.imageUrl}
                  alt={listing.title}
                  visualKey={listing.visualKey}
                  aspectClass="aspect-[16/10]"
                />
                <div className="p-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span>{listing.neighbourhood}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{listing.distanceKm.toFixed(1)} km away</span>
                    <span aria-hidden="true">·</span>
                    <span>{listing.condition}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {listing.status === 'active' ? 'Available' : listing.status.replace('_', ' ')}
                    </span>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-ink-secondary">
                    {listing.description}
                  </p>

                  <div className="mt-6 border-t border-border pt-5">
                    <h2 className="text-sm font-semibold text-ink">What is included</h2>
                    <ul className="mt-3 grid gap-2 text-sm text-ink-secondary sm:grid-cols-2">
                      {listing.specs.map((spec) => (
                        <li key={spec} className="flex items-center gap-2">
                          <span className="text-accent" aria-hidden="true">—</span>
                          <span>{spec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-border pt-5">
                    <div>
                      <p className="text-xs text-ink-muted">Listed by</p>
                      <p className="mt-0.5 text-sm font-semibold text-ink">{listing.ownerName}</p>
                    </div>
                    <div className="text-right">
                      <p className="inline-flex items-center gap-1 font-mono text-sm font-semibold text-ink tabular-nums">
                        <Star className="h-3.5 w-3.5 fill-warning text-warning" aria-hidden="true" />
                        {listing.ownerRating.toFixed(1)}
                      </p>
                      <p className="text-xs text-ink-muted tabular-nums">
                        {listing.ownerReviews} owner reviews
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <section>
                <h2 className="text-lg font-semibold text-ink">Select rental dates</h2>
                <p className="mt-1 text-sm text-ink-secondary">
                  Pick your start date and return morning. Blocked and booked dates are disabled.
                </p>
                <div className="mt-4">
                  <AvailabilityCalendar
                    unavailableDates={unavailableDates}
                    startDate={startDate}
                    endDate={endDate}
                    onSelectRange={(s, e) => {
                      setStartDate(s);
                      setEndDate(e);
                      setBookingError(null);
                    }}
                  />
                </div>
              </section>

              <section>
                <h2 className="text-lg font-semibold text-ink">
                  Borrower reviews ({reviews.length})
                </h2>
                {reviews.length === 0 ? (
                  <p className="mt-3 rounded-xl border border-border bg-surface p-5 text-sm text-ink-secondary">
                    No written reviews yet for this item. Be the first neighbour to leave one after your return.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-border rounded-xl border border-border bg-surface">
                    {reviews.map((rev) => (
                      <article key={rev.id} className="p-5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-ink">{rev.authorName}</p>
                          <p className="font-mono text-xs text-ink-muted tabular-nums">
                            {rev.rating}.0 / 5 · {rev.createdAt}
                          </p>
                        </div>
                        <p className="mt-2 text-sm text-ink-secondary">{rev.comment}</p>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Right column: Contiguous sticky booking & price breakdown */}
            <aside className="lg:sticky lg:top-24 lg:col-span-5">
              <div className="rounded-2xl border border-border bg-surface p-6">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-mono text-2xl font-bold text-ink tabular-nums">
                    {formatINR(listing.dailyPrice)}
                    <span className="font-sans text-sm font-normal text-ink-muted">/day</span>
                  </p>
                  <p className="text-xs text-ink-muted tabular-nums">
                    Deposit {formatINR(listing.deposit)}
                  </p>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-border bg-canvas p-3 text-xs">
                  <div>
                    <p className="text-ink-muted">Pickup date</p>
                    <p className="mt-1 font-mono font-semibold text-ink tabular-nums">
                      {startDate ?? 'Choose date'}
                    </p>
                  </div>
                  <div className="border-l border-border pl-3">
                    <p className="text-ink-muted">Return date</p>
                    <p className="mt-1 font-mono font-semibold text-ink tabular-nums">
                      {endDate ?? 'Choose date'}
                    </p>
                  </div>
                </div>

                {/* Delivery method */}
                <div className="mt-5">
                  <span className="block text-xs font-medium text-ink-muted">Handover option</span>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDeliveryMethod('pickup')}
                      className={`rounded-lg border px-3 py-2.5 text-left text-xs transition-colors ${
                        deliveryMethod === 'pickup'
                          ? 'border-accent bg-accent-soft text-accent-ink'
                          : 'border-border bg-surface text-ink-secondary hover:bg-surface-muted'
                      }`}
                    >
                      <span className="block font-semibold">Pickup</span>
                      <span className="mt-0.5 block opacity-80">Free · {listing.distanceKm.toFixed(1)} km</span>
                    </button>
                    <button
                      type="button"
                      disabled={!listing.deliveryAvailable}
                      onClick={() => setDeliveryMethod('delivery')}
                      className={`rounded-lg border px-3 py-2.5 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                        deliveryMethod === 'delivery'
                          ? 'border-accent bg-accent-soft text-accent-ink'
                          : 'border-border bg-surface text-ink-secondary hover:bg-surface-muted'
                      }`}
                    >
                      <span className="block font-semibold">Delivery</span>
                      <span className="mt-0.5 block font-mono tabular-nums opacity-80">
                        {listing.deliveryAvailable ? formatINR(listing.deliveryFee) : 'Not offered'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Itemized price breakdown */}
                <dl className="mt-6 space-y-2.5 border-t border-border pt-4 text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-secondary tabular-nums">
                      {formatINR(listing.dailyPrice)} × {pricing.days} day{pricing.days > 1 ? 's' : ''}
                    </dt>
                    <dd className="font-mono text-ink tabular-nums">
                      {formatINR(pricing.rentSubtotal)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-secondary">
                      {deliveryMethod === 'delivery' ? 'Local delivery fee' : 'Pickup fee'}
                    </dt>
                    <dd className="font-mono text-ink tabular-nums">
                      {formatINR(pricing.deliveryFee)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-secondary">Refundable security deposit</dt>
                    <dd className="font-mono text-ink tabular-nums">
                      {formatINR(pricing.deposit)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-3 text-base font-semibold">
                    <dt className="text-ink">Total payable now</dt>
                    <dd className="font-mono text-ink tabular-nums">
                      {formatINR(pricing.totalPayable)}
                    </dd>
                  </div>
                </dl>

                <p className="mt-3 flex items-start gap-2 text-xs text-ink-muted">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                  <span>
                    Owner receives {formatINR(pricing.ownerPayout)} after the 15% rent-only fee ({formatINR(pricing.commissionAmount)}). Deposit is refunded after safe return.
                  </span>
                </p>

                {bookingError && (
                  <p className="mt-4 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger" role="alert">
                    {bookingError}
                  </p>
                )}

                {!showCheckout ? (
                  <button
                    type="button"
                    disabled={listing.status !== 'active'}
                    onClick={() => {
                      if (!startDate || !endDate) {
                        setBookingError('Choose a pickup date and a return date on the calendar first.');
                        return;
                      }
                      setBookingError(null);
                      setShowCheckout(true);
                    }}
                    className="mt-5 w-full rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {listing.status === 'active' ? 'Continue to demo payment' : 'Currently unavailable'}
                  </button>
                ) : (
                  <div className="mt-5 space-y-3 rounded-xl border border-border-strong bg-canvas p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-ink">Demo payment</p>
                      <button
                        type="button"
                        onClick={() => setShowCheckout(false)}
                        className="text-xs text-ink-muted underline hover:text-ink"
                      >
                        Cancel
                      </button>
                    </div>
                    <p className="text-xs text-ink-secondary">
                      No real money is charged. This flow is ready to be replaced by Razorpay in production.
                    </p>
                    <div className="space-y-2">
                      {DEMO_PAYMENT_METHODS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPaymentMethod(m.id)}
                          className={`w-full rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                            paymentMethod === m.id
                              ? 'border-accent bg-surface text-ink'
                              : 'border-border bg-surface/60 text-ink-secondary hover:bg-surface'
                          }`}
                        >
                          <span className="block font-semibold">{m.label}</span>
                          <span className="block text-ink-muted">{m.hint}</span>
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleConfirmDemoPayment()}
                      className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
                    >
                      {submitting
                        ? 'Recording demo payment...'
                        : `Pay ${formatINR(pricing.totalPayable)} (Demo)`}
                    </button>
                  </div>
                )}
              </div>
            </aside>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
