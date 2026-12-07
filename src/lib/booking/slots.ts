import {
  addDaysToDateString,
  formatTimeInZone,
  getZonedDateString,
  utcToZonedParts,
  zonedWallTimeToUtc,
} from "./timezone";

export interface TimeInterval {
  startsAt: string | Date;
  endsAt: string | Date;
}

export interface BarberDaySchedule {
  barberId: string;
  barberName: string;
  workingHours: {
    openTime: string; // HH:mm
    closeTime: string; // HH:mm
    breakStart: string | null;
    breakEnd: string | null;
    isClosed: boolean;
  } | null;
  timeOff: TimeInterval[];
  bookedAppointments: TimeInterval[];
}

export interface GenerateSlotsInput {
  dateStr: string; // YYYY-MM-DD in shop timezone
  totalDurationMin: number;
  slotIntervalMin: number;
  minNoticeMin: number;
  bookingWindowDays?: number | null;
  timezone: string;
  now?: Date;
  barbers: BarberDaySchedule[];
}

export interface AvailableSlot {
  startsAtUtc: string;
  endsAtUtc: string;
  label: string;
  availableBarberIds: string[];
}

export function intervalsOverlap(
  aStartMs: number,
  aEndMs: number,
  bStartMs: number,
  bEndMs: number
): boolean {
  return aStartMs < bEndMs && aEndMs > bStartMs;
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function toMs(d: string | Date): number {
  return typeof d === "string" ? new Date(d).getTime() : d.getTime();
}

/**
 * Generates bookable slots in shop timezone while storing/returning exact UTC timestamps.
 * Supports both single-barber mode (barbers.length === 1) and "Any available barber" mode.
 */
export function generateAvailableSlots(input: GenerateSlotsInput): AvailableSlot[] {
  const {
    dateStr,
    totalDurationMin,
    slotIntervalMin,
    minNoticeMin,
    bookingWindowDays,
    timezone,
    barbers,
  } = input;
  const now = input.now ?? new Date();

  if (totalDurationMin <= 0 || slotIntervalMin <= 0 || barbers.length === 0) {
    return [];
  }

  // Enforce today minimum, and optional max bookingWindowDays if configured
  const todayStr = getZonedDateString(now, timezone);
  if (dateStr < todayStr) {
    return [];
  }
  if (typeof bookingWindowDays === "number" && bookingWindowDays > 0) {
    const maxDateStr = addDaysToDateString(todayStr, bookingWindowDays);
    if (dateStr > maxDateStr) {
      return [];
    }
  }

  // Verify the requested date's day-of-week matches the barbers' schedule context
  const middayCheck = zonedWallTimeToUtc(dateStr, "12:00", timezone);
  const zonedCheck = utcToZonedParts(middayCheck, timezone);
  const normalizedDateStr = `${String(zonedCheck.year).padStart(4, "0")}-${String(
    zonedCheck.month
  ).padStart(2, "0")}-${String(zonedCheck.day).padStart(2, "0")}`;
  if (normalizedDateStr !== dateStr) {
    return [];
  }

  const minNoticeCutoffMs = now.getTime() + minNoticeMin * 60_000;
  const slotMap = new Map<
    string,
    { startsAtUtc: string; endsAtUtc: string; label: string; availableBarberIds: string[] }
  >();

  for (const barber of barbers) {
    const wh = barber.workingHours;
    if (!wh || wh.isClosed) continue;

    const openMin = parseMinutes(wh.openTime);
    const closeMin = parseMinutes(wh.closeTime);
    const breakStartMs = wh.breakStart
      ? zonedWallTimeToUtc(dateStr, wh.breakStart, timezone).getTime()
      : null;
    const breakEndMs = wh.breakEnd
      ? zonedWallTimeToUtc(dateStr, wh.breakEnd, timezone).getTime()
      : null;

    const blockedRanges = [
      ...barber.timeOff.map((t) => ({ start: toMs(t.startsAt), end: toMs(t.endsAt) })),
      ...barber.bookedAppointments.map((a) => ({
        start: toMs(a.startsAt),
        end: toMs(a.endsAt),
      })),
    ];

    for (
      let minutes = openMin;
      minutes + totalDurationMin <= closeMin;
      minutes += slotIntervalMin
    ) {
      const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
      const mm = String(minutes % 60).padStart(2, "0");
      const startDate = zonedWallTimeToUtc(dateStr, `${hh}:${mm}`, timezone);
      const startMs = startDate.getTime();
      const endMs = startMs + totalDurationMin * 60_000;

      // Minimum notice check
      if (startMs < minNoticeCutoffMs) continue;

      // Lunch break check
      if (
        breakStartMs !== null &&
        breakEndMs !== null &&
        intervalsOverlap(startMs, endMs, breakStartMs, breakEndMs)
      ) {
        continue;
      }

      // Time-off & existing appointment overlap check
      const hasConflict = blockedRanges.some((r) =>
        intervalsOverlap(startMs, endMs, r.start, r.end)
      );
      if (hasConflict) continue;

      const startsAtUtc = startDate.toISOString();
      const endsAtUtc = new Date(endMs).toISOString();
      const existing = slotMap.get(startsAtUtc);

      if (existing) {
        if (!existing.availableBarberIds.includes(barber.barberId)) {
          existing.availableBarberIds.push(barber.barberId);
        }
      } else {
        slotMap.set(startsAtUtc, {
          startsAtUtc,
          endsAtUtc,
          label: formatTimeInZone(startDate, timezone),
          availableBarberIds: [barber.barberId],
        });
      }
    }
  }

  return Array.from(slotMap.values()).sort((a, b) =>
    a.startsAtUtc.localeCompare(b.startsAtUtc)
  );
}
