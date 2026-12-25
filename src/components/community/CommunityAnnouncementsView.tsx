import { useEffect, useState, type FormEvent } from 'react';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { EmptyState, LoadingState } from '../ui/StateViews';
import { useAuth } from '../../context/AuthContext';
import { DEMO_USERS } from '../../data/mockData';
import { communityService } from '../../services/api';
import type { Community, CommunityAnnouncement } from '../../types';

export function CommunityAnnouncementsView({
  navItems,
  community,
}: {
  navItems: PortalNavItem[];
  community: Community | null;
}) {
  const { user } = useAuth();
  const activeUser = user ?? DEMO_USERS[2];

  const [announcements, setAnnouncements] = useState<CommunityAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = async () => {
    if (!community) {
      setAnnouncements([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setAnnouncements(await communityService.getAnnouncements(community.id));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [community?.id]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!community) return;
    setError(null);
    setSuccess(null);
    setPosting(true);
    try {
      await communityService.postAnnouncement(community.id, activeUser.name, { title, body });
      setTitle('');
      setBody('');
      setSuccess('Announcement posted to residents.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post announcement.');
    } finally {
      setPosting(false);
    }
  };

  return (
    <PortalLayout
      portalName="Community Portal"
      pageTitle="Announcements"
      pageSubtitle="Share locker timings, new shared gear updates, and return reminders with society residents."
      navItems={navItems}
    >
      <div className="grid items-start gap-8 lg:grid-cols-12">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4 rounded-xl border border-border bg-surface p-6 lg:col-span-5"
        >
          <h2 className="text-lg font-semibold text-ink">Post an announcement</h2>
          <div>
            <label htmlFor="ann-title" className="block text-sm font-medium text-ink">
              Headline
            </label>
            <input
              id="ann-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Weekend return desk hours"
              className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink"
              required
            />
          </div>
          <div>
            <label htmlFor="ann-body" className="block text-sm font-medium text-ink">
              Message
            </label>
            <textarea
              id="ann-body"
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share clear instructions for all residents..."
              className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink"
              required
            />
          </div>

          {error && (
            <p className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="rounded-lg border border-success/20 bg-success-soft px-3 py-2 text-xs text-success" role="status">
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={posting || !community}
            className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
          >
            {posting ? 'Posting...' : 'Publish announcement'}
          </button>
        </form>

        <section className="lg:col-span-7">
          <h2 className="text-lg font-semibold text-ink">Noticeboard</h2>
          <div className="mt-4">
            {loading ? (
              <LoadingState rows={2} />
            ) : announcements.length === 0 ? (
              <EmptyState
                title="No announcements yet"
                description="Post your first society notice to keep residents informed about shared items."
              />
            ) : (
              <div className="divide-y divide-border rounded-xl border border-border bg-surface">
                {announcements.map((ann) => (
                  <article key={ann.id} className="p-5">
                    <p className="text-xs text-ink-muted">
                      {ann.authorName} · {ann.createdAt}
                    </p>
                    <h3 className="mt-1.5 text-base font-semibold text-ink">{ann.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">{ann.body}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </PortalLayout>
  );
}
