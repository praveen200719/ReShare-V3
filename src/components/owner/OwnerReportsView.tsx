import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { EmptyState, LoadingState } from '../ui/StateViews';
import { useAuth } from '../../context/AuthContext';
import { DEMO_USERS } from '../../data/mockData';
import { bookingService, disputeService, formatINR } from '../../services/api';
import type { Booking, DepositDispute } from '../../types';

export function OwnerReportsView({ navItems }: { navItems: PortalNavItem[] }) {
  const { user } = useAuth();
  const owner = user?.role === 'owner' ? user : DEMO_USERS[1];
  const [searchParams] = useSearchParams();
  const preselectId = searchParams.get('bookingId') ?? '';

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [disputes, setDisputes] = useState<DepositDispute[]>([]);
  const [loading, setLoading] = useState(true);

  const [bookingId, setBookingId] = useState(preselectId);
  const [reportType, setReportType] = useState<'damage' | 'late_return'>('damage');
  const [claimedAmount, setClaimedAmount] = useState('0');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [bks, dsps] = await Promise.all([
        bookingService.getByOwner(owner.id),
        disputeService.getByOwner(owner.name),
      ]);
      setBookings(bks);
      setDisputes(dsps);
      if (!bookingId && bks.length > 0) {
        setBookingId(preselectId || bks[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [owner.id, owner.name]);

  const selectedBooking = bookings.find((b) => b.id === bookingId);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const { complaint, dispute } = await disputeService.createReport({
        bookingId,
        owner,
        reportType,
        claimedAmount: Number(claimedAmount) || 0,
        reason,
      });
      setReason('');
      setClaimedAmount('0');
      setSuccess(
        dispute
          ? `Filed ${complaint.id} and opened deposit dispute ${dispute.id} (${formatINR(dispute.claimedAmount)} claimed).`
          : `Filed report ${complaint.id} for review.`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalLayout
      portalName="Owner Portal"
      pageTitle="Damage & late reports"
      pageSubtitle="Log missing accessories, accidental damage, or overdue returns. Deposit claims are reviewed by Admin before release."
      navItems={navItems}
    >
      <div className="grid items-start gap-8 lg:grid-cols-12">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4 rounded-xl border border-border bg-surface p-6 lg:col-span-5"
        >
          <h2 className="text-lg font-semibold text-ink">File a report</h2>

          <div>
            <label htmlFor="rep-booking" className="block text-sm font-medium text-ink">
              Booking
            </label>
            <select
              id="rep-booking"
              value={bookingId}
              onChange={(e) => setBookingId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3 py-2.5 text-sm text-ink"
              required
            >
              {bookings.length === 0 ? (
                <option value="">No bookings available</option>
              ) : (
                bookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.id} · {b.listingTitle} ({b.customerName})
                  </option>
                ))
              )}
            </select>
            {selectedBooking && (
              <p className="mt-1 text-xs text-ink-muted tabular-nums">
                Held security deposit: {formatINR(selectedBooking.pricing.deposit)}
              </p>
            )}
          </div>

          <div>
            <span className="block text-sm font-medium text-ink">Report type</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setReportType('damage')}
                className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                  reportType === 'damage'
                    ? 'border-accent bg-accent-soft text-accent-ink'
                    : 'border-border bg-surface text-ink-secondary hover:bg-surface-muted'
                }`}
              >
                Damage / missing part
              </button>
              <button
                type="button"
                onClick={() => setReportType('late_return')}
                className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                  reportType === 'late_return'
                    ? 'border-accent bg-accent-soft text-accent-ink'
                    : 'border-border bg-surface text-ink-secondary hover:bg-surface-muted'
                }`}
              >
                Late return
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="rep-claim" className="block text-sm font-medium text-ink">
              Claim against deposit (₹)
            </label>
            <input
              id="rep-claim"
              type="number"
              min={0}
              max={selectedBooking?.pricing.deposit ?? 0}
              step={50}
              value={claimedAmount}
              onChange={(e) => setClaimedAmount(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 font-mono text-sm text-ink tabular-nums"
            />
            <p className="mt-1 text-xs text-ink-muted">
              Enter ₹0 to log an advisory note without pausing the deposit refund.
            </p>
          </div>

          <div>
            <label htmlFor="rep-reason" className="block text-sm font-medium text-ink">
              Description
            </label>
            <textarea
              id="rep-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Detail the damage, repair estimate, or number of overdue hours."
              className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2 text-sm text-ink"
              required
            />
          </div>

          {error && (
            <p className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="rounded-lg border border-success/20 bg-success-soft px-3 py-2 text-xs text-success" role="status">
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || bookings.length === 0}
            className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
          >
            {submitting ? 'Submitting...' : 'Submit report'}
          </button>
        </form>

        <section className="lg:col-span-7">
          <h2 className="text-lg font-semibold text-ink">Deposit disputes</h2>
          <div className="mt-4">
            {loading ? (
              <LoadingState rows={2} />
            ) : disputes.length === 0 ? (
              <EmptyState
                title="No deposit disputes"
                description="All returned items are in good standing. Any claims filed against borrower deposits will appear here."
              />
            ) : (
              <div className="divide-y divide-border rounded-xl border border-border bg-surface">
                {disputes.map((d) => (
                  <article key={d.id} className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                      <span>
                        <span className="font-mono">{d.id}</span> · {d.bookingId} · {d.createdAt}
                      </span>
                      <span className="font-medium capitalize text-danger">
                        {d.status.replaceAll('_', ' ')}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-base font-semibold text-ink">{d.listingTitle}</h3>
                    <p className="mt-1 text-xs text-ink-muted tabular-nums">
                      Borrower: {d.customerName} · Claimed {formatINR(d.claimedAmount)} of {formatINR(d.depositAmount)} deposit
                    </p>
                    <p className="mt-2 text-sm text-ink-secondary">{d.reason}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </PortalLayout>
  );
}
