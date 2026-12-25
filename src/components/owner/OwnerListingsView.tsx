import { useEffect, useState } from 'react';
import { CalendarOff, Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '../layout/PortalLayout';
import { ItemVisual } from '../ui/ItemVisual';
import { EmptyState, ErrorState, LoadingState } from '../ui/StateViews';
import { OwnerListingFormModal, type ListingFormValues } from './OwnerListingFormModal';
import { useAuth } from '../../context/AuthContext';
import { DEMO_USERS } from '../../data/mockData';
import { formatINR, listingService } from '../../services/api';
import type { Listing } from '../../types';

const STATUS_TEXT: Record<Listing['status'], string> = {
  active: 'text-success',
  paused: 'text-warning',
  pending_approval: 'text-ink-muted',
  blocked: 'text-danger',
};

function getNextThirtyDays(): string[] {
  const days: string[] = [];
  const start = new Date();
  for (let i = 0; i < 28; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

export function OwnerListingsView({ navItems }: { navItems: PortalNavItem[] }) {
  const { user } = useAuth();
  const owner = user?.role === 'owner' ? user : DEMO_USERS[1];

  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Listing | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [availabilityId, setAvailabilityId] = useState<string | null>(null);
  const [draftBlocked, setDraftBlocked] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setListings(await listingService.getOwnerListings(owner.id));
    } catch {
      setError('Could not load your listings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [owner.id]);

  const handleSaveForm = async (values: ListingFormValues) => {
    if (editing) {
      await listingService.updateListing(editing.id, owner.id, values);
      setFeedback(`Updated "${values.title}".`);
    } else {
      await listingService.createListing(owner, values);
      setFeedback(`Published "${values.title}".`);
    }
    setEditing(null);
    await load();
  };

  const handleTogglePause = async (item: Listing) => {
    setBusyId(item.id);
    setError(null);
    setFeedback(null);
    try {
      const updated = await listingService.toggleListingStatus(item.id, owner.id);
      setFeedback(
        updated.status === 'paused'
          ? `"${updated.title}" paused and hidden from search.`
          : `"${updated.title}" is active again.`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update listing status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: Listing) => {
    setBusyId(item.id);
    setError(null);
    setFeedback(null);
    try {
      await listingService.deleteListing(item.id, owner.id);
      setDeletingId(null);
      setFeedback(`Deleted "${item.title}".`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete listing.');
    } finally {
      setBusyId(null);
    }
  };

  const openAvailability = (item: Listing) => {
    if (availabilityId === item.id) {
      setAvailabilityId(null);
      return;
    }
    setAvailabilityId(item.id);
    setDeletingId(null);
    setDraftBlocked(new Set(item.blockedDates));
  };

  const toggleDate = (iso: string) => {
    setDraftBlocked((prev) => {
      const next = new Set(prev);
      if (next.has(iso)) next.delete(iso);
      else next.add(iso);
      return next;
    });
  };

  const saveAvailability = async (item: Listing) => {
    setBusyId(item.id);
    setFeedback(null);
    try {
      await listingService.updateBlockedDates(item.id, owner.id, Array.from(draftBlocked));
      setAvailabilityId(null);
      setFeedback(`Saved blocked dates for "${item.title}".`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save availability.');
    } finally {
      setBusyId(null);
    }
  };

  const nextDays = getNextThirtyDays();

  return (
    <PortalLayout
      portalName="Owner Portal"
      pageTitle="Manage listings"
      pageSubtitle="Add new gear, adjust daily rates or deposits, pause idle items, and block personal-use dates."
      navItems={navItems}
      action={
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setShowModal(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add listing
        </button>
      }
    >
      <div className="space-y-5">
        {feedback && (
          <p className="rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm text-ink" role="status">
            {feedback}
          </p>
        )}
        {error && <ErrorState message={error} onRetry={() => void load()} />}

        {loading ? (
          <LoadingState rows={3} label="Loading your listings" />
        ) : listings.length === 0 ? (
          <EmptyState
            title="No listings yet"
            description="List a rarely used drill, projector, camera, or cleaning machine to start earning from neighbours."
            actionLabel="Add your first listing"
            onAction={() => {
              setEditing(null);
              setShowModal(true);
            }}
          />
        ) : (
          <div className="space-y-4">
            {listings.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-border bg-surface p-4 sm:p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  <div className="w-full shrink-0 overflow-hidden rounded-lg border border-border sm:w-36">
                    <ItemVisual
                      src={item.imageUrl}
                      alt={item.title}
                      visualKey={item.visualKey}
                      aspectClass="aspect-[4/3]"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                      <span className={`font-medium capitalize ${STATUS_TEXT[item.status]}`}>
                        {item.status.replace('_', ' ')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{item.visibility.replace('_', ' ')}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.condition}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{item.blockedDates.length} blocked dates</span>
                    </div>

                    <h2 className="mt-1 text-lg font-semibold text-ink">{item.title}</h2>
                    <p className="mt-1 line-clamp-2 text-sm text-ink-secondary">{item.description}</p>

                    <div className="mt-3 flex flex-wrap items-baseline gap-4 text-sm">
                      <span className="font-mono font-semibold text-ink tabular-nums">
                        {formatINR(item.dailyPrice)}/day
                      </span>
                      <span className="text-xs text-ink-muted tabular-nums">
                        Deposit {formatINR(item.deposit)}
                      </span>
                      <span className="text-xs text-ink-muted">
                        {item.deliveryAvailable ? `Delivery ${formatINR(item.deliveryFee)}` : 'Pickup only'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(item);
                      setShowModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => openAvailability(item)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted"
                  >
                    <CalendarOff className="h-3.5 w-3.5" aria-hidden="true" />
                    Availability
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item.id || item.status === 'blocked'}
                    onClick={() => void handleTogglePause(item)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary hover:bg-surface-muted disabled:opacity-50"
                  >
                    {item.status === 'active' ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        Resume
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingId(deletingId === item.id ? null : item.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-danger hover:bg-danger-soft"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>

                {/* Inline delete confirmation */}
                {deletingId === item.id && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/20 bg-danger-soft p-4">
                    <p className="text-sm text-ink">
                      Delete <strong>{item.title}</strong> permanently?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleDelete(item)}
                        className="rounded-lg bg-danger px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingId(null)}
                        className="rounded-lg border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-secondary"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline availability blocker */}
                {availabilityId === item.id && (
                  <div className="mt-4 rounded-xl border border-border bg-canvas p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-ink">Block unavailable dates</p>
                        <p className="text-xs text-ink-secondary">
                          Tap any date over the next 4 weeks to mark it unavailable for borrowers.
                        </p>
                      </div>
                      <span className="font-mono text-xs text-ink-muted tabular-nums">
                        {draftBlocked.size} selected
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-7">
                      {nextDays.map((iso) => {
                        const isBlocked = draftBlocked.has(iso);
                        const label = new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        });
                        return (
                          <button
                            key={iso}
                            type="button"
                            onClick={() => toggleDate(iso)}
                            aria-pressed={isBlocked}
                            className={`rounded-lg border px-2 py-2 font-mono text-[11px] tabular-nums transition-colors ${
                              isBlocked
                                ? 'border-ink bg-ink text-white line-through'
                                : 'border-border bg-surface text-ink-secondary hover:border-accent hover:text-ink'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void saveAvailability(item)}
                        className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                      >
                        Save availability
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvailabilityId(null)}
                        className="rounded-lg border border-border bg-surface px-4 py-2 text-xs font-medium text-ink-secondary"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <OwnerListingFormModal
          initial={editing}
          onClose={() => {
            setShowModal(false);
            setEditing(null);
          }}
          onSubmit={handleSaveForm}
        />
      )}
    </PortalLayout>
  );
}
