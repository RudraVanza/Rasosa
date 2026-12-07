import { getZonedDateString, utcToZonedParts } from "@/lib/booking/timezone";
import { SHOP_CONFIG } from "@/config/shop";

export interface AnalyticsAppointmentRow {
  id: string;
  customer_id: string | null;
  barber_id: string;
  barber_name: string;
  starts_at: string;
  status: string;
  final_price_inr: number;
  services: string[];
}

export interface AnalyticsSummary {
  totalBookings: number;
  completedRevenueInr: number;
  repeatCustomerRatePercent: number;
  noShowRatePercent: number;
  revenueByDay: { date: string; revenueInr: number; count: number }[];
  busiestHours: { hour: number; label: string; count: number }[];
  topServices: { name: string; count: number }[];
  barberPerformance: {
    barberId: string;
    name: string;
    bookings: number;
    revenueInr: number;
  }[];
}

export function computeAnalyticsMetrics(
  rows: AnalyticsAppointmentRow[],
  timezone = SHOP_CONFIG.timezone
): AnalyticsSummary {
  const nonCancelled = rows.filter((r) => r.status !== "cancelled");
  const completed = rows.filter((r) => r.status === "completed");
  const noShows = rows.filter((r) => r.status === "no_show");

  const completedRevenueInr = completed.reduce(
    (sum, r) => sum + r.final_price_inr,
    0
  );

  // Repeat customer rate among identified customer visits
  const customerVisitCounts = new Map<string, number>();
  for (const r of nonCancelled) {
    if (r.customer_id) {
      customerVisitCounts.set(
        r.customer_id,
        (customerVisitCounts.get(r.customer_id) ?? 0) + 1
      );
    }
  }
  const uniqueCustomers = customerVisitCounts.size;
  const repeatCustomers = Array.from(customerVisitCounts.values()).filter(
    (count) => count >= 2
  ).length;
  const repeatCustomerRatePercent =
    uniqueCustomers > 0
      ? Math.round((repeatCustomers / uniqueCustomers) * 100)
      : 0;

  const noShowRatePercent =
    nonCancelled.length > 0
      ? Math.round((noShows.length / nonCancelled.length) * 100)
      : 0;

  // Revenue by local day
  const dayMap = new Map<string, { revenueInr: number; count: number }>();
  for (const r of completed) {
    const day = getZonedDateString(new Date(r.starts_at), timezone);
    const cur = dayMap.get(day) ?? { revenueInr: 0, count: 0 };
    cur.revenueInr += r.final_price_inr;
    cur.count += 1;
    dayMap.set(day, cur);
  }
  const revenueByDay = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, val]) => ({ date, ...val }));

  // Busiest hours
  const hourMap = new Map<number, number>();
  for (const r of nonCancelled) {
    const hour = utcToZonedParts(new Date(r.starts_at), timezone).hour;
    hourMap.set(hour, (hourMap.get(hour) ?? 0) + 1);
  }
  const busiestHours = Array.from(hourMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([hour, count]) => ({
      hour,
      label: `${hour % 12 || 12} ${hour >= 12 ? "PM" : "AM"}`,
      count,
    }));

  // Top services
  const serviceMap = new Map<string, number>();
  for (const r of nonCancelled) {
    for (const s of r.services) {
      serviceMap.set(s, (serviceMap.get(s) ?? 0) + 1);
    }
  }
  const topServices = Array.from(serviceMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({ name, count }));

  // Barber performance
  const barberMap = new Map<
    string,
    { barberId: string; name: string; bookings: number; revenueInr: number }
  >();
  for (const r of nonCancelled) {
    const cur = barberMap.get(r.barber_id) ?? {
      barberId: r.barber_id,
      name: r.barber_name,
      bookings: 0,
      revenueInr: 0,
    };
    cur.bookings += 1;
    if (r.status === "completed") cur.revenueInr += r.final_price_inr;
    barberMap.set(r.barber_id, cur);
  }
  const barberPerformance = Array.from(barberMap.values()).sort(
    (a, b) => b.revenueInr - a.revenueInr
  );

  return {
    totalBookings: nonCancelled.length,
    completedRevenueInr,
    repeatCustomerRatePercent,
    noShowRatePercent,
    revenueByDay,
    busiestHours,
    topServices,
    barberPerformance,
  };
}

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildAnalyticsCsv(rows: AnalyticsAppointmentRow[]): string {
  const header = ["Appointment ID", "Starts At (UTC)", "Barber", "Status", "Final Price (INR)", "Services"];
  const lines = rows.map((r) =>
    [
      r.id,
      r.starts_at,
      r.barber_name,
      r.status,
      r.final_price_inr,
      r.services.join(" | "),
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  return [header.join(","), ...lines].join("\r\n");
}
