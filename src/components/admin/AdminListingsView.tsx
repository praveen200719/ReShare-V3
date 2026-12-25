import { useEffect, useState } from 'react';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { EmptyState, ErrorState, LoadingState } from '../ui/StateViews';
import { adminService, formatINR, listingService } from '../../services/api';
import type { Listing } from '../../types';

type StatusTab = 'all' | Listing['status'];

export function AdminListingsView({ navItems }: { navItems: PortalNavItem[] }) {
  const [listings, setListings] = useState<Listing[]>([]);
  const [tab, setTab] = useState<StatusTab>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setListings(await listingService.getAllListingsAdmin());
    } catch {
      setError('Unable to load listings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = listings.filter((item) => (tab === 'all' ? true : item.status === tab));

  const setStatus = async (item: Listing, status: Listing['status'], msg: string) => {
    setBusyId(item.id);
    setFeedback(null);
    setError(null);
    try {
      await adminService.setListingStatus(item.id, status);
      setFeedback(msg);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update listing.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PortalLayout
      portalName="Admin Portal"
      pageTitle="Listing moderation"
      pageSubtitle="Approve newly submitted items, pause questionable listings, or block policy violations."
      navItems={navItems}
    >
      <div className="space-y-5">
        <div
          className="flex w-fit items-center gap-1 overflow-x-auto rounded-lg bg-surface-muted p-1"
          role="tablist"
          aria-label="Filter listings by status"
        >
          {(['all', 'pending_approval', 'active', 'paused', 'blocked'] as const).map((key) => (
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
              {key.replace('_', ' ')}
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
          <LoadingState rows={4} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No listings in this status"
            description="Select another tab to review active, paused, or blocked neighbourhood gear."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/60 text-xs font-medium text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Visibility</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Daily rent</th>
                  <th className="px-4 py-3 text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-canvas/50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{item.title}</p>
                      <p className="text-xs text-ink-muted">{item.neighbourhood}</p>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">{item.ownerName}</td>
                    <td className="px-4 py-3 capitalize text-ink-secondary">
                      {item.visibility.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium capitalize">
                      <span
                        className={
                          item.status === 'active'
                            ? 'text-success'
                            : item.status === 'blocked'
                              ? 'text-danger'
                              : item.status === 'pending_approval'
                                ? 'text-warning'
                                : 'text-ink-muted'
                        }
                      >
                        {item.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatINR(item.dailyPrice)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {item.status !== 'active' && (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() =>
                              void setStatus(
                                item,
                                'active',
                                `Approved "${item.title}" for borrowing.`
                              )
                            }
                            className="rounded-lg bg-accent px-2.5 py-1 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
                          >
                            Approve
                          </button>
                        )}
                        {item.status !== 'blocked' && (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() =>
                              void setStatus(
                                item,
                                'blocked',
                                `Blocked "${item.title}" from marketplace search.`
                              )
                            }
                            className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-danger hover:bg-danger-soft disabled:opacity-50"
                          >
                            Block
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
