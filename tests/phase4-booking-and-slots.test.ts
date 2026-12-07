import { describe, expect, it } from "vitest";
import {
  generateAvailableSlots,
  type BarberDaySchedule,
} from "@/lib/booking/slots";
import {
  getZonedDateString,
  zonedWallTimeToUtc,
} from "@/lib/booking/timezone";
import {
  createGuestEmailOtpChallenge,
  generateManageToken,
  isWithinModificationCutoff,
  verifyGuestEmailOtpChallenge,
} from "@/lib/booking/tokens";
import { createAtomicBooking } from "@/lib/booking/service";
import { buildGoogleCalendarUrl, buildIcsContent } from "@/lib/calendar/ics";

const BASE_SCHEDULE: BarberDaySchedule = {
  barberId: "barber-aman",
  barberName: "Aman",
  workingHours: {
    openTime: "10:00",
    closeTime: "21:00",
    breakStart: "14:00",
    breakEnd: "15:00",
    isClosed: false,
  },
  timeOff: [],
  bookedAppointments: [],
};

describe("Phase 4: Slot Generation & Edge Cases", () => {
  it("excludes lunch break, existing bookings, time off, and enforces min notice", () => {
    // 2026-12-02 10:30 IST = 05:00 UTC
    const now = zonedWallTimeToUtc("2026-12-02", "10:30", "Asia/Kolkata");
    const slots = generateAvailableSlots({
      dateStr: "2026-12-02",
      totalDurationMin: 30,
      slotIntervalMin: 15,
      minNoticeMin: 120, // earliest allowed: 12:30 IST
      bookingWindowDays: 30,
      timezone: "Asia/Kolkata",
      now,
      barbers: [
        {
          ...BASE_SCHEDULE,
          bookedAppointments: [
            {
              startsAt: zonedWallTimeToUtc("2026-12-02", "13:00", "Asia/Kolkata"),
              endsAt: zonedWallTimeToUtc("2026-12-02", "13:30", "Asia/Kolkata"),
            },
          ],
          timeOff: [
            {
              startsAt: zonedWallTimeToUtc("2026-12-02", "16:00", "Asia/Kolkata"),
              endsAt: zonedWallTimeToUtc("2026-12-02", "17:00", "Asia/Kolkata"),
            },
          ],
        },
      ],
    });

    const utcStarts = new Set(slots.map((s) => s.startsAtUtc));

    // Before min notice (12:15 IST) must be excluded; 12:30 IST included
    expect(
      utcStarts.has(
        zonedWallTimeToUtc("2026-12-02", "12:15", "Asia/Kolkata").toISOString()
      )
    ).toBe(false);
    expect(
      utcStarts.has(
        zonedWallTimeToUtc("2026-12-02", "12:30", "Asia/Kolkata").toISOString()
      )
    ).toBe(true);

    // 12:45 IST (30m -> 13:15) overlaps 13:00-13:30 booking -> excluded
    expect(
      utcStarts.has(
        zonedWallTimeToUtc("2026-12-02", "12:45", "Asia/Kolkata").toISOString()
      )
    ).toBe(false);

    // 13:45 IST (30m -> 14:15) overlaps 14:00-15:00 lunch -> excluded
    expect(
      utcStarts.has(
        zonedWallTimeToUtc("2026-12-02", "13:45", "Asia/Kolkata").toISOString()
      )
    ).toBe(false);
    expect(
      utcStarts.has(
        zonedWallTimeToUtc("2026-12-02", "15:00", "Asia/Kolkata").toISOString()
      )
    ).toBe(true);

    // 16:00-17:00 time off excluded; 20:30 IST (30m -> 21:00) included; 20:45 excluded
    expect(
      utcStarts.has(
        zonedWallTimeToUtc("2026-12-02", "16:30", "Asia/Kolkata").toISOString()
      )
    ).toBe(false);
    expect(
      utcStarts.has(
        zonedWallTimeToUtc("2026-12-02", "20:30", "Asia/Kolkata").toISOString()
      )
    ).toBe(true);
    expect(
      utcStarts.has(
        zonedWallTimeToUtc("2026-12-02", "20:45", "Asia/Kolkata").toISOString()
      )
    ).toBe(false);
  });

  it("handles 90-minute combined duration and Any Available Barber aggregation", () => {
    const now = zonedWallTimeToUtc("2026-12-03", "08:00", "Asia/Kolkata");
    const amanBusyAllMorning: BarberDaySchedule = {
      ...BASE_SCHEDULE,
      bookedAppointments: [
        {
          startsAt: zonedWallTimeToUtc("2026-12-03", "10:00", "Asia/Kolkata"),
          endsAt: zonedWallTimeToUtc("2026-12-03", "14:00", "Asia/Kolkata"),
        },
      ],
    };
    const rohanFree: BarberDaySchedule = {
      ...BASE_SCHEDULE,
      barberId: "barber-rohan",
      barberName: "Rohan",
    };

    const slots = generateAvailableSlots({
      dateStr: "2026-12-03",
      totalDurationMin: 90,
      slotIntervalMin: 15,
      minNoticeMin: 120,
      bookingWindowDays: 30,
      timezone: "Asia/Kolkata",
      now,
      barbers: [amanBusyAllMorning, rohanFree],
    });

    const slot10 = slots.find(
      (s) =>
        s.startsAtUtc ===
        zonedWallTimeToUtc("2026-12-03", "10:00", "Asia/Kolkata").toISOString()
    );
    expect(slot10?.availableBarberIds).toEqual(["barber-rohan"]);

    // 12:45 + 90m = 14:15 -> overlaps 14:00 lunch -> must not exist
    const slot1245 = slots.find(
      (s) =>
        s.startsAtUtc ===
        zonedWallTimeToUtc("2026-12-03", "12:45", "Asia/Kolkata").toISOString()
    );
    expect(slot1245).toBeUndefined();
  });

  it("shows open slots for dates beyond 30 days when bookingWindowDays is null, while respecting explicit cap", () => {
    const now = zonedWallTimeToUtc("2026-12-01", "10:00", "Asia/Kolkata");
    const openFuture = generateAvailableSlots({
      dateStr: "2027-01-15",
      totalDurationMin: 30,
      slotIntervalMin: 15,
      minNoticeMin: 120,
      bookingWindowDays: null,
      timezone: "Asia/Kolkata",
      now,
      barbers: [BASE_SCHEDULE],
    });
    expect(openFuture.length).toBeGreaterThan(0);

    const capped = generateAvailableSlots({
      dateStr: "2027-01-15",
      totalDurationMin: 30,
      slotIntervalMin: 15,
      minNoticeMin: 120,
      bookingWindowDays: 30,
      timezone: "Asia/Kolkata",
      now,
      barbers: [BASE_SCHEDULE],
    });
    expect(capped).toEqual([]);
  });
});

