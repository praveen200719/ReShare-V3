import { useEffect, useState } from 'react';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { EmptyState, LoadingState } from '../ui/StateViews';
import { bookingService, formatINR } from '../../services/api';
import type { Booking } from '../../types';

export function AdminBookingsView({ navItems }: { navItems: PortalNavItem[] }) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void bookingService
      .getAll()
      .then((rows) =>
        setBookings(
          [...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
        )
      )
      .finally(() => setLoading(false));
  }, []);

  const paidTotal = bookings
    .filter((b) => b.paymentStatus === 'demo_paid')
    .reduce((sum, b) => sum + b.pricing.totalPayable, 0);
  const refundedTotal = bookings
    .filter((b) => b.paymentStatus === 'demo_refunded')
    .reduce((sum, b) => sum + b.pricing.totalPayable, 0);
  const commissionTotal = bookings
    .filter((b) => !['cancelled', 'rejected'].includes(b.status))
    .reduce((sum, b) => sum + b.pricing.commissionAmount, 0);

  return (
    <PortalLayout
      portalName="Admin Portal"
      pageTitle="Bookings & demo payments"
      pageSubtitle="Audit every rental, demo payment reference, rent-only commission earned, and refundable deposit held."
      navItems={navItems}
    >
      {loading ? (
        <LoadingState rows={4} />
      ) : bookings.length === 0 ? (
        <EmptyState
          title="No bookings recorded"
          description="Bookings created in Customer or Community portals will appear in this audit ledger."
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 divide-y divide-border rounded-xl border border-border bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="p-5">
              <p className="text-xs text-ink-muted">Demo payments collected</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-ink tabular-nums">
                {formatINR(paidTotal)}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-ink-muted">Platform commission (rent only)</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-accent-ink tabular-nums">
                {formatINR(commissionTotal)}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-ink-muted">Demo refunds issued</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-ink-secondary tabular-nums">
                {formatINR(refundedTotal)}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/60 text-xs font-medium text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Booking / Ref</th>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Borrower → Owner</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Rent</th>
                  <th className="px-4 py-3 text-right">Fee</th>
                  <th className="px-4 py-3 text-right">Owner</th>
                  <th className="px-4 py-3 text-right">Deposit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-canvas/50">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-medium text-ink">{b.id}</p>
                      <p className="font-mono text-[11px] text-ink-muted">
                        {b.paymentReference ?? '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-medium text-ink">{b.listingTitle}</td>
                    <td className="px-4 py-3 text-xs text-ink-secondary">
                      {b.customerName} → {b.ownerName}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-medium capitalize text-ink-secondary">
                        {b.status.replace('_', ' ')}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        {b.paymentStatus.replace('_', ' ')}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatINR(b.pricing.rentSubtotal)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-ink-secondary tabular-nums">
                      {formatINR(b.pricing.commissionAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-accent-ink tabular-nums">
                      {formatINR(b.pricing.ownerPayout)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-ink-muted tabular-nums">
                      {formatINR(b.pricing.deposit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
