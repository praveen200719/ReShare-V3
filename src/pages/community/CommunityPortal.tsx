import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import {
  CalendarDays,
  CreditCard,
  Home,
  Megaphone,
  Plus,
  Share2,
  UserPlus,
  Users,
} from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '../../components/layout/PortalLayout';
import { EmptyState, LoadingState } from '../../components/ui/StateViews';
import { CommunitySharedItemsView } from '../../components/community/CommunitySharedItemsView';
import { CommunityMembersView } from '../../components/community/CommunityMembersView';
import { CommunityCalendarView } from '../../components/community/CommunityCalendarView';
import { CommunityAnnouncementsView } from '../../components/community/CommunityAnnouncementsView';
import { CommunityPlansView } from '../../components/community/CommunityPlansView';
import { useAuth } from '../../context/AuthContext';
import { DEMO_USERS } from '../../data/mockData';
import { communityService } from '../../services/api';
import { isValidInviteCode } from '../../utils/validation';
import type { Community, CommunityAnnouncement, CommunityMember } from '../../types';

const NAV_ITEMS: PortalNavItem[] = [
  { to: '/community', label: 'Overview', icon: Home, end: true },
  { to: '/community/items', label: 'Shared items', icon: Share2 },
  { to: '/community/members', label: 'Residents', icon: Users },
  { to: '/community/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/community/announcements', label: 'Announcements', icon: Megaphone },
  { to: '/community/plans', label: 'Plans', icon: CreditCard },
];

