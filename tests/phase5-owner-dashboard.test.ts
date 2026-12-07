import { describe, expect, it } from "vitest";
import {
  customerNoteSchema,
  resolvePointsAwardOnComplete,
  serviceUpsertSchema,
  shopSettingsUpdateSchema,
  walkInBookingSchema,
} from "@/lib/validation/admin";

describe("Phase 5: Owner Points Confirmation & Admin Validation", () => {
  it("holds points for owner confirmation when auto_award_points is false", () => {
    const held = resolvePointsAwardOnComplete({
      autoAwardPoints: false,
      hasCustomerAccount: true,
      pointsSuggested: 40,
    });
    expect(held).toEqual({ awardNow: false, pointsToAward: 0 });

    const confirmedByOwner = resolvePointsAwardOnComplete({
      autoAwardPoints: false,
      hasCustomerAccount: true,
      pointsSuggested: 40,
      explicitOwnerPoints: 50,
    });
    expect(confirmedByOwner).toEqual({ awardNow: true, pointsToAward: 50 });

    const autoEnabled = resolvePointsAwardOnComplete({
      autoAwardPoints: true,
      hasCustomerAccount: true,
      pointsSuggested: 40,
    });
    expect(autoEnabled).toEqual({ awardNow: true, pointsToAward: 40 });

    const guestVisit = resolvePointsAwardOnComplete({
      autoAwardPoints: true,
      hasCustomerAccount: false,
      pointsSuggested: 40,
      explicitOwnerPoints: 40,
    });
    expect(guestVisit).toEqual({ awardNow: false, pointsToAward: 0 });
  });

  it("validates walk-in bookings, services, notes, and shop settings", () => {
    expect(
      walkInBookingSchema.safeParse({
        serviceIds: ["11111111-1111-4111-8111-111111111111"],
        barberId: null,
        startsAtUtc: "2026-12-10T06:00:00.000Z",
        guestName: "Walk-in Client",
        guestEmail: "walkin@example.com",
        source: "walk_in",
      }).success
    ).toBe(true);

    expect(
      serviceUpsertSchema.safeParse({
        slug: "luxury-shave",
        name: "Luxury Shave",
        category: "Beard",
        duration_min: 25,
        price_inr: 250,
        points_earned: 25,
      }).success
    ).toBe(true);

    expect(customerNoteSchema.safeParse({ note: "Allergic to eucalyptus" }).success).toBe(
      true
    );
    expect(customerNoteSchema.safeParse({ note: " " }).success).toBe(false);

    expect(
      shopSettingsUpdateSchema.safeParse({
        auto_award_points: false,
        walk_in_wait_enabled: true,
        walk_in_wait_minutes: 15,
        min_notice_min: 120,
        cancel_cutoff_min: 180,
      }).success
    ).toBe(true);
  });
});
