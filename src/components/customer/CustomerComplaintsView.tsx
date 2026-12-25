import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { EmptyState, LoadingState } from '../ui/StateViews';
import { useAuth } from '../../context/AuthContext';
import { DEMO_USERS } from '../../data/mockData';
import { bookingService, complaintService } from '../../services/api';
import type { Booking, Complaint } from '../../types';

const CATEGORIES: { value: Complaint['category']; label: string }[] = [
  { value: 'item_mismatch', label: 'Item condition mismatch' },
  { value: 'damage', label: 'Accidental damage report' },
  { value: 'late_return', label: 'Handover or pickup delay' },
  { value: 'behaviour', label: 'Communication issue' },
  { value: 'other', label: 'Other issue' },
];

export function CustomerComplaintsView({ navItems }: { navItems: PortalNavItem[] }) {
  const { user } = useAuth();
  const activeUser = user ?? DEMO_USERS[0];
  const [searchParams] = useSearchParams();
  const preselectedBooking = searchParams.get('bookingId') ?? '';

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);

  const [bookingId, setBookingId] = useState(preselectedBooking);
  const [category, setCategory] = useState<Complaint['category']>('item_mismatch');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [bks, cmps] = await Promise.all([
        bookingService.getByCustomer(activeUser.id),
        complaintService.getByUser(activeUser.id),
      ]);
      setBookings(bks);
      setComplaints(cmps);
      if (!bookingId && bks.length > 0) {
        setBookingId(preselectedBooking || bks[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [activeUser.id]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const created = await complaintService.createComplaint({
        bookingId,
        raisedBy: activeUser,
        category,
        description,
      });
      setDescription('');
      setSuccess(`Complaint ${created.id} logged for review.`);
      setComplaints(await complaintService.getByUser(activeUser.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalLayout
      portalName="Customer Portal"
      pageTitle="Complaints & support"
      pageSubtitle="Raise an issue linked to a booking. Admin moderators can review and resolve complaints in the Admin Portal."
      navItems={navItems}
    >
      <div className="grid items-start gap-8 lg:grid-cols-12">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4 rounded-xl border border-border bg-surface p-6 lg:col-span-5"
        >
          <h2 className="text-lg font-semibold text-ink">Raise a complaint</h2>

          <div>
            <label htmlFor="cmp-booking" className="block text-sm font-medium text-ink">
              Booking
            </label>
            <select
              id="cmp-booking"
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
                    {b.id} · {b.listingTitle}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="cmp-category" className="block text-sm font-medium text-ink">
              Category
            </label>
            <select
              id="cmp-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as Complaint['category'])}
              className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3 py-2.5 text-sm text-ink"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cmp-desc" className="block text-sm font-medium text-ink">
              Details
            </label>
            <textarea
              id="cmp-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what happened clearly so our support team can review deposits and handover logs."
              className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-ink-muted"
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
            {submitting ? 'Submitting...' : 'Submit complaint'}
          </button>
        </form>

        <section className="lg:col-span-7">
          <h2 className="text-lg font-semibold text-ink">Submitted complaints</h2>
          <div className="mt-4">
            {loading ? (
              <LoadingState rows={2} />
            ) : complaints.length === 0 ? (
              <EmptyState
                title="No complaints filed"
                description="Everything looks smooth. Any issues you raise against bookings will appear here with status updates."
              />
            ) : (
              <div className="divide-y divide-border rounded-xl border border-border bg-surface">
                {complaints.map((cmp) => (
                  <article key={cmp.id} className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                      <span>
                        <span className="font-mono">{cmp.id}</span> · {cmp.bookingId} · {cmp.createdAt}
                      </span>
                      <span className="font-medium capitalize text-ink-secondary">
                        {cmp.status.replace('_', ' ')}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-base font-semibold text-ink">{cmp.listingTitle}</h3>
                    <p className="mt-1 text-xs text-ink-muted capitalize">
                      Category: {cmp.category.replace('_', ' ')} · With: {cmp.againstName}
                    </p>
                    <p className="mt-2 text-sm text-ink-secondary">{cmp.description}</p>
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
