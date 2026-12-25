import { useEffect, useState } from 'react';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { EmptyState, LoadingState } from '../ui/StateViews';
import { adminService, formatINR } from '../../services/api';
import type { Complaint, DepositDispute } from '../../types';

export function AdminDisputesView({ navItems }: { navItems: PortalNavItem[] }) {
  const [tab, setTab] = useState<'disputes' | 'complaints'>('disputes');
  const [disputes, setDisputes] = useState<DepositDispute[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [d, c] = await Promise.all([
        adminService.getDisputes(),
        adminService.getComplaints(),
      ]);
      setDisputes(d);
      setComplaints(c);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const resolveDispute = async (
    d: DepositDispute,
    resolution: Exclude<DepositDispute['status'], 'open'>,
    label: string
  ) => {
    setBusyId(d.id);
    setFeedback(null);
    try {
      await adminService.resolveDispute(d.id, resolution);
      setFeedback(`Dispute ${d.id} resolved (${label}). Linked booking ${d.bookingId} marked completed.`);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const updateComplaint = async (c: Complaint, status: Complaint['status']) => {
    setBusyId(c.id);
    setFeedback(null);
    try {
      await adminService.updateComplaintStatus(c.id, status);
      setFeedback(`Complaint ${c.id} marked as ${status.replace('_', ' ')}.`);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PortalLayout
      portalName="Admin Portal"
      pageTitle="Complaints & deposit disputes"
      pageSubtitle="Review damage claims against held refundable deposits and resolve resident complaints fairly."
      navItems={navItems}
    >
      <div className="space-y-5">
        <div
          className="flex w-fit items-center gap-1 rounded-lg bg-surface-muted p-1"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'disputes'}
            onClick={() => setTab('disputes')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === 'disputes' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            Deposit disputes ({disputes.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'complaints'}
            onClick={() => setTab('complaints')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === 'complaints' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            Complaints ({complaints.length})
          </button>
        </div>

        {feedback && (
          <p className="rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm text-ink" role="status">
            {feedback}
          </p>
        )}

        {loading ? (
          <LoadingState rows={3} />
        ) : tab === 'disputes' ? (
          disputes.length === 0 ? (
            <EmptyState
              title="No deposit disputes"
              description="All security deposits are clear of damage claims."
            />
          ) : (
            <div className="space-y-4">
              {disputes.map((d) => (
                <article key={d.id} className="rounded-xl border border-border bg-surface p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                    <span>
                      <span className="font-mono">{d.id}</span> · {d.bookingId} · {d.createdAt}
                    </span>
                    <span
                      className={`font-medium capitalize ${
                        d.status === 'open' ? 'text-danger' : 'text-success'
                      }`}
                    >
                      {d.status.replaceAll('_', ' ')}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-base font-semibold text-ink">{d.listingTitle}</h2>
                  <p className="mt-1 text-xs text-ink-muted tabular-nums">
                    {d.customerName} (borrower) vs {d.ownerName} (owner) · Deposit{' '}
                    {formatINR(d.depositAmount)} · Claimed {formatINR(d.claimedAmount)}
                  </p>
                  <p className="mt-2 text-sm text-ink-secondary">{d.reason}</p>

                  {d.status === 'open' && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() =>
                          void resolveDispute(d, 'resolved_refund_customer', 'Full refund to borrower')
                        }
                        className="rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted disabled:opacity-50"
                      >
                        Refund full deposit
                      </button>
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() =>
                          void resolveDispute(d, 'resolved_split', 'Split 50/50')
                        }
                        className="rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted disabled:opacity-50"
                      >
                        Split 50/50
                      </button>
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() =>
                          void resolveDispute(d, 'resolved_pay_owner', `Deduct ${formatINR(d.claimedAmount)} for owner`)
                        }
                        className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
                      >
                        Approve owner claim
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )
        ) : complaints.length === 0 ? (
          <EmptyState
            title="No complaints logged"
            description="Issues submitted by borrowers or owners will appear here for review."
          />
        ) : (
          <div className="space-y-4">
            {complaints.map((c) => (
              <article key={c.id} className="rounded-xl border border-border bg-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                  <span>
                    <span className="font-mono">{c.id}</span> · {c.bookingId} · {c.createdAt}
                  </span>
                  <span
                    className={`font-medium capitalize ${
                      c.status === 'resolved'
                        ? 'text-success'
                        : c.status === 'in_review'
                          ? 'text-warning'
                          : 'text-danger'
                    }`}
                  >
                    {c.status.replace('_', ' ')}
                  </span>
                </div>
                <h2 className="mt-1.5 text-base font-semibold text-ink">{c.listingTitle}</h2>
                <p className="mt-1 text-xs text-ink-muted capitalize">
                  Raised by {c.raisedByName} against {c.againstName} · {c.category.replace('_', ' ')}
                </p>
                <p className="mt-2 text-sm text-ink-secondary">{c.description}</p>

                {c.status !== 'resolved' && (
                  <div className="mt-4 flex items-center gap-2 border-t border-border pt-4">
                    {c.status === 'open' && (
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => void updateComplaint(c, 'in_review')}
                        className="rounded-lg border border-border-strong px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted disabled:opacity-50"
                      >
                        Mark in review
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => void updateComplaint(c, 'resolved')}
                      className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
                    >
                      Mark resolved
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
