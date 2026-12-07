"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MOTION_SPRING } from "@/config/motion";
import { cn } from "@/lib/utils";

interface CalendarDatePickerProps {
  value: string; // YYYY-MM-DD
  minDateStr: string; // YYYY-MM-DD (today in shop timezone)
  maxDateStr?: string | null; // Optional upper bound
  onChange: (dateStr: string) => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function parseYm(dateStr: string): { year: number; month: number } {
  const [y, m] = dateStr.split("-").map(Number);
  return { year: y, month: m - 1 }; // 0-indexed month
}

export function CalendarDatePicker({
  value,
  minDateStr,
  maxDateStr = null,
  onChange,
}: CalendarDatePickerProps) {
  const initial = parseYm(value || minDateStr);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);

  const minYm = parseYm(minDateStr);
  const canGoPrev =
    viewYear > minYm.year || (viewYear === minYm.year && viewMonth > minYm.month);

  const goPrevMonth = () => {
    if (!canGoPrev) return;
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const cells = useMemo(() => {
    const firstDayDow = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();

    const result: ({ day: number; dateStr: string } | null)[] = [];
    for (let i = 0; i < firstDayDow; i++) {
      result.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
      result.push({ day, dateStr });
    }
    return result;
  }, [viewYear, viewMonth]);

  return (
    <div className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-primary)] p-4 sm:p-5">
      <div className="flex items-center justify-between pb-4">
        <button
          type="button"
          onClick={goPrevMonth}
          disabled={!canGoPrev}
          aria-label="Previous month"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-primary)] transition-colors hover:border-[var(--border-gold)] disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <p className="font-display text-xl font-semibold text-[var(--text-primary)]">
          {MONTH_NAMES[viewMonth]} {viewYear}
        </p>

        <button
          type="button"
          onClick={goNextMonth}
          aria-label="Next month"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-primary)] transition-colors hover:border-[var(--border-gold)]"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-1.5">
            {w}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1.5">
        {cells.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} aria-hidden="true" />;
          }

          const isPast = cell.dateStr < minDateStr;
          const isBeyondMax = Boolean(maxDateStr && cell.dateStr > maxDateStr);
          const disabled = isPast || isBeyondMax;
          const isSelected = cell.dateStr === value;
          const isToday = cell.dateStr === minDateStr;

          return (
            <motion.button
              key={cell.dateStr}
              type="button"
              disabled={disabled}
              whileTap={disabled ? undefined : { scale: 0.92 }}
              transition={MOTION_SPRING.tactile}
              onClick={() => onChange(cell.dateStr)}
              aria-label={cell.dateStr}
              aria-pressed={isSelected}
              className={cn(
                "flex h-10 w-full items-center justify-center rounded-xl text-xs font-semibold transition-colors",
                isSelected
                  ? "bg-[var(--accent-gold)] text-[var(--accent-contrast)] shadow-md"
                  : isToday
                  ? "border border-[var(--border-gold)] bg-[var(--bg-elevated)] text-[var(--accent-gold)]"
                  : disabled
                  ? "cursor-not-allowed text-[var(--text-muted)]/35"
                  : "bg-[var(--bg-elevated)]/60 text-[var(--text-primary)] hover:border hover:border-[var(--border-gold)] hover:text-[var(--accent-gold)]"
              )}
            >
              {cell.day}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
