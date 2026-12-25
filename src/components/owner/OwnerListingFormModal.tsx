import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, X } from 'lucide-react';
import { calculatePricing, formatINR } from '../../services/api';
import type { CategoryId, Listing, ListingVisibility, VisualKey } from '../../types';

const CATEGORY_OPTIONS: { id: CategoryId; label: string; visual: VisualKey }[] = [
  { id: 'power-tools', label: 'Power Tools', visual: 'drill' },
  { id: 'projectors', label: 'Projectors & AV', visual: 'projector' },
  { id: 'cameras', label: 'Cameras & Gear', visual: 'camera' },
  { id: 'cleaning', label: 'Cleaning Machines', visual: 'washer' },
  { id: 'travel', label: 'Travel & Camping', visual: 'tent' },
  { id: 'kitchen', label: 'Kitchen Appliances', visual: 'mixer' },
];

const VISUAL_PRESETS: { key: VisualKey; label: string }[] = [
  { key: 'drill', label: 'Drill' },
  { key: 'projector', label: 'Projector' },
  { key: 'camera', label: 'Camera' },
  { key: 'washer', label: 'Washer' },
  { key: 'vacuum', label: 'Vacuum' },
  { key: 'ladder', label: 'Ladder' },
  { key: 'speaker', label: 'Speaker' },
  { key: 'tent', label: 'Tent' },
  { key: 'mixer', label: 'Mixer' },
  { key: 'steam', label: 'Steamer' },
];

export interface ListingFormValues {
  title: string;
  category: CategoryId;
  description: string;
  specs: string[];
  condition: Listing['condition'];
  dailyPrice: number;
  deposit: number;
  deliveryAvailable: boolean;
  deliveryFee: number;
  visibility: ListingVisibility;
  imageUrl?: string;
  visualKey: VisualKey;
}

interface OwnerListingFormModalProps {
  initial?: Listing | null;
  onClose: () => void;
  onSubmit: (values: ListingFormValues) => Promise<void>;
}

