import { useEffect, useState, type FormEvent } from 'react';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { LoadingState } from '../ui/StateViews';
import { useAuth } from '../../context/AuthContext';
import { adminService, calculatePricing, communityService, formatINR } from '../../services/api';
import type { CommissionConfig, SubscriptionPlan } from '../../types';

export function AdminSettingsView({ navItems }: { navItems: PortalNavItem[] }) {
  const { user } = useAuth();
  const [commission, setCommission] = useState<CommissionConfig | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);

  const [ratePercent, setRatePercent] = useState('15');
  const [note, setNote] = useState('');
  const [savingRate, setSavingRate] = useState(false);
  const [rateMsg, setRateMsg] = useState<string | null>(null);
  const [rateErr, setRateErr] = useState<string | null>(null);

  const [planFeedback, setPlanFeedback] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [c, p] = await Promise.all([
        adminService.getCommissionConfig(),
        communityService.getPlans(),
      ]);
      setCommission(c);
      setRatePercent(String(Math.round(c.defaultRate * 1000) / 10));
      setNote(c.note);
      setPlans(p);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const previewRate = Math.max(0, Math.min(40, Number(ratePercent) || 0)) / 100;
  const sample = calculatePricing(200, 1, 1000, 'pickup', 0, previewRate);

  const handleSaveCommission = async (e: FormEvent) => {
    e.preventDefault();
    setRateErr(null);
    setRateMsg(null);
    setSavingRate(true);
    try {
      const updated = await adminService.updateCommissionRate(
        Number(ratePercent),
        user?.name ?? 'Meera Krishnan',
        note
      );
      setCommission(updated);
      setRateMsg(
        `Commission updated to ${Math.round(updated.defaultRate * 1000) / 10}% for new bookings only.`
      );
    } catch (err) {
      setRateErr(err instanceof Error ? err.message : 'Unable to save commission rate.');
    } finally {
      setSavingRate(false);
    }
  };

  const handleUpdatePlanField = async (
    planId: string,
    updates: Partial<Pick<SubscriptionPlan, 'monthlyPrice' | 'memberLimit' | 'sharedItemLimit' | 'active'>>
  ) => {
    setPlanFeedback(null);
    try {
      const updated = await adminService.updateSubscriptionPlan(planId, updates);
      setPlans((prev) => prev.map((p) => (p.id === planId ? updated : p)));
      setPlanFeedback(`Saved "${updated.name}" (${formatINR(updated.monthlyPrice)}/mo).`);
    } catch (err) {
      setRateErr(err instanceof Error ? err.message : 'Could not update plan.');
    }
  };

  return (
    <PortalLayout
      portalName="Admin Portal"
      pageTitle="Commission & plan settings"
      pageSubtitle="Adjust the platform commission rate for new bookings and configure community subscription plans."
      navItems={navItems}
    >
      {loading ? (
        <LoadingState rows={3} />
      ) : (
        <div className="space-y-8">
          {/* Commission Rule */}
          <form
            onSubmit={(e) => void handleSaveCommission(e)}
            className="rounded-xl border border-border bg-surface p-6"
          >
            <div className="grid items-start gap-8 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <div>
                  <h2 className="text-lg font-semibold text-ink">
                    Commission rate for new bookings
                  </h2>
                  <p className="mt-1 text-sm text-ink-secondary">
                    Changes apply strictly to bookings created from now onward. Existing bookings keep their locked commission snapshot. Refundable deposits are never commissioned.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="comm-rate" className="block text-sm font-medium text-ink">
                      Rate on rent (%)
                    </label>
                    <input
                      id="comm-rate"
                      type="number"
                      min={0}
                      max={40}
                      step={0.5}
                      value={ratePercent}
                      onChange={(e) => setRatePercent(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 font-mono text-sm text-ink tabular-nums"
                      required
                    />
                  </div>
                  <div className="flex items-end pb-2 text-xs text-ink-muted">
                    Last updated {commission?.updatedAt} by {commission?.updatedBy}
                  </div>
                </div>

                <div>
                  <label htmlFor="comm-note" className="block text-sm font-medium text-ink">
                    Policy note
                  </label>
                  <input
                    id="comm-note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink"
                  />
                </div>

                {rateErr && (
                  <p className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger" role="alert">
                    {rateErr}
                  </p>
                )}
                {rateMsg && (
                  <p className="rounded-lg border border-success/20 bg-success-soft px-3 py-2 text-xs text-success" role="status">
                    {rateMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={savingRate}
                  className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                >
                  {savingRate ? 'Saving...' : 'Save commission rate'}
                </button>
              </div>

              <div className="rounded-xl border border-border bg-canvas p-5 lg:col-span-5">
                <p className="text-xs font-medium text-ink-muted">Live preview on ₹200 rent</p>
                <dl className="mt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-ink-secondary">Rent subtotal</dt>
                    <dd className="font-mono text-ink tabular-nums">{formatINR(sample.rentSubtotal)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-secondary">Platform commission</dt>
                    <dd className="font-mono text-ink tabular-nums">{formatINR(sample.commissionAmount)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2.5 font-semibold">
                    <dt className="text-ink">Owner payout</dt>
                    <dd className="font-mono text-accent-ink tabular-nums">{formatINR(sample.ownerPayout)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2.5 text-xs text-ink-muted">
                    <dt>Refundable deposit (0% fee)</dt>
                    <dd className="font-mono tabular-nums">{formatINR(sample.deposit)}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </form>

          {/* Subscription Plans Editor */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-ink">Community subscription plans</h2>
                <p className="text-sm text-ink-secondary">
                  Changes sync immediately to the Community Portal plans page.
                </p>
              </div>
              {planFeedback && (
                <span className="text-xs font-medium text-success" role="status">
                  {planFeedback}
                </span>
              )}
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              {plans.map((plan) => (
                <div key={plan.id} className="space-y-3 rounded-xl border border-border bg-surface p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-ink">{plan.name}</h3>
                      <p className="text-xs text-ink-muted">{plan.targetAudience}</p>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-ink-secondary">
                      <input
                        type="checkbox"
                        checked={plan.active}
                        onChange={(e) =>
                          void handleUpdatePlanField(plan.id, { active: e.target.checked })
                        }
                        className="h-4 w-4 accent-accent"
                      />
                      Active
                    </label>
                  </div>

                  <div>
                    <label
                      htmlFor={`plan-price-${plan.id}`}
                      className="block text-xs font-medium text-ink-muted"
                    >
                      Monthly price (₹)
                    </label>
                    <input
                      id={`plan-price-${plan.id}`}
                      type="number"
                      min={0}
                      step={100}
                      defaultValue={plan.monthlyPrice}
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val) && val !== plan.monthlyPrice) {
                          void handleUpdatePlanField(plan.id, { monthlyPrice: Math.round(val) });
                        }
                      }}
                      className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 font-mono text-sm text-ink tabular-nums"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor={`plan-mem-${plan.id}`}
                        className="block text-xs font-medium text-ink-muted"
                      >
                        Resident limit
                      </label>
                      <input
                        id={`plan-mem-${plan.id}`}
                        type="number"
                        min={5}
                        defaultValue={plan.memberLimit}
                        onBlur={(e) => {
                          const val = Number(e.target.value);
                          if (!Number.isNaN(val) && val !== plan.memberLimit) {
                            void handleUpdatePlanField(plan.id, { memberLimit: Math.round(val) });
                          }
                        }}
                        className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 font-mono text-sm text-ink tabular-nums"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`plan-items-${plan.id}`}
                        className="block text-xs font-medium text-ink-muted"
                      >
                        Item limit
                      </label>
                      <input
                        id={`plan-items-${plan.id}`}
                        type="number"
                        min={5}
                        defaultValue={plan.sharedItemLimit}
                        onBlur={(e) => {
                          const val = Number(e.target.value);
                          if (!Number.isNaN(val) && val !== plan.sharedItemLimit) {
                            void handleUpdatePlanField(plan.id, { sharedItemLimit: Math.round(val) });
                          }
                        }}
                        className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 font-mono text-sm text-ink tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </PortalLayout>
  );
}
