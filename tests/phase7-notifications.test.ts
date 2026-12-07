import { describe, expect, it, vi } from "vitest";
import {
  dispatchNotification,
  filterUnsentChannels,
  isWithinReminderWindow,
  resolveEnabledChannels,
} from "@/lib/notifications/dispatcher";
import { WhatsAppStubProvider } from "@/lib/notifications/providers";
import type { NotificationProvider } from "@/lib/notifications/types";

describe("Phase 7: Notification Channels, Opt-Out & Reminder Dedup", () => {
  it("respects customer channel opt-outs and keeps WhatsApp stubbed by default", () => {
    const enabled = resolveEnabledChannels({
      userId: "u1",
      email: "user@example.com",
      prefs: {
        email: false,
        in_app: true,
        push: true,
        whatsapp: true, // Even if true, global flag keeps stubbed until Phase 7 SMS/WA configured
      },
    });

    expect(enabled).toEqual(["in_app", "push"]);
  });

  it("matches 24h and 2h reminder windows cleanly and deduplicates already-sent channels", () => {
    const now = new Date("2026-12-10T10:00:00.000Z");

    // 23h50m away -> inside 24h window (23h35m..24h00m)
    const appt24 = "2026-12-11T09:50:00.000Z";
    expect(isWithinReminderWindow(appt24, 24, now)).toBe(true);
    expect(isWithinReminderWindow(appt24, 2, now)).toBe(false);

    // 1h52m away -> inside 2h window
    const appt2 = "2026-12-10T11:52:00.000Z";
    expect(isWithinReminderWindow(appt2, 2, now)).toBe(true);
    expect(isWithinReminderWindow(appt2, 24, now)).toBe(false);

    // Dedup check
    const pending = filterUnsentChannels(
      ["email", "in_app", "push"],
      [
        { reminder_type: "24h", channel: "email" },
        { reminder_type: "2h", channel: "push" },
      ],
      "24h"
    );
    expect(pending).toEqual(["in_app", "push"]);
  });

  it("dispatches through custom NotificationProvider implementations and stubs WhatsApp", async () => {
    const mockEmailSend = vi.fn().mockResolvedValue({
      channel: "email",
      delivered: true,
    });
    const mockInAppSend = vi.fn().mockResolvedValue({
      channel: "in_app",
      delivered: true,
    });

    const providers: NotificationProvider[] = [
      { channel: "email", send: mockEmailSend },
      { channel: "in_app", send: mockInAppSend },
      new WhatsAppStubProvider(),
    ];

    const results = await dispatchNotification(
      {
        userId: "u-123",
        email: "client@example.com",
        name: "Aarav",
        prefs: { email: true, in_app: true, push: false, whatsapp: false },
      },
      {
        type: "booking_confirmation",
        title: "Confirmed",
        body: "See you soon",
      },
      ["email", "in_app", "whatsapp"],
      providers
    );

    expect(mockEmailSend).toHaveBeenCalledTimes(1);
    expect(mockInAppSend).toHaveBeenCalledTimes(1);
    expect(results).toEqual([
      { channel: "email", delivered: true },
      { channel: "in_app", delivered: true },
    ]);

    const wa = new WhatsAppStubProvider();
    const waRes = await wa.send(
      { phone: "+919876543210" },
      { type: "test", title: "Hi", body: "Test" }
    );
    expect(waRes.delivered).toBe(false);
    expect(waRes.skipped).toBe(true);
  });
});
