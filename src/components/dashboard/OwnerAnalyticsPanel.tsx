"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { BarChart3, Download } from "lucide-react";
import { MOTION_DURATION, MOTION_EASING } from "@/config/motion";
import { formatCurrency } from "@/lib/utils";
import type { AnalyticsSummary } from "@/lib/analytics/metrics";
import { AnimatedCounter } from "@/components/motion/AnimatedCounter";

export function OwnerAnalyticsPanel() {
  const reduceMotion = useReducedMotion();
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/analytics?days=${days}`);
      if (res.ok) {
        const data = await res.json();
        setSummary(data.summary ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const maxDayRev = Math.max(
    1,
    ...(summary?.revenueByDay.map((d) => d.revenueInr) ?? [1])
  );
  const maxSvcCount = Math.max(
    1,
    ...(summary?.topServices.map((s) => s.count) ?? [1])
  );

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-[var(--accent-gold)]" />
          <h2 className="font-display text-2xl font-semibold">
            Studio Analytics &amp; Performance
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {([7, 30, 90] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold uppercase ${
                days === d
                  ? "bg-[var(--accent-gold)] text-[var(--accent-contrast)]"
                  : "border border-[var(--border-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              {d} Days
            </button>
          ))}
          <a
            href={`/api/admin/analytics?days=${days}&format=csv`}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--accent-gold)] hover:bg-[var(--accent-gold)]/10"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>
        </div>
      </div>

      {loading || !summary ? (
        <div className="grid gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl bg-[var(--bg-elevated)]"
            />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5">
              <p className="text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
                Total Bookings
              </p>
              <p className="font-display mt-2 text-3xl font-bold text-[var(--text-primary)]">
                <AnimatedCounter value={summary.totalBookings} />
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5">
              <p className="text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
                Completed Revenue
              </p>
              <p className="font-display mt-2 text-3xl font-bold text-[var(--accent-gold)]">
                ₹<AnimatedCounter value={summary.completedRevenueInr} />
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5">
              <p className="text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
                Repeat Customer Rate
              </p>
              <p className="font-display mt-2 text-3xl font-bold text-[var(--status-success)]">
                <AnimatedCounter value={summary.repeatCustomerRatePercent} suffix="%" />
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5">
              <p className="text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
                No-Show Rate
              </p>
              <p className="font-display mt-2 text-3xl font-bold text-[var(--status-warning)]">
                <AnimatedCounter value={summary.noShowRatePercent} suffix="%" />
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Animated Revenue Bars */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
              <h3 className="font-display text-xl font-semibold">
                Daily Completed Revenue
              </h3>
              {summary.revenueByDay.length === 0 ? (
                <p className="mt-4 text-xs text-[var(--text-muted)]">
                  No completed visits in this window yet.
                </p>
              ) : (
                <div className="mt-5 flex h-44 items-end gap-2">
                  {summary.revenueByDay.slice(-14).map((d, idx) => {
                    const pct = Math.max(8, Math.round((d.revenueInr / maxDayRev) * 100));
                    return (
                      <div
                        key={d.date}
                        className="flex flex-1 flex-col items-center gap-1.5"
                      >
                        <motion.div
                          title={`${d.date}: ${formatCurrency(d.revenueInr)}`}
                          initial={{ scaleY: reduceMotion ? 1 : 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{
                            duration: MOTION_DURATION.base,
                            delay: idx * 0.03,
                            ease: MOTION_EASING.luxury,
                          }}
                          style={{ height: `${pct}%`, originY: 1 }}
                          className="w-full rounded-t-md bg-gradient-to-t from-[var(--accent-copper)] to-[var(--accent-gold)]"
                        />
                        <span className="text-[9px] text-[var(--text-muted)]">
                          {d.date.slice(5)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Top Services & Busiest Hours */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
              <h3 className="font-display text-xl font-semibold">
                Top Services &amp; Busiest Hours
              </h3>
              <div className="mt-4 space-y-3">
                {summary.topServices.map((svc, idx) => {
                  const pct = Math.round((svc.count / maxSvcCount) * 100);
                  return (
                    <div key={svc.name} className="text-xs">
                      <div className="flex justify-between">
                        <span>{svc.name}</span>
                        <span className="text-[var(--accent-gold)]">{svc.count}</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--bg-primary)]">
                        <motion.div
                          initial={{ scaleX: reduceMotion ? 1 : 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{
                            duration: MOTION_DURATION.base,
                            delay: idx * 0.04,
                            ease: MOTION_EASING.luxury,
                          }}
                          style={{ width: `${pct}%`, originX: 0 }}
                          className="h-full rounded-full bg-[var(--accent-gold)]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {summary.busiestHours.length > 0 && (
                <div className="mt-6 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-4">
                  {summary.busiestHours.map((h) => (
                    <span
                      key={h.hour}
                      className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1 text-[11px]"
                    >
                      {h.label}: <strong>{h.count}</strong>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Barber Performance */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
            <h3 className="font-display text-xl font-semibold">
              Barber Performance
            </h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {summary.barberPerformance.map((bp) => (
                <div
                  key={bp.barberId}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-4 text-xs"
                >
                  <p className="font-display text-lg font-semibold">{bp.name}</p>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    {bp.bookings} bookings ·{" "}
                    <span className="font-semibold text-[var(--accent-gold)]">
                      {formatCurrency(bp.revenueInr)}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
