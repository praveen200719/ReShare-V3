import { useState } from 'react';
import {
  Camera,
  Drill,
  Mic,
  Projector,
  Sparkles,
  Tent,
  Utensils,
  Waves,
  Wind,
  Wrench,
} from 'lucide-react';
import type { VisualKey } from '../../types';

interface ItemVisualProps {
  src?: string;
  alt: string;
  visualKey: VisualKey;
  aspectClass?: string;
  className?: string;
}

const VISUAL_MAP: Record<VisualKey, { label: string; bg: string; icon: typeof Drill }> = {
  drill: { label: 'Power Tool', bg: 'from-slate-100 to-slate-200/70', icon: Drill },
  projector: { label: 'Home Cinema', bg: 'from-stone-100 to-slate-200/60', icon: Projector },
  camera: { label: 'Photography', bg: 'from-zinc-100 to-slate-200/70', icon: Camera },
  washer: { label: 'Exterior Clean', bg: 'from-teal-50 to-slate-200/70', icon: Waves },
  ladder: { label: 'Home Utility', bg: 'from-slate-100 to-stone-200/70', icon: Wrench },
  vacuum: { label: 'Deep Cleaning', bg: 'from-teal-50 to-slate-100', icon: Wind },
  tent: { label: 'Camping Gear', bg: 'from-emerald-50 to-stone-100', icon: Tent },
  speaker: { label: 'Event Audio', bg: 'from-slate-100 to-zinc-200/60', icon: Mic },
  mixer: { label: 'Kitchen Gear', bg: 'from-stone-100 to-zinc-100', icon: Utensils },
  trimmer: { label: 'Garden Tool', bg: 'from-emerald-50 to-slate-100', icon: Wrench },
  gimbal: { label: 'Stabilizer', bg: 'from-zinc-100 to-slate-100', icon: Camera },
  steam: { label: 'Garment Care', bg: 'from-slate-100 to-teal-50', icon: Sparkles },
};

export function ItemVisual({
  src,
  alt,
  visualKey,
  aspectClass = 'aspect-[4/3]',
  className = '',
}: ItemVisualProps) {
  const [failed, setFailed] = useState(false);
  const fallback = VISUAL_MAP[visualKey] ?? VISUAL_MAP.drill;
  const Icon = fallback.icon;

  if (src && !failed) {
    return (
      <div className={`relative w-full overflow-hidden bg-surface-muted ${aspectClass} ${className}`}>
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex w-full flex-col items-center justify-center bg-gradient-to-br ${fallback.bg} ${aspectClass} ${className}`}
      role="img"
      aria-label={alt}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-border bg-surface text-ink-secondary shadow-xs">
        <Icon className="h-6 w-6" strokeWidth={1.6} aria-hidden="true" />
      </div>
      <span className="mt-3 text-xs font-medium tracking-wide text-ink-muted">{fallback.label}</span>
    </div>
  );
}