describe("Phase 4: Timezone & DST Accuracy", () => {
  it("converts Asia/Kolkata (+05:30) and DST transitions cleanly", () => {
    const istUtc = zonedWallTimeToUtc("2026-12-05", "10:00", "Asia/Kolkata");
    expect(istUtc.toISOString()).toBe("2026-12-05T04:30:00.000Z");
    expect(getZonedDateString(istUtc, "Asia/Kolkata")).toBe("2026-12-05");

    // US Eastern winter (EST = UTC-5) vs summer (EDT = UTC-4)
    const winterNy = zonedWallTimeToUtc("2026-01-15", "09:00", "America/New_York");
    expect(winterNy.toISOString()).toBe("2026-01-15T14:00:00.000Z");

    const summerNy = zonedWallTimeToUtc("2026-07-15", "09:00", "America/New_York");
    expect(summerNy.toISOString()).toBe("2026-07-15T13:00:00.000Z");
  });
});

describe("Phase 4: Double-Booking Race, Guest OTP, Cutoff & ICS", () => {
  it("prevents double-booking for the same barber and distributes Any Available across barbers", async () => {
    const slotUtc = zonedWallTimeToUtc("2026-12-20", "11:00", "Asia/Kolkata").toISOString();

    // Direct booking for Aman succeeds once, second concurrent attempt throws SLOT_TAKEN
    const first = await createAtomicBooking({
      customerId: null,
      guestName: "Guest One",
      guestPhone: null,
      guestEmail: "one@example.com",
      barberId: "preview-barber-aman",
      serviceIds: ["preview-svc-haircut"],
      startsAtUtc: slotUtc,
      manageTokenHash: generateManageToken().tokenHash,
    });
    expect(first.assignedBarberId).toBe("preview-barber-aman");

    await expect(
      createAtomicBooking({
        customerId: null,
        guestName: "Guest Two",
        guestPhone: null,
        guestEmail: "two@example.com",
        barberId: "preview-barber-aman",
        serviceIds: ["preview-svc-haircut"],
        startsAtUtc: slotUtc,
        manageTokenHash: generateManageToken().tokenHash,
      })
    ).rejects.toThrow("SLOT_TAKEN");

    // Any Available assigns the remaining 2 barbers (Rohan & Vikram), then fails on 4th
    const second = await createAtomicBooking({
      customerId: null,
      guestName: "Guest Three",
      guestPhone: null,
      guestEmail: "three@example.com",
      barberId: null,
      serviceIds: ["preview-svc-haircut"],
      startsAtUtc: slotUtc,
      manageTokenHash: generateManageToken().tokenHash,
    });
    const third = await createAtomicBooking({
      customerId: null,
      guestName: "Guest Four",
      guestPhone: null,
      guestEmail: "four@example.com",
      barberId: null,
      serviceIds: ["preview-svc-haircut"],
      startsAtUtc: slotUtc,
      manageTokenHash: generateManageToken().tokenHash,
    });

    expect(new Set([second.assignedBarberId, third.assignedBarberId])).toEqual(
      new Set(["preview-barber-rohan", "preview-barber-vikram"])
    );

    await expect(
      createAtomicBooking({
        customerId: null,
        guestName: "Guest Five",
        guestPhone: null,
        guestEmail: "five@example.com",
        barberId: null,
        serviceIds: ["preview-svc-haircut"],
        startsAtUtc: slotUtc,
        manageTokenHash: generateManageToken().tokenHash,
      })
    ).rejects.toThrow("SLOT_TAKEN");
  });

  it("verifies signed guest Email OTP challenges, expiry, cutoff window, and ICS output", () => {
    const t0 = 1_700_000_000_000;
    const { otpCode, challengeToken } = createGuestEmailOtpChallenge(
      "Guest@Example.com",
      60_000,
      t0
    );

    expect(
      verifyGuestEmailOtpChallenge("guest@example.com", otpCode, challengeToken, t0 + 1000)
        .valid
    ).toBe(true);
    expect(
      verifyGuestEmailOtpChallenge("guest@example.com", "000000", challengeToken, t0 + 1000)
        .valid
    ).toBe(false);
    expect(
      verifyGuestEmailOtpChallenge("guest@example.com", otpCode, challengeToken, t0 + 120_000)
        .valid
    ).toBe(false);

    const apptStart = new Date(t0 + 4 * 60 * 60_000).toISOString();
    expect(isWithinModificationCutoff(apptStart, 180, new Date(t0))).toBe(true);
    expect(
      isWithinModificationCutoff(apptStart, 180, new Date(t0 + 2 * 60 * 60_000))
    ).toBe(false);

    const ics = buildIcsContent({
      id: "appt-123",
      title: "Royal Cut Barbers — Haircut",
      description: "With Aman",
      startsAtUtc: "2026-12-20T05:30:00.000Z",
      endsAtUtc: "2026-12-20T06:00:00.000Z",
    });
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART:20261220T053000Z");
    expect(ics).toContain("DTEND:20261220T060000Z");

    const gcal = buildGoogleCalendarUrl({
      id: "appt-123",
      title: "Royal Cut Barbers — Haircut",
      description: "With Aman",
      startsAtUtc: "2026-12-20T05:30:00.000Z",
      endsAtUtc: "2026-12-20T06:00:00.000Z",
    });
    expect(gcal).toContain("https://calendar.google.com/calendar/render");
  });
});
