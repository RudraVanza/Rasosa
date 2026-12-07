import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SHOP_CONFIG } from "@/config/shop";
import {
  calculateLifetimePoints,
  calculatePointsBalance,
  resolveLoyaltyTier,
} from "@/lib/loyalty/tiers";

describe("Phase 1: Shop Config & Loyalty Defaults", () => {
  it("uses approved defaults in SHOP_CONFIG", () => {
    expect(SHOP_CONFIG.name).toBe("Royal Cut Barbers");
    expect(SHOP_CONFIG.tagline).toBe("Sharp Cuts. Sharper Style.");
    expect(SHOP_CONFIG.timezone).toBe("Asia/Kolkata");
    expect(SHOP_CONFIG.currency).toBe("INR");
    expect(SHOP_CONFIG.slotIntervalMin).toBe(15);
    expect(SHOP_CONFIG.bookingWindowDays).toBeNull();
    expect(SHOP_CONFIG.minNoticeMin).toBe(120);
    expect(SHOP_CONFIG.cancelCutoffMin).toBe(180);

    // Approved changes
    expect(SHOP_CONFIG.auth.guestVerificationDefault).toBe("email_otp");
    expect(SHOP_CONFIG.auth.phoneOtpEnabled).toBe(false);
    expect(SHOP_CONFIG.loyalty.autoAwardPoints).toBe(false);
    expect(SHOP_CONFIG.notifications.whatsappEnabled).toBe(false);
  });

  it("seeds 3 barbers and 8 services with expected durations and prices", () => {
    expect(SHOP_CONFIG.barbers.map((b) => b.name)).toEqual(["Aman", "Rohan", "Vikram"]);
    expect(SHOP_CONFIG.services).toHaveLength(8);
    const groomPkg = SHOP_CONFIG.services.find((s) => s.slug === "groom-package");
    expect(groomPkg).toMatchObject({
      durationMin: 90,
      priceInr: 1500,
      pointsEarned: 150,
    });
  });

  it("calculates points balance, expiry, and loyalty tiers accurately", () => {
    const now = new Date("2026-12-01T10:00:00Z");
    const entries = [
      { points: 300, expiresAt: null },
      { points: 250, expiresAt: "2026-12-10T00:00:00Z" },
      { points: 100, expiresAt: "2026-11-01T00:00:00Z" }, // expired
      { points: -100, expiresAt: null },
    ];

    expect(calculatePointsBalance(entries, now)).toBe(450);
    expect(calculateLifetimePoints(entries)).toBe(650);
    expect(resolveLoyaltyTier(0).tier).toBe("Silver");
    expect(resolveLoyaltyTier(650).tier).toBe("Gold");
    expect(resolveLoyaltyTier(1600).tier).toBe("Platinum");
  });
});

describe("Phase 1: SQL Migrations & RLS Integrity", () => {
  const migrationsDir = path.resolve(process.cwd(), "supabase/migrations");

  it("contains all ordered migration files and seed.sql", () => {
    const files = fs.readdirSync(migrationsDir).sort();
    expect(files).toEqual(
      expect.arrayContaining([
        "0001_extensions_and_enums.sql",
        "0002_core_tables.sql",
        "0003_functions_and_triggers.sql",
        "0004_rls_policies.sql",
        "0005_pg_cron_setup.sql",
      ])
    );
    expect(fs.existsSync(path.resolve(process.cwd(), "supabase/seed.sql"))).toBe(true);
  });

  it("enforces database-level double-booking exclusion and atomic barber assignment", () => {
    const tablesSql = fs.readFileSync(
      path.join(migrationsDir, "0002_core_tables.sql"),
      "utf8"
    );
    const fnSql = fs.readFileSync(
      path.join(migrationsDir, "0003_functions_and_triggers.sql"),
      "utf8"
    );

    expect(tablesSql).toContain("appointments_no_double_booking");
    expect(tablesSql).toContain("EXCLUDE USING gist");
    expect(tablesSql).toContain("auto_award_points boolean NOT NULL DEFAULT false");
    expect(tablesSql).toContain("UNIQUE (appointment_id, reminder_type, channel)");
    expect(fnSql).toContain("CREATE OR REPLACE FUNCTION book_appointment");
    expect(fnSql).toContain("WHEN exclusion_violation THEN");
    expect(fnSql).toContain("prevent_negative_points_balance");
  });

  it("enables RLS on every core table", () => {
    const rlsSql = fs.readFileSync(
      path.join(migrationsDir, "0004_rls_policies.sql"),
      "utf8"
    );
    const expectedTables = [
      "shop_settings",
      "barbers",
      "profiles",
      "services",
      "barber_services",
      "working_hours",
      "time_off",
      "coupons",
      "gift_cards",
      "appointments",
      "appointment_services",
      "points_ledger",
      "rewards",
      "redemptions",
      "referrals",
      "reviews",
      "gallery_items",
      "waitlist",
      "notifications",
      "reminders_sent",
      "push_subscriptions",
      "customer_notes",
      "audit_log",
    ];

    for (const table of expectedTables) {
      expect(rlsSql).toContain(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`);
    }
  });
});
