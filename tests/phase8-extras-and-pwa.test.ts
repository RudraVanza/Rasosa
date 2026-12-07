import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildAnalyticsCsv,
  computeAnalyticsMetrics,
} from "@/lib/analytics/metrics";
import {
  getActivePaymentProvider,
  RazorpayUpiStubProvider,
} from "@/lib/payments/provider";

describe("Phase 8: Analytics, CSV Export & Payment Hook", () => {
  it("computes revenue, repeat-customer rate, no-show rate, top services, and CSV", () => {
    const rows = [
      {
        id: "a1",
        customer_id: "c1",
        barber_id: "b1",
        barber_name: "Aman",
        starts_at: "2026-12-01T06:00:00.000Z", // 11:30 IST
        status: "completed",
        final_price_inr: 400,
        services: ["Haircut + Beard"],
      },
      {
        id: "a2",
        customer_id: "c1",
        barber_id: "b1",
        barber_name: "Aman",
        starts_at: "2026-12-08T06:00:00.000Z",
        status: "completed",
        final_price_inr: 300,
        services: ["Haircut"],
      },
      {
        id: "a3",
        customer_id: "c2",
        barber_id: "b2",
        barber_name: "Rohan",
        starts_at: "2026-12-08T12:00:00.000Z",
        status: "no_show",
        final_price_inr: 150,
        services: ["Beard Trim"],
      },
      {
        id: "a4",
        customer_id: "c3",
        barber_id: "b2",
        barber_name: "Rohan",
        starts_at: "2026-12-09T12:00:00.000Z",
        status: "cancelled",
        final_price_inr: 300,
        services: ["Haircut"],
      },
    ];

    const summary = computeAnalyticsMetrics(rows, "Asia/Kolkata");
    expect(summary.totalBookings).toBe(3);
    expect(summary.completedRevenueInr).toBe(700);
    expect(summary.repeatCustomerRatePercent).toBe(50); // 1 repeat out of 2 unique non-cancelled customers
    expect(summary.noShowRatePercent).toBe(33); // 1 out of 3 non-cancelled
    expect(summary.barberPerformance[0]).toMatchObject({
      name: "Aman",
      bookings: 2,
      revenueInr: 700,
    });

    const csv = buildAnalyticsCsv(rows);
    expect(csv).toContain("Appointment ID,Starts At (UTC),Barber,Status,Final Price (INR),Services");
    expect(csv).toContain("a1,2026-12-01T06:00:00.000Z,Aman,completed,400,Haircut + Beard");
  });

  it("defaults to Pay at Shop and exposes a clean Razorpay UPI stub hook", async () => {
    const active = getActivePaymentProvider();
    expect(active.method).toBe("pay_at_shop");
    expect(
      await active.createIntent({
        appointmentId: "a1",
        amountInr: 300,
        customerEmail: "c@example.com",
      })
    ).toEqual({ method: "pay_at_shop", status: "pending_at_shop" });

    const rzp = new RazorpayUpiStubProvider();
    expect(
      await rzp.createIntent({
        appointmentId: "a1",
        amountInr: 300,
        customerEmail: "c@example.com",
      })
    ).toEqual({ method: "razorpay_upi", status: "not_configured" });
  });
});

describe("Phase 8: PWA Assets & Offline Fallback", () => {
  it("provides manifest, service worker, offline fallback, and SVG app icons", () => {
    const root = process.cwd();
    expect(fs.existsSync(path.join(root, "src/app/manifest.ts"))).toBe(true);
    expect(fs.existsSync(path.join(root, "src/app/offline/page.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(root, "public/sw.js"))).toBe(true);
    expect(fs.existsSync(path.join(root, "public/icons/icon-192.svg"))).toBe(true);
    expect(fs.existsSync(path.join(root, "public/icons/icon-512.svg"))).toBe(true);
  });
});
