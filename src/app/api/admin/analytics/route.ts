import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  buildAnalyticsCsv,
  computeAnalyticsMetrics,
  type AnalyticsAppointmentRow,
} from "@/lib/analytics/metrics";

export async function GET(request: Request) {
  const guard = await requireApiRole(["owner"]);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const days = Math.min(365, Math.max(1, Number(searchParams.get("days") ?? "30")));
  const format = searchParams.get("format");

  const sinceIso = new Date(Date.now() - days * 86_400_000).toISOString();
  const admin = createSupabaseAdminClient();

  const { data, error } = await admin
    .from("appointments")
    .select(
      "id, customer_id, barber_id, starts_at, status, final_price_inr, barbers(name), appointment_services(service_name)"
    )
    .gte("starts_at", sinceIso)
    .order("starts_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const rows: AnalyticsAppointmentRow[] = (data ?? []).map((row) => {
    const barber = Array.isArray(row.barbers) ? row.barbers[0] : row.barbers;
    const svcs = Array.isArray(row.appointment_services)
      ? row.appointment_services
      : [];
    return {
      id: row.id,
      customer_id: row.customer_id,
      barber_id: row.barber_id,
      barber_name: barber?.name ?? "Barber",
      starts_at: row.starts_at,
      status: row.status,
      final_price_inr: row.final_price_inr,
      services: svcs.map((s) => s.service_name),
    };
  });

  if (format === "csv") {
    const csv = buildAnalyticsCsv(rows);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="royal-cut-analytics-${days}d.csv"`,
      },
    });
  }

  const summary = computeAnalyticsMetrics(rows);
  return NextResponse.json({ days, summary });
}