export function OwnerListingFormModal({
  initial,
  onClose,
  onSubmit,
}: OwnerListingFormModalProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [category, setCategory] = useState<CategoryId>(initial?.category ?? 'power-tools');
  const [condition, setCondition] = useState<Listing['condition']>(initial?.condition ?? 'Like new');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [specsText, setSpecsText] = useState(initial?.specs.join('\n') ?? '');
  const [dailyPrice, setDailyPrice] = useState(String(initial?.dailyPrice ?? 200));
  const [deposit, setDeposit] = useState(String(initial?.deposit ?? 1000));
  const [deliveryAvailable, setDeliveryAvailable] = useState(initial?.deliveryAvailable ?? true);
  const [deliveryFee, setDeliveryFee] = useState(String(initial?.deliveryFee ?? 80));
  const [visibility, setVisibility] = useState<ListingVisibility>(initial?.visibility ?? 'public');
  const [visualKey, setVisualKey] = useState<VisualKey>(initial?.visualKey ?? 'drill');
  const [imageUrl, setImageUrl] = useState<string | undefined>(initial?.imageUrl);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const parsedPrice = Number(dailyPrice) || 0;
  const parsedDeposit = Number(deposit) || 0;
  const previewSplit = calculatePricing(Math.max(0, parsedPrice), 1, parsedDeposit, 'pickup', 0);

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (JPG, PNG, or WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 3) {
      setError('Please enter a title of at least 3 characters.');
      return;
    }
    if (description.trim().length < 12) {
      setError('Please add a brief description (at least 12 characters).');
      return;
    }
    if (parsedPrice <= 0) {
      setError('Daily rent must be greater than ₹0.');
      return;
    }
    if (parsedDeposit < 0) {
      setError('Refundable deposit cannot be negative.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        category,
        description: description.trim(),
        specs: specsText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
        condition,
        dailyPrice: parsedPrice,
        deposit: parsedDeposit,
        deliveryAvailable,
        deliveryFee: deliveryAvailable ? Math.max(0, Number(deliveryFee) || 0) : 0,
        visibility,
        imageUrl,
        visualKey,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save listing.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="listing-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="listing-modal-title" className="text-xl font-semibold text-ink">
              {initial ? 'Edit listing' : 'Add a new listing'}
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Set a clear daily rent and refundable deposit. Commission applies strictly to rent only.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          <div>
            <label htmlFor="lst-title" className="block text-sm font-medium text-ink">
              Item title
            </label>
            <input
              id="lst-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Bosch 13mm Impact Drill Kit"
              className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="lst-cat" className="block text-sm font-medium text-ink">
                Category
              </label>
              <select
                id="lst-cat"
                value={category}
                onChange={(e) => {
                  const next = e.target.value as CategoryId;
                  setCategory(next);
                  const found = CATEGORY_OPTIONS.find((c) => c.id === next);
                  if (found && !initial) setVisualKey(found.visual);
                }}
                className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3 py-2.5 text-sm text-ink"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="lst-cond" className="block text-sm font-medium text-ink">
                Condition
              </label>
              <select
                id="lst-cond"
                value={condition}
                onChange={(e) => setCondition(e.target.value as Listing['condition'])}
                className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3 py-2.5 text-sm text-ink"
              >
                <option value="Like new">Like new</option>
                <option value="Good">Good</option>
                <option value="Well used">Well used</option>
              </select>
            </div>
            <div>
              <label htmlFor="lst-vis" className="block text-sm font-medium text-ink">
                Visibility
              </label>
              <select
                id="lst-vis"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as ListingVisibility)}
                className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3 py-2.5 text-sm text-ink"
              >
                <option value="public">Public neighbourhood</option>
                <option value="community_only">Community only</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lst-price" className="block text-sm font-medium text-ink">
                Daily rent (₹)
              </label>
              <input
                id="lst-price"
                type="number"
                min={1}
                step={10}
                value={dailyPrice}
                onChange={(e) => setDailyPrice(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 font-mono text-sm text-ink tabular-nums"
                required
              />
            </div>
            <div>
              <label htmlFor="lst-deposit" className="block text-sm font-medium text-ink">
                Refundable deposit (₹)
              </label>
              <input
                id="lst-deposit"
                type="number"
                min={0}
                step={100}
                value={deposit}
                onChange={(e) => setDeposit(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 font-mono text-sm text-ink tabular-nums"
                required
              />
            </div>
          </div>

          {/* Live 15% rent-only commission preview */}
          <div className="rounded-xl border border-border bg-canvas px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-ink-secondary">
                1-day payout estimate (15% fee on rent only):
              </span>
              <span className="font-mono font-medium text-ink tabular-nums">
                {formatINR(previewSplit.rentSubtotal)} rent →{' '}
                {formatINR(previewSplit.commissionAmount)} fee ·{' '}
                <strong className="text-accent-ink">{formatINR(previewSplit.ownerPayout)} to you</strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-surface p-3.5">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={deliveryAvailable}
                onChange={(e) => setDeliveryAvailable(e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
              Offer local delivery
            </label>
            {deliveryAvailable && (
              <div className="flex items-center gap-2">
                <label htmlFor="lst-del-fee" className="text-xs text-ink-muted">
                  Delivery fee (₹)
                </label>
                <input
                  id="lst-del-fee"
                  type="number"
                  min={0}
                  step={10}
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(e.target.value)}
                  className="w-24 rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 font-mono text-xs text-ink tabular-nums"
                />
              </div>
            )}
          </div>

          <div>
            <label htmlFor="lst-desc" className="block text-sm font-medium text-ink">
              Description
            </label>
            <textarea
              id="lst-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what it is best suited for, power requirements, and pickup guidance."
              className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2 text-sm text-ink"
              required
            />
          </div>

          <div>
            <label htmlFor="lst-specs" className="block text-sm font-medium text-ink">
              Included accessories / specs (one per line)
            </label>
            <textarea
              id="lst-specs"
              rows={3}
              value={specsText}
              onChange={(e) => setSpecsText(e.target.value)}
              placeholder={'20V battery pack\n24-piece bit set\nCarry case'}
              className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2 text-sm text-ink"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="block text-sm font-medium text-ink">Item photo (optional)</span>
              <div className="mt-1.5 flex items-center gap-3">
                {imageUrl && (
                  <img
                    src={imageUrl}
                    alt="Listing preview"
                    className="h-14 w-16 rounded-lg border border-border object-cover"
                  />
                )}
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border-strong bg-canvas px-3 py-2 text-xs font-medium text-ink-secondary hover:border-accent hover:text-accent-ink">
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>{imageUrl ? 'Replace photo' : 'Upload photo'}</span>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="sr-only" />
                </label>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl(undefined)}
                    className="text-xs text-ink-muted underline hover:text-ink"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            <div>
              <label htmlFor="lst-visual" className="block text-sm font-medium text-ink">
                Fallback icon style
              </label>
              <select
                id="lst-visual"
                value={visualKey}
                onChange={(e) => setVisualKey(e.target.value as VisualKey)}
                className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink"
              >
                {VISUAL_PRESETS.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border-strong px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
            >
              {saving ? 'Saving...' : initial ? 'Save changes' : 'Publish listing'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
