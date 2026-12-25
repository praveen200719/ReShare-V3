import { useEffect, useState } from 'react';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { EmptyState, LoadingState } from '../ui/StateViews';
import { useAuth } from '../../context/AuthContext';
import { DEMO_USERS } from '../../data/mockData';
import { bookingService, calculatePricing, formatINR } from '../../services/api';
import type { Booking } from '../../types';

export function OwnerEarningsView({ navItems }: { navItems: PortalNavItem[] }) {
  const { user } = useAuth();
  const owner = user?.role === 'owner' ? user : DEMO_USERS[1];

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [calcRent, setCalcRent] = useState(200);

  useEffect(() => {
    void bookingService
      .getByOwner(owner.id)
      .then(setBookings)
      .finally(() => setLoading(false));
  }, [owner.id]);

  const billable = bookings.filter((b) => !['cancelled', 'rejected'].includes(b.status));
  const grossRent = billable.reduce((sum, b) => sum + b.pricing.rentSubtotal, 0);
  const totalCommission = billable.reduce((sum, b) => sum + b.pricing.commissionAmount, 0);
  const netPayout = billable.reduce((sum, b) => sum + b.pricing.ownerPayout, 0);
  const heldDeposits = billable
    .filter((b) => ['requested', 'accepted', 'handed_over', 'returned', 'disputed'].includes(b.status))
    .reduce((sum, b) => sum + b.pricing.deposit, 0);

  const demoCalc = calculatePricing(Math.max(0, calcRent), 1, 1000, 'pickup', 0, 0.15);

  return (
    <PortalLayout
      portalName="Owner Portal"
      pageTitle="Earnings & commission"
      pageSubtitle="Platform commission (15%) applies strictly to rent only. Refundable security deposits are never commissioned."
      navItems={navItems}
    >
      {loading ? (
        <LoadingState rows={3} />
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-2 divide-y divide-border rounded-xl border border-border bg-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-5">
              <p className="text-xs text-ink-muted">Gross rent</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-ink tabular-nums">
                {formatINR(grossRent)}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-ink-muted">15% fee (rent only)</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-ink tabular-nums">
                −{formatINR(totalCommission)}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-ink-muted">Net owner payout</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-accent-ink tabular-nums">
                {formatINR(netPayout)}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-ink-muted">Held refundable deposits</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-ink-secondary tabular-nums">
                {formatINR(heldDeposits)}
              </p>
            </div>
          </div>

          {/* Interactive Rent-only Commission Calculator */}
          <section className="rounded-xl border border-border bg-surface p-6">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div>
                <h2 className="text-base font-semibold text-ink">Commission split estimator</h2>
                <p className="mt-1 text-sm text-ink-secondary">
                  Enter any rent amount to confirm your exact net payout (example: ₹200 rent → ₹30 commission, ₹170 owner).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="calc-rent" className="text-xs font-medium text-ink-muted">
                  Rent (₹)
                </label>
                <input
                  id="calc-rent"
                  type="number"
                  min={0}
                  step={50}
                  value={calcRent}
                  onChange={(e) => setCalcRent(Number(e.target.value) || 0)}
                  className="w-28 rounded-lg border border-border-strong bg-canvas px-3 py-2 font-mono text-sm text-ink tabular-nums"
                />
              </div>
            </div>

            <div className="mt-5 grid gap-4 border-t border-border pt-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-ink-muted">Rent subtotal</p>
                <p className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
                  {formatINR(demoCalc.rentSubtotal)}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Platform commission (15%)</p>
                <p className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
                  {formatINR(demoCalc.commissionAmount)}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Owner receives</p>
                <p className="mt-1 font-mono text-lg font-semibold text-accent-ink tabular-nums">
                  {formatINR(demoCalc.ownerPayout)}
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ink">Booking payout ledger</h2>
            <div className="mt-4">
              {billable.length === 0 ? (
                <EmptyState
                  title="No earnings yet"
                  description="Accepted and completed rentals will appear here with itemized rent, 15% commission, and owner payout."
                />
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border bg-surface">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="border-b border-border bg-surface-muted/60 text-xs font-medium text-ink-muted">
                      <tr>
                        <th className="px-4 py-3">Booking</th>
                        <th className="px-4 py-3">Item</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Rent</th>
                        <th className="px-4 py-3 text-right">Fee (15%)</th>
                        <th className="px-4 py-3 text-right">Owner payout</th>
                        <th className="px-4 py-3 text-right">Deposit (0% fee)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {billable.map((b) => (
                        <tr key={b.id} className="hover:bg-canvas/50">
                          <td className="px-4 py-3 font-mono text-xs text-ink-muted">{b.id}</td>
                          <td className="px-4 py-3 font-medium text-ink">{b.listingTitle}</td>
                          <td className="px-4 py-3 text-xs capitalize text-ink-secondary">
                            {b.status.replace('_', ' ')}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {formatINR(b.pricing.rentSubtotal)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-ink-secondary tabular-nums">
                            −{formatINR(b.pricing.commissionAmount)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-accent-ink tabular-nums">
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
              )}
            </div>
          </section>
        </div>
      )}
    </PortalLayout>
  );
}
