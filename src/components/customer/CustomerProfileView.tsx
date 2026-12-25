import { useEffect, useState, type FormEvent } from 'react';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { useAuth } from '../../context/AuthContext';
import { DEMO_USERS } from '../../data/mockData';
import { isValidIndianPhone } from '../../utils/validation';

export function CustomerProfileView({ navItems }: { navItems: PortalNavItem[] }) {
  const { user, updateProfile } = useAuth();
  const activeUser = user ?? DEMO_USERS[0];

  const [name, setName] = useState(activeUser.name);
  const [phone, setPhone] = useState(activeUser.phone);
  const [neighbourhood, setNeighbourhood] = useState(activeUser.neighbourhood);
  const [city, setCity] = useState(activeUser.city);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setName(activeUser.name);
    setPhone(activeUser.phone);
    setNeighbourhood(activeUser.neighbourhood);
    setCity(activeUser.city);
  }, [activeUser.id, activeUser.name, activeUser.phone, activeUser.neighbourhood, activeUser.city]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);

    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidIndianPhone(phone, false)) {
      setError('Please enter a valid 10-digit Indian mobile number (e.g. +91 98450 22104).');
      return;
    }
    if (neighbourhood.trim().length < 2) {
      setError('Please enter your neighbourhood.');
      return;
    }

    setSaving(true);
    try {
      await updateProfile({ name, phone, neighbourhood, city });
      setSavedMsg('Profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalLayout
      portalName="Customer Portal"
      pageTitle="Profile"
      pageSubtitle="Keep your contact details and locality current so neighbours can coordinate pickup or delivery easily."
      navItems={navItems}
    >
      <div className="grid items-start gap-8 lg:grid-cols-12">
        <form
          onSubmit={(e) => void handleSave(e)}
          className="space-y-4 rounded-xl border border-border bg-surface p-6 lg:col-span-7"
        >
          <h2 className="text-lg font-semibold text-ink">Personal details</h2>

          <div>
            <label htmlFor="prof-name" className="block text-sm font-medium text-ink">
              Full name
            </label>
            <input
              id="prof-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-email" className="block text-sm font-medium text-ink">
                Email address
              </label>
              <input
                id="prof-email"
                type="email"
                value={activeUser.email}
                disabled
                className="mt-1.5 w-full cursor-not-allowed rounded-lg border border-border bg-surface-muted px-3.5 py-2.5 text-sm text-ink-muted"
              />
            </div>
            <div>
              <label htmlFor="prof-phone" className="block text-sm font-medium text-ink">
                Phone number
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-area" className="block text-sm font-medium text-ink">
                Neighbourhood
              </label>
              <input
                id="prof-area"
                type="text"
                value={neighbourhood}
                onChange={(e) => setNeighbourhood(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink"
                required
              />
            </div>
            <div>
              <label htmlFor="prof-city" className="block text-sm font-medium text-ink">
                City
              </label>
              <input
                id="prof-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink"
                required
              />
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger" role="alert">
              {error}
            </p>
          )}
          {savedMsg && (
            <p className="rounded-lg border border-success/20 bg-success-soft px-3 py-2 text-xs text-success" role="status">
              {savedMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </form>

        <aside className="rounded-xl border border-border bg-surface p-6 lg:col-span-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft font-display text-base font-bold text-accent-ink">
              {activeUser.avatarInitials}
            </div>
            <div>
              <h2 className="text-base font-semibold text-ink">{activeUser.name}</h2>
              <p className="text-xs text-ink-muted">
                {activeUser.verified ? 'Verified resident' : 'Verification pending'} · Joined {activeUser.joinedAt}
              </p>
            </div>
          </div>

          <dl className="mt-6 space-y-3 border-t border-border pt-4 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-ink-secondary">Borrower rating</dt>
              <dd className="font-mono font-medium text-ink tabular-nums">
                {activeUser.rating > 0 ? `${activeUser.rating.toFixed(1)} / 5` : 'New'}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-ink-secondary">Completed reviews</dt>
              <dd className="font-mono font-medium text-ink tabular-nums">{activeUser.reviewCount}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-ink-secondary">Community circles</dt>
              <dd className="font-mono font-medium text-ink tabular-nums">
                {activeUser.communityIds.length}
              </dd>
            </div>
          </dl>
        </aside>
      </div>
    </PortalLayout>
  );
}
