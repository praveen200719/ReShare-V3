import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { EmptyState, ErrorState, LoadingState } from '../ui/StateViews';
import { adminService } from '../../services/api';
import type { User, UserRole } from '../../types';

export function AdminUsersView({ navItems }: { navItems: PortalNavItem[] }) {
  const [users, setUsers] = useState<User[]>([]);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setUsers(await adminService.getUsers());
    } catch {
      setError('Unable to load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return `${u.name} ${u.email} ${u.neighbourhood}`.toLowerCase().includes(q);
    }
    return true;
  });

  const handleVerify = async (u: User) => {
    setBusyId(u.id);
    setFeedback(null);
    setError(null);
    try {
      const updated = await adminService.toggleUserVerified(u.id);
      setFeedback(`${updated.name} marked as ${updated.verified ? 'verified' : 'unverified'}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update verification.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSuspend = async (u: User) => {
    setBusyId(u.id);
    setFeedback(null);
    setError(null);
    try {
      const updated = await adminService.toggleUserSuspended(u.id);
      setFeedback(`${updated.name} ${updated.suspended ? 'suspended' : 'reinstated'}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update account status.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PortalLayout
      portalName="Admin Portal"
      pageTitle="Manage users"
      pageSubtitle="Review resident verification and suspend or reinstate accounts across Customer, Owner, and Community roles."
      navItems={navItems}
    >
      <div className="space-y-5">
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, or locality..."
              className="w-full rounded-lg border border-border-strong bg-surface py-2 pl-9 pr-3 text-sm text-ink"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as UserRole | 'all')}
            aria-label="Filter users by role"
            className="rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink"
          >
            <option value="all">All roles</option>
            <option value="customer">Customer</option>
            <option value="owner">Owner</option>
            <option value="community">Community</option>
            <option value="admin">Admin</option>
          </select>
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
            title="No matching users"
            description="Adjust your search query or role filter."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/60 text-xs font-medium text-ink-muted">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Locality</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-canvas/50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{u.name}</p>
                      <p className="text-xs text-ink-muted">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 capitalize text-ink-secondary">{u.role}</td>
                    <td className="px-4 py-3 text-ink-secondary">{u.neighbourhood}</td>
                    <td className="px-4 py-3 text-xs font-medium">
                      <span className={u.verified ? 'text-success' : 'text-ink-muted'}>
                        {u.verified ? 'Verified' : 'Unverified'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">
                      <span className={u.suspended ? 'text-danger' : 'text-ink-secondary'}>
                        {u.suspended ? 'Suspended' : 'Active'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => void handleVerify(u)}
                          className="rounded-lg border border-border-strong px-2.5 py-1 text-xs font-medium text-ink hover:bg-surface-muted disabled:opacity-50"
                        >
                          {u.verified ? 'Unverify' : 'Verify'}
                        </button>
                        {u.role !== 'admin' && (
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() => void handleSuspend(u)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium disabled:opacity-50 ${
                              u.suspended
                                ? 'border-border-strong text-accent-ink hover:bg-accent-soft'
                                : 'border-border text-danger hover:bg-danger-soft'
                            }`}
                          >
                            {u.suspended ? 'Reinstate' : 'Suspend'}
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
