import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { EmptyState, ErrorState, LoadingState } from '../ui/StateViews';
import { useAuth } from '../../context/AuthContext';
import { DEMO_USERS } from '../../data/mockData';
import { bookingService, formatINR } from '../../services/api';
import type { Booking, BookingStatus } from '../../types';

type Tab = 'all' | 'pending' | 'active' | 'returns' | 'completed';

const STATUS_LABEL: Record<BookingStatus, string> = {
  requested: 'Pending your decision',
  accepted: 'Ready for handover',
  rejected: 'Rejected',
  handed_over: 'Out with borrower',
  returned: 'Return photos submitted',
  completed: 'Completed',
  cancelled: 'Cancelled',
  disputed: 'In deposit dispute',
};

export function OwnerRequestsView({ navItems }: { navItems: PortalNavItem[] }) {
  const { user } = useAuth();
  const owner = user?.role === 'owner' ? user : DEMO_USERS[1];

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [tab, setTab] = useState<Tab>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setBookings(await bookingService.getByOwner(owner.id));
    } catch {
      setError('Unable to load booking requests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [owner.id]);

  const filtered = bookings.filter((b) => {
    if (tab === 'pending') return b.status === 'requested';
    if (tab === 'active') return ['accepted', 'handed_over'].includes(b.status);
    if (tab === 'returns') return ['returned', 'disputed'].includes(b.status);
    if (tab === 'completed') return b.status === 'completed';
    return true;
  });

  const runAction = async (
    bookingId: string,
    fn: () => Promise<Booking>,
    message: string
  ) => {
    setBusyId(bookingId);
    setError(null);
    setFeedback(null);
    try {
      await fn();
      setFeedback(message);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PortalLayout
      portalName="Owner Portal"
      pageTitle="Booking requests"
      pageSubtitle="Accept or reject incoming requests, confirm item handovers, and approve safe returns to release deposits."
      navItems={navItems}
    >
      <div className="space-y-6">
        <div
          className="flex w-fit items-center gap-1 overflow-x-auto rounded-lg bg-surface-muted p-1"
          role="tablist"
          aria-label="Filter owner booking requests"
        >
          {(['all', 'pending', 'active', 'returns', 'completed'] as const).map((key) => (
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
          <p className="rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm text-ink" role="status">
            {feedback}
          </p>
        )}
        {error && <ErrorState message={error} onRetry={() => void load()} />}

        {loading ? (
          <LoadingState rows={3} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No bookings in this tab"
            description="When neighbours request your listed items, you can review dates and approve handovers right here."
          />
        ) : (
          <div className="space-y-4">
            {filtered.map((booking) => (
              <article
                key={booking.id}
                className="rounded-xl border border-border bg-surface p-5"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                      <span className="font-mono">{booking.id}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-ink-secondary">
                        {STATUS_LABEL[booking.status]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{booking.deliveryMethod}</span>
                    </div>
                    <h2 className="mt-1.5 text-lg font-semibold text-ink">
                      {booking.listingTitle}
                    </h2>
                    <p className="mt-1 text-sm text-ink-secondary tabular-nums">
                      Borrower: <strong>{booking.customerName}</strong> · {booking.startDate} to {booking.endDate} ({booking.pricing.days} day{booking.pricing.days > 1 ? 's' : ''})
                    </p>
                  </div>

                  <div className="shrink-0 text-left sm:text-right">
                    <p className="font-mono text-lg font-semibold text-accent-ink tabular-nums">
                      {formatINR(booking.pricing.ownerPayout)}
                    </p>
                    <p className="text-xs text-ink-muted tabular-nums">
                      Rent {formatINR(booking.pricing.rentSubtotal)} − {formatINR(booking.pricing.commissionAmount)} fee
                    </p>
                    <p className="text-xs text-ink-muted tabular-nums">
                      Deposit held: {formatINR(booking.pricing.deposit)}
                    </p>
                  </div>
                </div>

                {booking.returnPhotos && booking.returnPhotos.length > 0 && (
                  <div className="mt-4 border-t border-border pt-4">
                    <p className="text-xs font-medium text-ink-muted">
                      Borrower return photos ({booking.returnPhotos.length})
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {booking.returnPhotos.map((src, idx) => (
                        <img
                          key={idx}
                          src={src}
                          alt={`Borrower return photo ${idx + 1}`}
                          className="h-16 w-20 rounded-lg border border-border object-cover"
                        />
                      ))}
                    </div>
                    {booking.returnNotes && (
                      <p className="mt-2 text-xs text-ink-secondary">
                        Borrower note: {booking.returnNotes}
                      </p>
                    )}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-border pt-4">
                  {booking.status === 'requested' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === booking.id}
                        onClick={() =>
                          void runAction(
                            booking.id,
                            () => bookingService.acceptBooking(booking.id, owner.id),
                            `Accepted booking ${booking.id}. Coordinate handover on ${booking.startDate}.`
                          )
                        }
                        className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                      >
                        Accept request
                      </button>
                      <button
                        type="button"
                        disabled={busyId === booking.id}
                        onClick={() =>
                          void runAction(
                            booking.id,
                            () => bookingService.rejectBooking(booking.id, owner.id),
                            `Rejected booking ${booking.id}. Demo refund recorded.`
                          )
                        }
                        className="rounded-lg border border-border px-4 py-2 text-xs font-medium text-danger hover:bg-danger-soft disabled:opacity-60"
                      >
                        Reject
                      </button>
                    </>
                  )}

                  {booking.status === 'accepted' && (
                    <button
                      type="button"
                      disabled={busyId === booking.id}
                      onClick={() =>
                        void runAction(
                          booking.id,
                          () => bookingService.confirmHandover(booking.id, owner.id),
                          `Handover confirmed for ${booking.id}.`
                        )
                      }
                      className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                    >
                      Confirm handover
                    </button>
                  )}

                  {['handed_over', 'returned'].includes(booking.status) && (
                    <button
                      type="button"
                      disabled={busyId === booking.id}
                      onClick={() =>
                        void runAction(
                          booking.id,
                          () => bookingService.confirmReturnComplete(booking.id, owner.id),
                          `Return confirmed for ${booking.id}. Security deposit released and payout logged.`
                        )
                      }
                      className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                    >
                      Confirm safe return
                    </button>
                  )}

                  {['handed_over', 'returned', 'completed'].includes(booking.status) && (
                    <Link
                      to={`/owner/reports?bookingId=${encodeURIComponent(booking.id)}`}
                      className="rounded-lg border border-border px-3.5 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink"
                    >
                      Report damage / late
                    </Link>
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
