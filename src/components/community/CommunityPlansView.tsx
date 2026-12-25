import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { LoadingState } from '../ui/StateViews';
import { communityService, formatINR } from '../../services/api';
import type { Community, SubscriptionPlan } from '../../types';

interface Props {
  navItems: PortalNavItem[];
  community: Community | null;
  onCommunityUpdated: () => Promise<void>;
}

export function CommunityPlansView({ navItems, community, onCommunityUpdated }: Props) {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    void communityService
      .getPlans()
      .then(setPlans)
      .finally(() => setLoading(false));
  }, []);

  const handleSelectPlan = async (plan: SubscriptionPlan) => {
    if (!community) return;
    setBusyId(plan.id);
    setFeedback(null);
    try {
      await communityService.selectDemoPlan(community.id, plan.id);
      setFeedback(`Switched ${community.name} to ${plan.name} (Demo subscription — no charge made).`);
      await onCommunityUpdated();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PortalLayout
      portalName="Community Portal"
      pageTitle="Demo subscription plans"
      pageSubtitle="Clearly labelled demo billing plans for apartment circles and townships. Managed centrally from the Admin Portal."
      navItems={navItems}
    >
      <div className="space-y-6">
        {feedback && (
          <p className="rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm text-ink" role="status">
            {feedback}
          </p>
        )}

        {loading ? (
          <LoadingState rows={3} />
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            {plans.filter((p) => p.active).map((plan) => {
              const isCurrent = community?.planId === plan.id;
              return (
                <article
                  key={plan.id}
                  className={`flex flex-col rounded-xl border p-6 ${
                    isCurrent
                      ? 'border-accent bg-surface'
                      : 'border-border bg-surface'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-ink-muted">{plan.targetAudience}</p>
                      <h2 className="mt-1 text-xl font-semibold text-ink">{plan.name}</h2>
                    </div>
                    {isCurrent && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent-ink">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Active
                      </span>
                    )}
                  </div>

                  <p className="mt-4 font-mono text-2xl font-bold text-ink tabular-nums">
                    {plan.monthlyPrice === 0 ? 'Free' : `${formatINR(plan.monthlyPrice)}/mo`}
                  </p>
                  <p className="mt-1.5 text-xs text-ink-muted tabular-nums">
                    Up to {plan.memberLimit} residents · {plan.sharedItemLimit} shared items
                  </p>

                  <ul className="mt-5 flex-1 space-y-2 border-t border-border pt-4 text-sm text-ink-secondary">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <span className="text-accent" aria-hidden="true">—</span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    disabled={isCurrent || busyId === plan.id || !community}
                    onClick={() => void handleSelectPlan(plan)}
                    className={`mt-6 w-full rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors ${
                      isCurrent
                        ? 'bg-surface-muted text-ink-muted cursor-default'
                        : 'bg-accent text-white hover:bg-accent-hover disabled:opacity-60'
                    }`}
                  >
                    {isCurrent
                      ? 'Current plan'
                      : busyId === plan.id
                        ? 'Updating...'
                        : 'Switch plan (Demo)'}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
