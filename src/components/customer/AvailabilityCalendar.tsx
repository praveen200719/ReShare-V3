import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface AvailabilityCalendarProps {
  unavailableDates: string[];
  startDate: string | null;
  endDate: string | null;
  onSelectRange: (start: string | null, end: string | null) => void;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function toIsoDate(year: number, month: number, day: number): string {
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function AvailabilityCalendar({
  unavailableDates,
  startDate,
  endDate,
  onSelectRange,
}: AvailabilityCalendarProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const initialDate = startDate ? new Date(`${startDate}T00:00:00`) : new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [rangeError, setRangeError] = useState<string | null>(null);

  const unavailableSet = useMemo(() => new Set(unavailableDates), [unavailableDates]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const firstDayOffset = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleDayClick = (iso: string) => {
    setRangeError(null);
    if (!startDate || (startDate && endDate)) {
      if (unavailableSet.has(iso)) return;
      onSelectRange(iso, null);
      return;
    }

    if (iso <= startDate) {
      if (unavailableSet.has(iso)) return;
      onSelectRange(iso, null);
      return;
    }

    // Check that no date strictly inside [startDate, iso) is unavailable
    const cursor = new Date(`${startDate}T00:00:00`);
    const target = new Date(`${iso}T00:00:00`);
    while (cursor < target) {
      const check = cursor.toISOString().slice(0, 10);
      if (unavailableSet.has(check)) {
        setRangeError('That range includes unavailable dates. Please choose open dates.');
        return;
      }
      cursor.setDate(cursor.getDate() + 1);
    }

    onSelectRange(startDate, iso);
  };

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handlePrevMonth}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-ink-secondary hover:bg-surface-muted hover:text-ink"
          aria-label="Previous month"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <p className="text-sm font-semibold text-ink">{monthLabel}</p>
        <button
          type="button"
          onClick={handleNextMonth}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-ink-secondary hover:bg-surface-muted hover:text-ink"
          aria-label="Next month"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-ink-muted">
        {WEEKDAYS.map((day) => (
          <span key={day} className="py-1">
            {day}
          </span>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: firstDayOffset }).map((_, idx) => (
          <span key={`empty-${idx}`} aria-hidden="true" />
        ))}

        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const day = idx + 1;
          const iso = toIsoDate(viewYear, viewMonth, day);
          const isPast = iso < todayIso;
          const isBlocked = unavailableSet.has(iso);
          const isStart = iso === startDate;
          const isEnd = iso === endDate;
          const isInRange =
            Boolean(startDate && endDate && iso > startDate && iso < endDate);

          // Allow choosing a blocked day as the return morning if selecting endDate right after open days
          const canBeReturnDay =
            Boolean(startDate && !endDate && iso > startDate && !isPast);
          const disabled = isPast || (isBlocked && !canBeReturnDay);

          return (
            <button
              key={iso}
              type="button"
              disabled={disabled}
              onClick={() => handleDayClick(iso)}
              aria-label={`${iso}${isBlocked ? ' (unavailable)' : ''}${isStart ? ' (start date)' : ''}${isEnd ? ' (return date)' : ''}`}
              aria-pressed={isStart || isEnd}
              className={`h-9 rounded-lg font-mono text-xs tabular-nums transition-colors ${
                isStart || isEnd
                  ? 'bg-accent font-semibold text-white'
                  : isInRange
                    ? 'bg-accent-soft text-accent-ink'
                    : isPast
                      ? 'cursor-not-allowed text-ink-muted/40'
                      : isBlocked && !canBeReturnDay
                        ? 'cursor-not-allowed bg-surface-muted text-ink-muted line-through'
                        : 'text-ink hover:bg-surface-muted'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-ink-muted">
        <div className="flex items-center gap-3">
          <span>Selected: dark</span>
          <span aria-hidden="true">·</span>
          <span className="line-through">Unavailable</span>
        </div>
        {(startDate || endDate) && (
          <button
            type="button"
            onClick={() => {
              setRangeError(null);
              onSelectRange(null, null);
            }}
            className="font-medium text-ink-secondary underline underline-offset-2 hover:text-ink"
          >
            Clear dates
          </button>
        )}
      </div>

      {rangeError && (
        <p className="mt-2 text-xs text-danger" role="alert">
          {rangeError}
        </p>
      )}
    </div>
  );
}
