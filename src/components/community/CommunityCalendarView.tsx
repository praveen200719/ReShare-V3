import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { EmptyState, LoadingState } from '../ui/StateViews';
import { communityService, formatINR } from '../../services/api';
import type { Booking, Community } from '../../types';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function CommunityCalendarView({
  navItems,
  community,
}: {
  navItems: PortalNavItem[];
  community: Community | null;
}) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());

  useEffect(() => {
    if (!community) {
      setBookings([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    void communityService
      .getCommunityBookings(community.id)
      .then(setBookings)
      .finally(() => setLoading(false));
  }, [community?.id]);

  const bookingsByDay = useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const b of bookings) {
      if (['cancelled', 'rejected'].includes(b.status)) continue;
      const cur = new Date(`${b.startDate}T00:00:00`);
      const end = new Date(`${b.endDate}T00:00:00`);
      while (cur <= end) {
        const iso = cur.toISOString().slice(0, 10);
        const list = map.get(iso) ?? [];
        list.push(b);
        map.set(iso, list);
        cur.setDate(cur.getDate() + 1);
      }
    }
    return map;
  }, [bookings]);

  const monthLabel = new Date(year, month, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
  const offset = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  return (
    <PortalLayout
      portalName="Community Portal"
      pageTitle="Borrowing calendar & history"
      pageSubtitle="See when shared items are reserved across residents and review past borrowing and lending records."
      navItems={navItems}
    >
      {loading ? (
        <LoadingState rows={3} />
      ) : !community ? (
        <EmptyState
          title="No community selected"
          description="Create or join a community first to view its shared calendar."
        />
      ) : (
        <div className="space-y-8">
          <section className="rounded-xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">{monthLabel}</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-ink-secondary hover:bg-surface-muted"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Next month"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-ink-secondary hover:bg-surface-muted"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-ink-muted">
              {WEEKDAYS.map((day) => (
                <span key={day} className="py-1">
                  {day}
                </span>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1.5">
              {Array.from({ length: offset }).map((_, i) => (
                <span key={`empty-${i}`} aria-hidden="true" />
              ))}
              {Array.from({ length: totalDays }).map((_, i) => {
                const day = i + 1;
                const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const dayBookings = bookingsByDay.get(iso) ?? [];
                return (
                  <div
                    key={iso}
                    className={`min-h-[64px] rounded-lg border p-1.5 text-left ${
                      dayBookings.length > 0
                        ? 'border-accent/40 bg-accent-soft/60'
                        : 'border-border bg-canvas/40'
                    }`}
                  >
                    <p className="font-mono text-[11px] font-medium text-ink-muted tabular-nums">
                      {day}
                    </p>
                    <div className="mt-1 space-y-0.5">
                      {dayBookings.slice(0, 2).map((b) => (
                        <p
                          key={b.id}
                          className="truncate text-[10px] font-medium text-accent-ink"
                          title={`${b.listingTitle} — ${b.customerName}`}
                        >
                          {b.listingTitle}
                        </p>
                      ))}
                      {dayBookings.length > 2 && (
                        <p className="text-[10px] text-ink-muted">+{dayBookings.length - 2} more</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ink">Borrowing &amp; lending history</h2>
            <div className="mt-3">
              {bookings.length === 0 ? (
                <EmptyState
                  title="No community bookings yet"
                  description="Borrow a shared item from the Shared items tab to populate the community history."
                />
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border bg-surface">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="border-b border-border bg-surface-muted/60 text-xs font-medium text-ink-muted">
                      <tr>
                        <th className="px-4 py-3">Booking</th>
                        <th className="px-4 py-3">Item</th>
                        <th className="px-4 py-3">Borrower</th>
                        <th className="px-4 py-3">Lender</th>
                        <th className="px-4 py-3">Dates</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Rent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {bookings.map((b) => (
                        <tr key={b.id}>
                          <td className="px-4 py-3 font-mono text-xs text-ink-muted">{b.id}</td>
                          <td className="px-4 py-3 font-medium text-ink">{b.listingTitle}</td>
                          <td className="px-4 py-3 text-ink-secondary">{b.customerName}</td>
                          <td className="px-4 py-3 text-ink-secondary">{b.ownerName}</td>
                          <td className="px-4 py-3 font-mono text-xs text-ink-muted tabular-nums">
                            {b.startDate} → {b.endDate}
                          </td>
                          <td className="px-4 py-3 capitalize text-ink-secondary">
                            {b.status.replace('_', ' ')}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {formatINR(b.pricing.rentSubtotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </PortalLayout>
  );
}
