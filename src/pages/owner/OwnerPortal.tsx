import { useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  IndianRupee,
  LayoutDashboard,
  Package,
} from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '../../components/layout/PortalLayout';
import { LoadingState } from '../../components/ui/StateViews';
import { OwnerListingsView } from '../../components/owner/OwnerListingsView';
import { OwnerRequestsView } from '../../components/owner/OwnerRequestsView';
import { OwnerEarningsView } from '../../components/owner/OwnerEarningsView';
import { OwnerReportsView } from '../../components/owner/OwnerReportsView';
import { useAuth } from '../../context/AuthContext';
import { DEMO_USERS } from '../../data/mockData';
import { bookingService, formatINR, listingService } from '../../services/api';
import type { Booking, Listing } from '../../types';

const NAV_ITEMS: PortalNavItem[] = [
  { to: '/owner', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/owner/listings', label: 'Listings', icon: Package },
  { to: '/owner/requests', label: 'Requests', icon: CalendarClock },
  { to: '/owner/earnings', label: 'Earnings', icon: IndianRupee },
  { to: '/owner/reports', label: 'Damage reports', icon: AlertTriangle },
];

function OwnerDashboardView() {
  const { user } = useAuth();
  const owner = user?.role === 'owner' ? user : DEMO_USERS[1];
  const [listings, setListings] = useState<Listing[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void Promise.all([
      listingService.getOwnerListings(owner.id),
      bookingService.getByOwner(owner.id),
    ])
      .then(([l, b]) => {
        setListings(l);
        setBookings(b);
      })
      .finally(() => setLoading(false));
  }, [owner.id]);

  const billable = bookings.filter((b) => !['cancelled', 'rejected'].includes(b.status));
  const netEarnings = billable.reduce((sum, b) => sum + b.pricing.ownerPayout, 0);
  const pendingCount = bookings.filter((b) => b.status === 'requested').length;
  const activeHandoverCount = bookings.filter((b) => ['accepted', 'handed_over'].includes(b.status)).length;
  const returnReviewCount = bookings.filter((b) => b.status === 'returned').length;

  return (
    <PortalLayout
      portalName="Owner Portal"
      pageTitle="Owner dashboard"
      pageSubtitle="Track incoming booking requests, manage item availability, confirm handovers, and monitor net payouts."
      navItems={NAV_ITEMS}
      action={
        <Link
          to="/owner/listings"
          className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover whitespace-nowrap"
        >
          Manage listings
        </Link>
      }
    >
      {loading ? (
        <LoadingState rows={3} />
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-2 divide-y divide-border rounded-xl border border-border bg-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-5">
              <p className="text-xs text-ink-muted">Active listings</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-ink tabular-nums">
                {listings.filter((l) => l.status === 'active').length}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-ink-muted">Pending requests</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-warning tabular-nums">
                {pendingCount}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-ink-muted">Active / awaiting return</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-ink tabular-nums">
                {activeHandoverCount + returnReviewCount}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-ink-muted">Net owner payout</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-accent-ink tabular-nums">
                {formatINR(netEarnings)}
              </p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <Link
              to="/owner/requests"
              className="group flex flex-col justify-between rounded-xl border border-border bg-surface p-5 transition-colors hover:border-accent"
            >
              <div>
                <p className="text-xs text-ink-muted">Action queue</p>
                <h2 className="mt-1 text-base font-semibold text-ink">
                  {pendingCount} request{pendingCount === 1 ? '' : 's'} to review
                </h2>
                <p className="mt-1.5 text-sm text-ink-secondary">
                  Accept or reject bookings and confirm handover or safe returns.
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-accent-ink">
                Open requests <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>

            <Link
              to="/owner/listings"
              className="group flex flex-col justify-between rounded-xl border border-border bg-surface p-5 transition-colors hover:border-accent"
            >
              <div>
                <p className="text-xs text-ink-muted">Inventory</p>
                <h2 className="mt-1 text-base font-semibold text-ink">
                  {listings.length} total listing{listings.length === 1 ? '' : 's'}
                </h2>
                <p className="mt-1.5 text-sm text-ink-secondary">
                  Add, edit, pause, delete items, or block dates you need yourself.
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-accent-ink">
                Manage inventory <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>

            <Link
              to="/owner/earnings"
              className="group flex flex-col justify-between rounded-xl border border-border bg-surface p-5 transition-colors hover:border-accent"
            >
              <div>
                <p className="text-xs text-ink-muted">Commission rule</p>
                <h2 className="mt-1 text-base font-semibold text-ink">15% on rent only</h2>
                <p className="mt-1.5 text-sm text-ink-secondary">
                  Example: ₹200 rent → ₹30 fee, ₹170 payout to you. Deposit untouched.
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-accent-ink">
                Open earnings ledger <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          </div>

          <section>
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-semibold text-ink">Recent bookings</h2>
              <Link to="/owner/requests" className="text-xs font-medium text-accent-ink underline underline-offset-2">
                View all
              </Link>
            </div>
            <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-surface">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="border-b border-border bg-surface-muted/60 text-xs font-medium text-ink-muted">
                  <tr>
                    <th className="px-4 py-3">Booking</th>
                    <th className="px-4 py-3">Item</th>
                    <th className="px-4 py-3">Borrower</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Rent</th>
                    <th className="px-4 py-3 text-right">Owner payout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {bookings.slice(0, 5).map((b) => (
                    <tr key={b.id} className="hover:bg-canvas/50">
                      <td className="px-4 py-3 font-mono text-xs text-ink-muted">{b.id}</td>
                      <td className="px-4 py-3 font-medium text-ink">{b.listingTitle}</td>
                      <td className="px-4 py-3 text-ink-secondary">{b.customerName}</td>
                      <td className="px-4 py-3 capitalize text-ink-secondary">
                        {b.status.replace('_', ' ')}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatINR(b.pricing.rentSubtotal)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-accent-ink tabular-nums">
                        {formatINR(b.pricing.ownerPayout)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </PortalLayout>
  );
}

export function OwnerPortal() {
  return (
    <Routes>
      <Route index element={<OwnerDashboardView />} />
      <Route path="listings" element={<OwnerListingsView navItems={NAV_ITEMS} />} />
      <Route path="requests" element={<OwnerRequestsView navItems={NAV_ITEMS} />} />
      <Route path="earnings" element={<OwnerEarningsView navItems={NAV_ITEMS} />} />
      <Route path="reports" element={<OwnerReportsView navItems={NAV_ITEMS} />} />
    </Routes>
  );
}
