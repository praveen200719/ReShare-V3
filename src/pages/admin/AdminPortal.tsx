import { useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import {
  BarChart3,
  Building2,
  PackageCheck,
  ReceiptText,
  Scale,
  Settings,
  Users,
} from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '../../components/layout/PortalLayout';
import { LoadingState } from '../../components/ui/StateViews';
import { AdminUsersView } from '../../components/admin/AdminUsersView';
import { AdminListingsView } from '../../components/admin/AdminListingsView';
import { AdminBookingsView } from '../../components/admin/AdminBookingsView';
import { AdminDisputesView } from '../../components/admin/AdminDisputesView';
import { AdminCommunitiesView } from '../../components/admin/AdminCommunitiesView';
import { AdminSettingsView } from '../../components/admin/AdminSettingsView';
import { adminService, formatINR } from '../../services/api';

const NAV_ITEMS: PortalNavItem[] = [
  { to: '/admin', label: 'Overview', icon: BarChart3, end: true },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/listings', label: 'Listings', icon: PackageCheck },
  { to: '/admin/bookings', label: 'Bookings', icon: ReceiptText },
  { to: '/admin/disputes', label: 'Disputes', icon: Scale },
  { to: '/admin/communities', label: 'Communities', icon: Building2 },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

function AdminOverviewView() {
  const [metrics, setMetrics] = useState<{
    totalUsers: number;
    activeListings: number;
    pendingApprovals: number;
    totalBookings: number;
    openDisputes: number;
    openComplaints: number;
    commissionRate: number;
    grossRentVolume: number;
    platformRevenue: number;
    totalDepositsHeld: number;
  } | null>(null);

  const [charts, setCharts] = useState<{
    categoryCounts: { label: string; count: number }[];
    statusCounts: { label: string; count: number }[];
    revenueByListing: { label: string; rent: number; commission: number; payout: number }[];
  } | null>(null);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void Promise.all([adminService.getOverview(), adminService.getChartData()])
      .then(([m, c]) => {
        setMetrics(m);
        setCharts(c);
      })
      .finally(() => setLoading(false));
  }, []);

  const maxRent = Math.max(1, ...(charts?.revenueByListing.map((r) => r.rent) ?? [1]));
  const maxCat = Math.max(1, ...(charts?.categoryCounts.map((c) => c.count) ?? [1]));
  const maxStatus = Math.max(1, ...(charts?.statusCounts.map((s) => s.count) ?? [1]));

  return (
    <PortalLayout
      portalName="Admin Portal"
      pageTitle="Platform overview"
      pageSubtitle="Live metrics, moderation queues, revenue breakdowns, and commission rules across ReShare."
      navItems={NAV_ITEMS}
      action={
        <Link
          to="/admin/settings"
          className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover whitespace-nowrap"
        >
          Commission settings
        </Link>
      }
    >
      {loading || !metrics || !charts ? (
        <LoadingState rows={4} />
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-2 divide-y divide-border rounded-xl border border-border bg-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <Link to="/admin/users" className="p-5 hover:bg-canvas/50">
              <p className="text-xs text-ink-muted">Total users</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-ink tabular-nums">
                {metrics.totalUsers}
              </p>
            </Link>
            <Link to="/admin/listings" className="p-5 hover:bg-canvas/50">
              <p className="text-xs text-ink-muted">Active / pending listings</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-ink tabular-nums">
                {metrics.activeListings}{' '}
                <span className="text-sm font-medium text-warning">
                  (+{metrics.pendingApprovals})
                </span>
              </p>
            </Link>
            <Link to="/admin/disputes" className="p-5 hover:bg-canvas/50">
              <p className="text-xs text-ink-muted">Open disputes / issues</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-danger tabular-nums">
                {metrics.openDisputes} / {metrics.openComplaints}
              </p>
            </Link>
            <Link to="/admin/settings" className="p-5 hover:bg-canvas/50">
              <p className="text-xs text-ink-muted">Commission rate</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-accent-ink tabular-nums">
                {Math.round(metrics.commissionRate * 1000) / 10}%
              </p>
            </Link>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-xl border border-border bg-surface p-5">
              <p className="text-xs text-ink-muted">Gross rent volume</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-ink tabular-nums">
                {formatINR(metrics.grossRentVolume)}
              </p>
              <p className="mt-1 text-xs text-ink-muted">Across {metrics.totalBookings} total bookings</p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-5">
              <p className="text-xs text-ink-muted">Platform revenue (rent only)</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-accent-ink tabular-nums">
                {formatINR(metrics.platformRevenue)}
              </p>
              <p className="mt-1 text-xs text-ink-muted">Refundable deposits excluded</p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-5">
              <p className="text-xs text-ink-muted">Deposits currently held</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-ink tabular-nums">
                {formatINR(metrics.totalDepositsHeld)}
              </p>
              <p className="mt-1 text-xs text-ink-muted">Released after return confirmation</p>
            </div>
          </div>

          {/* Rent vs Commission Chart */}
          <section className="rounded-xl border border-border bg-surface p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">
                Rent volume vs platform commission by item
              </h2>
              <div className="flex items-center gap-4 text-xs text-ink-muted">
                <span>Owner payout (teal)</span>
                <span aria-hidden="true">·</span>
                <span>Commission (slate)</span>
              </div>
            </div>
            <div className="mt-5 space-y-4">
              {charts.revenueByListing.map((row) => {
                const payoutWidth = Math.max(4, (row.payout / maxRent) * 100);
                const commWidth = Math.max(2, (row.commission / maxRent) * 100);
                return (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-4 text-xs">
                      <span className="truncate font-medium text-ink">{row.label}</span>
                      <span className="shrink-0 font-mono text-ink-secondary tabular-nums">
                        {formatINR(row.rent)} rent · {formatINR(row.commission)} fee
                      </span>
                    </div>
                    <div className="flex h-3 w-full overflow-hidden rounded-md bg-surface-muted">
                      <div
                        className="h-full bg-accent transition-all duration-300"
                        style={{ width: `${payoutWidth}%` }}
                        title={`Owner payout: ${formatINR(row.payout)}`}
                      />
                      <div
                        className="h-full bg-ink-muted/60 transition-all duration-300"
                        style={{ width: `${commWidth}%` }}
                        title={`Platform fee: ${formatINR(row.commission)}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Category & Status Charts */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-border bg-surface p-6">
              <h2 className="text-base font-semibold text-ink">Listings by category</h2>
              <div className="mt-4 space-y-3">
                {charts.categoryCounts.map((row) => (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-ink-secondary">{row.label}</span>
                      <span className="font-mono font-medium text-ink tabular-nums">{row.count}</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded bg-surface-muted">
                      <div
                        className="h-full bg-accent/85"
                        style={{ width: `${Math.max(6, (row.count / maxCat) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-border bg-surface p-6">
              <h2 className="text-base font-semibold text-ink">Bookings by status</h2>
              <div className="mt-4 space-y-3">
                {charts.statusCounts.map((row) => (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="capitalize text-ink-secondary">{row.label}</span>
                      <span className="font-mono font-medium text-ink tabular-nums">{row.count}</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded bg-surface-muted">
                      <div
                        className="h-full bg-ink/70"
                        style={{ width: `${Math.max(6, (row.count / maxStatus) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}

export function AdminPortal() {
  return (
    <Routes>
      <Route index element={<AdminOverviewView />} />
      <Route path="users" element={<AdminUsersView navItems={NAV_ITEMS} />} />
      <Route path="listings" element={<AdminListingsView navItems={NAV_ITEMS} />} />
      <Route path="bookings" element={<AdminBookingsView navItems={NAV_ITEMS} />} />
      <Route path="disputes" element={<AdminDisputesView navItems={NAV_ITEMS} />} />
      <Route path="communities" element={<AdminCommunitiesView navItems={NAV_ITEMS} />} />
      <Route path="settings" element={<AdminSettingsView navItems={NAV_ITEMS} />} />
    </Routes>
  );
}