function CommunityOverviewView({
  communities,
  activeCommunity,
  onSelectCommunity,
  onRefresh,
  loading,
}: {
  communities: Community[];
  activeCommunity: Community | null;
  onSelectCommunity: (id: string) => void;
  onRefresh: () => Promise<void>;
  loading: boolean;
}) {
  const { user } = useAuth();
  const activeUser = user ?? DEMO_USERS[2];

  const [members, setMembers] = useState<CommunityMember[]>([]);
  const [announcements, setAnnouncements] = useState<CommunityAnnouncement[]>([]);
  const [panel, setPanel] = useState<'none' | 'create' | 'join'>('none');

  // Create form
  const [newName, setNewName] = useState('');
  const [newArea, setNewArea] = useState('Indiranagar');
  const [newCity, setNewCity] = useState('Bengaluru');
  const [newDesc, setNewDesc] = useState('');

  // Join form
  const [inviteCode, setInviteCode] = useState('');
  const [flatNumber, setFlatNumber] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!activeCommunity) return;
    void Promise.all([
      communityService.getMembers(activeCommunity.id),
      communityService.getAnnouncements(activeCommunity.id),
    ]).then(([m, a]) => {
      setMembers(m);
      setAnnouncements(a);
    });
  }, [activeCommunity?.id]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      const created = await communityService.createCommunity(activeUser, {
        name: newName,
        neighbourhood: newArea,
        city: newCity,
        description: newDesc,
      });
      setNewName('');
      setNewDesc('');
      setPanel('none');
      setFeedback(`Created "${created.name}". Share invite code ${created.inviteCode} with residents.`);
      await onRefresh();
      onSelectCommunity(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create community.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (!isValidInviteCode(inviteCode)) {
      setError('Invite code must match format ABC-1234 (3 letters, hyphen, 4 digits).');
      return;
    }
    setBusy(true);
    try {
      const { community } = await communityService.joinByInviteCode(
        activeUser,
        inviteCode,
        flatNumber
      );
      setInviteCode('');
      setFlatNumber('');
      setPanel('none');
      setFeedback(`Join request sent to ${community.name}. A manager will approve your flat number.`);
      await onRefresh();
      onSelectCommunity(community.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join community.');
    } finally {
      setBusy(false);
    }
  };

  const pendingCount = members.filter((m) => m.status === 'pending').length;

  return (
    <PortalLayout
      portalName="Community Portal"
      pageTitle="Community overview"
      pageSubtitle="Create a residential circle, invite neighbours by code, approve residents, and borrow items kept strictly inside the society."
      navItems={NAV_ITEMS}
      action={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setPanel(panel === 'join' ? 'none' : 'join');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-surface-muted whitespace-nowrap"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Join by code
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setPanel(panel === 'create' ? 'none' : 'create');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white hover:bg-accent-hover whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Create
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {feedback && (
          <p className="rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm text-ink" role="status">
            {feedback}
          </p>
        )}
        {error && (
          <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger" role="alert">
            {error}
          </p>
        )}

        {/* Create community form */}
        {panel === 'create' && (
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="space-y-4 rounded-xl border border-border bg-surface p-6"
          >
            <h2 className="text-lg font-semibold text-ink">Create a residential community</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="com-name" className="block text-xs font-medium text-ink">
                  Community / Society name
                </label>
                <input
                  id="com-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Lakeview Terraces"
                  className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink"
                  required
                />
              </div>
              <div>
                <label htmlFor="com-area" className="block text-xs font-medium text-ink">
                  Neighbourhood
                </label>
                <input
                  id="com-area"
                  type="text"
                  value={newArea}
                  onChange={(e) => setNewArea(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink"
                  required
                />
              </div>
              <div>
                <label htmlFor="com-city" className="block text-xs font-medium text-ink">
                  City
                </label>
                <input
                  id="com-city"
                  type="text"
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink"
                  required
                />
              </div>
            </div>
            <div>
              <label htmlFor="com-desc" className="block text-xs font-medium text-ink">
                Description &amp; sharing guidelines
              </label>
              <textarea
                id="com-desc"
                rows={2}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Describe towers/lanes covered and pickup locker details."
                className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPanel('none')}
                className="rounded-lg border border-border-strong px-4 py-2 text-xs font-medium text-ink-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
              >
                {busy ? 'Creating...' : 'Create community'}
              </button>
            </div>
          </form>
        )}

        {/* Join by invite code form */}
        {panel === 'join' && (
          <form
            onSubmit={(e) => void handleJoin(e)}
            className="space-y-4 rounded-xl border border-border bg-surface p-6"
          >
            <div>
              <h2 className="text-lg font-semibold text-ink">Join a community by invite code</h2>
              <p className="mt-1 text-xs text-ink-muted">
                Demo invite codes you can test: <span className="font-mono text-ink">GRW-4821</span> or{' '}
                <span className="font-mono text-ink">PML-9034</span>
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="join-code" className="block text-xs font-medium text-ink">
                  Invite code
                </label>
                <input
                  id="join-code"
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="PML-9034"
                  className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 font-mono text-sm uppercase text-ink"
                  required
                />
              </div>
              <div>
                <label htmlFor="join-flat" className="block text-xs font-medium text-ink">
                  Flat / Villa number
                </label>
                <input
                  id="join-flat"
                  type="text"
                  value={flatNumber}
                  onChange={(e) => setFlatNumber(e.target.value)}
                  placeholder="e.g. A-502"
                  className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm uppercase text-ink"
                  required
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPanel('none')}
                className="rounded-lg border border-border-strong px-4 py-2 text-xs font-medium text-ink-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
              >
                {busy ? 'Sending request...' : 'Request to join'}
              </button>
            </div>
          </form>
        )}

        {/* Active community selector */}
        {communities.length > 1 && (
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="active-community" className="text-xs font-medium text-ink-muted">
              Active community
            </label>
            <select
              id="active-community"
              value={activeCommunity?.id ?? ''}
              onChange={(e) => onSelectCommunity(e.target.value)}
              className="rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm font-medium text-ink"
            >
              {communities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.inviteCode})
                </option>
              ))}
            </select>
          </div>
        )}

        {loading ? (
          <LoadingState rows={3} />
        ) : !activeCommunity ? (
          <EmptyState
            title="No community selected"
            description="Create a residential circle or enter an invite code to start sharing inside your building."
          />
        ) : (
          <div className="space-y-6">
            <div className="rounded-xl border border-border bg-surface p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div>
                  <p className="text-xs text-ink-muted">
                    {activeCommunity.neighbourhood} · {activeCommunity.city} · {activeCommunity.planName}
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold text-ink">{activeCommunity.name}</h2>
                  <p className="mt-2 max-w-2xl text-sm text-ink-secondary">
                    {activeCommunity.description}
                  </p>
                </div>
                <div className="shrink-0 rounded-lg border border-border bg-canvas px-4 py-2.5 sm:text-right">
                  <p className="text-xs text-ink-muted">Invite code</p>
                  <p className="mt-0.5 font-mono text-base font-semibold text-ink">
                    {activeCommunity.inviteCode}
                  </p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-3 divide-x divide-border border-t border-border pt-4 text-sm">
                <div className="pr-4">
                  <p className="text-xs text-ink-muted">Residents</p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
                    {activeCommunity.memberCount}
                  </p>
                </div>
                <div className="px-4">
                  <p className="text-xs text-ink-muted">Shared items</p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
                    {activeCommunity.sharedItemCount}
                  </p>
                </div>
                <div className="pl-4">
                  <p className="text-xs text-ink-muted">Pending approvals</p>
                  <Link
                    to="/community/members"
                    className="mt-1 block font-mono text-xl font-semibold text-warning hover:underline tabular-nums"
                  >
                    {pendingCount}
                  </Link>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-surface p-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-ink">Recent announcements</h3>
                <Link
                  to="/community/announcements"
                  className="text-xs font-medium text-accent-ink underline underline-offset-2"
                >
                  Open board
                </Link>
              </div>
              {announcements.length === 0 ? (
                <p className="mt-3 text-sm text-ink-secondary">No announcements posted yet.</p>
              ) : (
                <div className="mt-4 divide-y divide-border">
                  {announcements.slice(0, 3).map((ann) => (
                    <article key={ann.id} className="py-3.5 first:pt-0 last:pb-0">
                      <p className="text-xs text-ink-muted">
                        {ann.authorName} · {ann.createdAt}
                      </p>
                      <h4 className="mt-1 text-sm font-semibold text-ink">{ann.title}</h4>
                      <p className="mt-1 text-sm text-ink-secondary">{ann.body}</p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </PortalLayout>
  );
}

export function CommunityPortal() {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const loadCommunities = useCallback(async () => {
    const list = await communityService.getCommunities();
    setCommunities(list);
    setSelectedId((prev) => (prev && list.some((c) => c.id === prev) ? prev : list[0]?.id ?? ''));
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadCommunities();
  }, [loadCommunities]);

  const activeCommunity = communities.find((c) => c.id === selectedId) ?? communities[0] ?? null;

  return (
    <Routes>
      <Route
        index
        element={
          <CommunityOverviewView
            communities={communities}
            activeCommunity={activeCommunity}
            onSelectCommunity={setSelectedId}
            onRefresh={loadCommunities}
            loading={loading}
          />
        }
      />
      <Route
        path="items"
        element={
          <CommunitySharedItemsView
            navItems={NAV_ITEMS}
            community={activeCommunity}
            onCommunityUpdated={loadCommunities}
          />
        }
      />
      <Route
        path="members"
        element={
          <CommunityMembersView
            navItems={NAV_ITEMS}
            community={activeCommunity}
            onCommunityUpdated={loadCommunities}
          />
        }
      />
      <Route
        path="calendar"
        element={<CommunityCalendarView navItems={NAV_ITEMS} community={activeCommunity} />}
      />
      <Route
        path="announcements"
        element={<CommunityAnnouncementsView navItems={NAV_ITEMS} community={activeCommunity} />}
      />
      <Route
        path="plans"
        element={
          <CommunityPlansView
            navItems={NAV_ITEMS}
            community={activeCommunity}
            onCommunityUpdated={loadCommunities}
          />
        }
      />
    </Routes>
  );
}
