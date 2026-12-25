import { useEffect, useState } from 'react';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { EmptyState, LoadingState } from '../ui/StateViews';
import { communityService, formatINR } from '../../services/api';
import type { Community, SubscriptionPlan } from '../../types';

export function AdminCommunitiesView({ navItems }: { navItems: PortalNavItem[] }) {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [c, p] = await Promise.all([
        communityService.getCommunities(),
        communityService.getPlans(),
      ]);
      setCommunities(c);
      setPlans(p);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleAssignPlan = async (communityId: string, planId: string) => {
    setBusyId(communityId);
    setFeedback(null);
    try {
      const updated = await communityService.selectDemoPlan(communityId, planId);
      setFeedback(`Assigned "${updated.planName}" to ${updated.name}.`);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PortalLayout
      portalName="Admin Portal"
      pageTitle="Manage communities"
      pageSubtitle="Inspect residential sharing circles, invite codes, and assigned demo subscription plans."
      navItems={navItems}
    >
      <div className="space-y-5">
        {feedback && (
          <p className="rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm text-ink" role="status">
            {feedback}
          </p>
        )}

        {loading ? (
          <LoadingState rows={3} />
        ) : communities.length === 0 ? (
          <EmptyState
            title="No communities registered"
            description="Communities created in the Community Portal will appear here."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/60 text-xs font-medium text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Community</th>
                  <th className="px-4 py-3">Invite code</th>
                  <th className="px-4 py-3 text-right">Residents</th>
                  <th className="px-4 py-3 text-right">Shared items</th>
                  <th className="px-4 py-3">Subscription plan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {communities.map((com) => (
                  <tr key={com.id} className="hover:bg-canvas/50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{com.name}</p>
                      <p className="text-xs text-ink-muted">
                        {com.neighbourhood}, {com.city}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-secondary">
                      {com.inviteCode}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {com.memberCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {com.sharedItemCount}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={com.planId}
                        disabled={busyId === com.id}
                        aria-label={`Subscription plan for ${com.name}`}
                        onChange={(e) => void handleAssignPlan(com.id, e.target.value)}
                        className="rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-ink disabled:opacity-50"
                      >
                        {plans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.monthlyPrice === 0 ? 'Free' : `${formatINR(p.monthlyPrice)}/mo`})
                          </option>
                        ))}
                      </select>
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
