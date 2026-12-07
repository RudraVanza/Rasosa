import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  calculateLifetimePoints,
  calculatePointsBalance,
  resolveLoyaltyTier,
} from "@/lib/loyalty/tiers";
import {
  isBirthdayTodayInZone,
  manualPointsAdjustSchema,
  redemptionActionSchema,
  rewardUpsertSchema,
} from "@/lib/loyalty/validation";

describe("Phase 6: Loyalty Ledger, Tiers, Expiry & Birthday", () => {
  it("computes balance after redemptions and refunds without dropping below zero", () => {
    const ledger = [
      { points: 150, expiresAt: null }, // Groom package
      { points: 100, expiresAt: null }, // Referral bonus
      { points: -100, expiresAt: null }, // Redeemed beard trim
      { points: 100, expiresAt: null }, // Cancelled redemption refund
      { points: -300, expiresAt: null }, // Defensive clamp check
    ];

    expect(calculatePointsBalance(ledger)).toBe(0);
    expect(calculateLifetimePoints(ledger)).toBe(350);
    expect(resolveLoyaltyTier(350)).toMatchObject({
      tier: "Silver",
      nextTier: "Gold",
      pointsToNextTier: 150,
    });
  });

  it("matches birthdays in the shop timezone across UTC midnight boundary", () => {
    // 2026-12-01 19:00 UTC === 2026-12-02 00:30 Asia/Kolkata
    const utcMoment = new Date("2026-12-01T19:00:00.000Z");
    expect(isBirthdayTodayInZone("1995-12-02", utcMoment, "Asia/Kolkata")).toBe(
      true
    );
    expect(isBirthdayTodayInZone("1995-12-01", utcMoment, "Asia/Kolkata")).toBe(
      false
    );
  });

  it("validates reward catalog items, manual point adjustments, and redemption actions", () => {
    expect(
      rewardUpsertSchema.safeParse({
        title: "Free Beard Trim",
        points_cost: 100,
        reward_type: "free_service",
        value: 150,
      }).success
    ).toBe(true);

    expect(
      manualPointsAdjustSchema.safeParse({
        customerId: "11111111-1111-4111-8111-111111111111",
        points: 0,
        reason: "Cannot be zero",
      }).success
    ).toBe(false);

    expect(
      redemptionActionSchema.safeParse({
        code: "RDM-A1B2C3",
        status: "redeemed",
      }).success
    ).toBe(true);

    const migrationSql = fs.readFileSync(
      path.resolve(process.cwd(), "supabase/migrations/0006_loyalty_rpcs.sql"),
      "utf8"
    );
    expect(migrationSql).toContain("request_reward_redemption");
    expect(migrationSql).toContain("process_redemption_status");
    expect(migrationSql).toContain("complete_referral_if_eligible");
  });
});
