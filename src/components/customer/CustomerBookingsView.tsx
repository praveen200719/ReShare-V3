import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Star, X } from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { EmptyState, ErrorState, LoadingState } from '../ui/StateViews';
import { useAuth } from '../../context/AuthContext';
import { bookingService, formatINR, listingService } from '../../services/api';
import type { Booking, BookingStatus } from '../../types';

type FilterTab = 'all' | 'active' | 'completed' | 'cancelled';

const STATUS_LABELS: Record<BookingStatus, string> = {
  requested: 'Awaiting owner',
  accepted: 'Confirmed',
  rejected: 'Rejected',
  handed_over: 'In your possession',
  returned: 'Returned (awaiting check)',
  completed: 'Completed',
  cancelled: 'Cancelled',
  disputed: 'In dispute',
};

const STATUS_COLOR: Record<BookingStatus, string> = {
  requested: 'text-warning',
  accepted: 'text-accent-ink',
  rejected: 'text-danger',
  handed_over: 'text-accent-ink',
  returned: 'text-ink-secondary',
  completed: 'text-success',
  cancelled: 'text-ink-muted',
  disputed: 'text-danger',
};

export function CustomerBookingsView({ navItems }: { navItems: PortalNavItem[] }) {
  const { user } = useAuth();
  const activeUserId = user?.id ?? 'usr-customer-1';
  const activeUserName = user?.name ?? 'Arjun Nair';

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [reviewedBookingIds, setReviewedBookingIds] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState<FilterTab>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Cancel confirmation state
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Return with photos state
  const [returningBookingId, setReturningBookingId] = useState<string | null>(null);
  const [returnPhotos, setReturnPhotos] = useState<string[]>([]);
  const [returnNotes, setReturnNotes] = useState('');
  const [returnError, setReturnError] = useState<string | null>(null);

  // Review state
  const [reviewingBookingId, setReviewingBookingId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);

  const loadBookings = async () => {
    setLoading(true);
    setError(null);
    try {
      const [rows, myReviews] = await Promise.all([
        bookingService.getByCustomer(activeUserId),
        listingService.getReviewsByAuthor(activeUserId),
      ]);
      setBookings(rows);
      setReviewedBookingIds(new Set(myReviews.map((r) => r.bookingId)));
    } catch {
      setError('Unable to load your bookings right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBookings();
  }, [activeUserId]);

  const filtered = bookings.filter((b) => {
    if (tab === 'active') return ['requested', 'accepted', 'handed_over', 'returned', 'disputed'].includes(b.status);
    if (tab === 'completed') return b.status === 'completed';
    if (tab === 'cancelled') return ['cancelled', 'rejected'].includes(b.status);
    return true;
  });

  const handleConfirmCancel = async (bookingId: string) => {
    setActionBusy(true);
    setFeedback(null);
    try {
      await bookingService.cancelBooking(bookingId, activeUserId);
      setCancellingId(null);
      setFeedback(`Booking ${bookingId} cancelled. Demo refund recorded.`);
      await loadBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel booking.');
    } finally {
      setActionBusy(false);
    }
  };

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setReturnError(null);

    const remainingSlots = Math.max(0, 4 - returnPhotos.length);
    const chosen = files.slice(0, remainingSlots);
    chosen.forEach((file) => {
      if (!file.type.startsWith('image/')) {
        setReturnError('Please select image files only (JPG, PNG, or WebP).');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setReturnPhotos((prev) => [...prev, reader.result as string].slice(0, 4));
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleSubmitReturn = async (e: FormEvent, bookingId: string) => {
    e.preventDefault();
    setReturnError(null);
    setActionBusy(true);
    try {
      await bookingService.submitReturn(bookingId, activeUserId, {
        photos: returnPhotos,
        notes: returnNotes,
      });
      setReturningBookingId(null);
      setReturnPhotos([]);
      setReturnNotes('');
      setFeedback(`Return photos submitted for ${bookingId}. Owner confirmation pending.`);
      await loadBookings();
    } catch (err) {
      setReturnError(err instanceof Error ? err.message : 'Could not submit return.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSubmitReview = async (e: FormEvent, booking: Booking) => {
    e.preventDefault();
    setReviewError(null);
    setActionBusy(true);
    try {
      await listingService.addReview({
        bookingId: booking.id,
        listingId: booking.listingId,
        authorId: activeUserId,
        authorName: activeUserName,
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviewingBookingId(null);
      setReviewRating(5);
      setReviewComment('');
      setFeedback(`Thank you — your review for ${booking.listingTitle} is now published.`);
      await loadBookings();
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Could not save review.');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <PortalLayout
      portalName="Customer Portal"
      pageTitle="My bookings"
      pageSubtitle="Track active requests, cancel upcoming rentals, upload return condition photos, and leave reviews for owners."
      navItems={navItems}
      action={
        <Link
          to="/customer"
          className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover whitespace-nowrap"
        >
          Browse items
        </Link>
      }
    >
      <div className="space-y-6">
        <div
          className="flex w-fit items-center gap-1 overflow-x-auto rounded-lg bg-surface-muted p-1"
          role="tablist"
          aria-label="Filter bookings"
        >
          {(['all', 'active', 'completed', 'cancelled'] as const).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                tab === key
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {key}
            </button>
          ))}
        </div>

        {feedback && (
          <div
            className="rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm text-ink"
            role="status"
          >
            {feedback}
          </div>
        )}

        {loading ? (
          <LoadingState rows={3} label="Loading bookings" />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadBookings()} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No bookings in this view"
            description="Browse nearby tools, projectors, and cameras to create your first demo rental."
          />
        ) : (
          <div className="space-y-4">
            {filtered.map((booking) => {
              const canCancel = ['requested', 'accepted'].includes(booking.status);
              const canReturn = ['accepted', 'handed_over'].includes(booking.status);
              const canReview =
                ['returned', 'completed'].includes(booking.status) &&
                !reviewedBookingIds.has(booking.id);

              return (
                <article
                  key={booking.id}
                  className="rounded-xl border border-border bg-surface p-5"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                        <span className="font-mono">{booking.id}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-medium ${STATUS_COLOR[booking.status]}`}>
                          {STATUS_LABELS[booking.status]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{booking.deliveryMethod}</span>
                      </div>
                      <h2 className="mt-1.5 text-lg font-semibold text-ink">
                        <Link
                          to={`/customer/items/${booking.listingId}`}
                          className="hover:text-accent-ink hover:underline"
                        >
                          {booking.listingTitle}
                        </Link>
                      </h2>
                      <p className="mt-1 text-sm text-ink-secondary tabular-nums">
                        {booking.startDate} to {booking.endDate} · Owner: {booking.ownerName}
                      </p>
                      {booking.paymentReference && (
                        <p className="mt-1 text-xs text-ink-muted">
                          {booking.paymentStatus === 'demo_refunded' ? 'Demo refunded' : 'Demo paid'}
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono">{booking.paymentReference}</span>
                        </p>
                      )}
                    </div>

                    <div className="shrink-0 text-left sm:text-right">
                      <p className="font-mono text-lg font-semibold text-ink tabular-nums">
                        {formatINR(booking.pricing.totalPayable)}
                      </p>
                      <p className="text-xs text-ink-muted tabular-nums">
                        Rent {formatINR(booking.pricing.rentSubtotal)} · Deposit {formatINR(booking.pricing.deposit)}
                      </p>
                    </div>
                  </div>

                  {/* Submitted return photos preview */}
                  {booking.returnPhotos && booking.returnPhotos.length > 0 && (
                    <div className="mt-4 border-t border-border pt-4">
                      <p className="text-xs font-medium text-ink-muted">
                        Return photos uploaded ({booking.returnPhotos.length})
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {booking.returnPhotos.map((photo, idx) => (
                          <img
                            key={idx}
                            src={photo}
                            alt={`Return condition photo ${idx + 1} for ${booking.listingTitle}`}
                            className="h-16 w-20 rounded-lg border border-border object-cover"
                          />
                        ))}
                      </div>
                      {booking.returnNotes && (
                        <p className="mt-2 text-xs text-ink-secondary">
                          Note: {booking.returnNotes}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Action row */}
                  <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-4">
                    {canReturn && (
                      <button
                        type="button"
                        onClick={() => {
                          setReturningBookingId(
                            returningBookingId === booking.id ? null : booking.id
                          );
                          setReviewingBookingId(null);
                          setCancellingId(null);
                          setReturnError(null);
                        }}
                        className="rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-accent-hover whitespace-nowrap"
                      >
                        Submit return with photos
                      </button>
                    )}

                    {canReview && (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewingBookingId(
                            reviewingBookingId === booking.id ? null : booking.id
                          );
                          setReturningBookingId(null);
                          setReviewError(null);
                        }}
                        className="rounded-lg border border-border-strong bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:bg-surface-muted whitespace-nowrap"
                      >
                        Write review
                      </button>
                    )}

                    {reviewedBookingIds.has(booking.id) && (
                      <span className="text-xs text-success">Review submitted</span>
                    )}

                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => {
                          setCancellingId(cancellingId === booking.id ? null : booking.id);
                          setReturningBookingId(null);
                        }}
                        className="rounded-lg border border-border px-3.5 py-2 text-xs font-medium text-danger hover:bg-danger-soft whitespace-nowrap"
                      >
                        Cancel booking
                      </button>
                    )}

                    <Link
                      to={`/customer/complaints?bookingId=${encodeURIComponent(booking.id)}`}
                      className="text-xs font-medium text-ink-muted underline underline-offset-2 hover:text-ink whitespace-nowrap"
                    >
                      Report issue
                    </Link>
                  </div>

                  {/* Inline Cancel Confirmation */}
                  {cancellingId === booking.id && (
                    <div className="mt-4 rounded-xl border border-danger/20 bg-danger-soft p-4">
                      <p className="text-sm font-medium text-ink">
                        Cancel booking {booking.id}? Your demo payment of{' '}
                        <span className="font-mono tabular-nums">
                          {formatINR(booking.pricing.totalPayable)}
                        </span>{' '}
                        will be marked as refunded.
                      </p>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleConfirmCancel(booking.id)}
                          className="rounded-lg bg-danger px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
                        >
                          {actionBusy ? 'Cancelling...' : 'Confirm cancellation'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCancellingId(null)}
                          className="rounded-lg border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-surface-muted"
                        >
                          Keep booking
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inline Return with Photos Form */}
                  {returningBookingId === booking.id && (
                    <form
                      onSubmit={(e) => void handleSubmitReturn(e, booking.id)}
                      className="mt-4 space-y-4 rounded-xl border border-border bg-canvas p-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-ink">Upload return condition photos</p>
                        <p className="mt-0.5 text-xs text-ink-secondary">
                          Add 1 to 4 clear photos showing the item and included accessories before handover back to {booking.ownerName}.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        {returnPhotos.map((photo, idx) => (
                          <div key={idx} className="relative">
                            <img
                              src={photo}
                              alt={`Selected return photo ${idx + 1}`}
                              className="h-20 w-24 rounded-lg border border-border object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setReturnPhotos((prev) => prev.filter((_, i) => i !== idx))
                              }
                              aria-label={`Remove photo ${idx + 1}`}
                              className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-white"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                        {returnPhotos.length < 4 && (
                          <label className="flex h-20 w-28 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-border-strong bg-surface text-xs font-medium text-ink-secondary hover:border-accent hover:text-accent-ink">
                            <Camera className="mb-1 h-4 w-4" aria-hidden="true" />
                            <span>Add photo</span>
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              onChange={handlePhotoUpload}
                              className="sr-only"
                            />
                          </label>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor={`return-notes-${booking.id}`}
                          className="block text-xs font-medium text-ink"
                        >
                          Condition notes (optional)
                        </label>
                        <textarea
                          id={`return-notes-${booking.id}`}
                          rows={2}
                          value={returnNotes}
                          onChange={(e) => setReturnNotes(e.target.value)}
                          placeholder="e.g. Cleaned dust tank and packed all attachments back in bag."
                          className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
                        />
                      </div>

                      {returnError && (
                        <p className="text-xs text-danger" role="alert">
                          {returnError}
                        </p>
                      )}

                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={actionBusy}
                          className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                        >
                          {actionBusy ? 'Submitting...' : 'Confirm return'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReturningBookingId(null);
                            setReturnPhotos([]);
                            setReturnNotes('');
                            setReturnError(null);
                          }}
                          className="rounded-lg border border-border bg-surface px-4 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-muted"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Inline Review Form */}
                  {reviewingBookingId === booking.id && (
                    <form
                      onSubmit={(e) => void handleSubmitReview(e, booking)}
                      className="mt-4 space-y-4 rounded-xl border border-border bg-canvas p-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          Rate {booking.listingTitle}
                        </p>
                        <div className="mt-2 flex items-center gap-1" role="group" aria-label="Star rating">
                          {[1, 2, 3, 4, 5].map((value) => (
                            <button
                              key={value}
                              type="button"
                              onClick={() => setReviewRating(value)}
                              aria-label={`${value} star${value > 1 ? 's' : ''}`}
                              className="rounded p-1 hover:bg-surface"
                            >
                              <Star
                                className={`h-5 w-5 ${
                                  value <= reviewRating
                                    ? 'fill-warning text-warning'
                                    : 'text-border-strong'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor={`review-comment-${booking.id}`}
                          className="block text-xs font-medium text-ink"
                        >
                          Your review
                        </label>
                        <textarea
                          id={`review-comment-${booking.id}`}
                          rows={2}
                          value={reviewComment}
                          onChange={(e) => setReviewComment(e.target.value)}
                          placeholder="How was the item condition and handover experience?"
                          className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
                          required
                        />
                      </div>

                      {reviewError && (
                        <p className="text-xs text-danger" role="alert">
                          {reviewError}
                        </p>
                      )}

                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={actionBusy}
                          className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                        >
                          {actionBusy ? 'Saving...' : 'Submit review'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setReviewingBookingId(null)}
                          className="rounded-lg border border-border bg-surface px-4 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-muted"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
