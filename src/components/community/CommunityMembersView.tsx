import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { EmptyState, LoadingState } from '../ui/StateViews';
import { communityService } from '../../services/api';
import type { Community, CommunityMember } from '../../types';

interface Props {
  navItems: PortalNavItem[];
  community: Community | null;
  onCommunityUpdated: () => Promise<void>;
}

export function CommunityMembersView({ navItems, community, onCommunityUpdated }: Props) {
  const [members, setMembers] = useState<CommunityMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    if (!community) {
      setMembers([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setMembers(await communityService.getMembers(community.id));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [community?.id]);

  const handleCopyCode = async () => {
    if (!community) return;
    try {
      await navigator.clipboard.writeText(community.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback not critical
    }
  };

  const handleApprove = async (member: CommunityMember) => {
    setBusyId(member.id);
    setFeedback(null);
    try {
      await communityService.approveMember(member.id);
      setFeedback(`Approved ${member.name} (${member.flatNumber}).`);
      await Promise.all([load(), onCommunityUpdated()]);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (member: CommunityMember) => {
    setBusyId(member.id);
    setFeedback(null);
    try {
      await communityService.rejectMember(member.id);
      setFeedback(`Declined join request from ${member.name}.`);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const pending = members.filter((m) => m.status === 'pending');
  const approved = members.filter((m) => m.status === 'approved');

  return (
    <PortalLayout
      portalName="Community Portal"
      pageTitle="Residents & approvals"
      pageSubtitle="Share your invite code with neighbours and approve verified flat or villa requests."
      navItems={navItems}
      action={
        community && (
          <button
            type="button"
            onClick={() => void handleCopyCode()}
            className="inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:bg-surface-muted whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
            <span className="font-mono">{community.inviteCode}</span>
          </button>
        )
      }
    >
      {loading ? (
        <LoadingState rows={3} />
      ) : !community ? (
        <EmptyState
          title="No community selected"
          description="Create or join a residential community from the overview screen."
        />
      ) : (
        <div className="space-y-8">
          {feedback && (
            <p className="rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm text-ink" role="status">
              {feedback}
            </p>
          )}

          <section>
            <h2 className="text-lg font-semibold text-ink">
              Pending approval ({pending.length})
            </h2>
            <div className="mt-3">
              {pending.length === 0 ? (
                <p className="rounded-xl border border-border bg-surface p-5 text-sm text-ink-secondary">
                  No pending join requests right now. Share invite code{' '}
                  <span className="font-mono font-semibold text-ink">{community.inviteCode}</span>{' '}
                  with new neighbours.
                </p>
              ) : (
                <div className="divide-y divide-border rounded-xl border border-border bg-surface">
                  {pending.map((m) => (
                    <div
                      key={m.id}
                      className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {m.name} · <span className="font-mono">{m.flatNumber}</span>
                        </p>
                        <p className="text-xs text-ink-muted">
                          {m.phone} · Requested {m.joinedAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === m.id}
                          onClick={() => void handleApprove(m)}
                          className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === m.id}
                          onClick={() => void handleReject(m)}
                          className="rounded-lg border border-border px-3.5 py-1.5 text-xs font-medium text-danger hover:bg-danger-soft disabled:opacity-60"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ink">
              Approved residents ({approved.length})
            </h2>
            <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-surface">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead className="border-b border-border bg-surface-muted/60 text-xs font-medium text-ink-muted">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Flat / Unit</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3 text-right">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {approved.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3 font-medium text-ink">{m.name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-ink-secondary">{m.flatNumber}</td>
                      <td className="px-4 py-3 capitalize text-ink-secondary">{m.role}</td>
                      <td className="px-4 py-3 font-mono text-xs text-ink-muted">{m.phone}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-ink-muted tabular-nums">
                        {m.joinedAt}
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
