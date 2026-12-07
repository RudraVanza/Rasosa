import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { walkInBookingSchema } from "@/lib/validation/admin";
import { createAtomicBooking } from "@/lib/booking/service";
import { generateManageToken } from "@/lib/booking/tokens";
import { addDaysToDateString, zonedWallTimeToUtc } from "@/lib/booking/timezone";
import { SHOP_CONFIG } from "@/config/shop";

export async function GET(request: Request) {
  const guard = await requireApiRole(["owner"]);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date");
  const endDate = searchParams.get("endDate");
  const status = searchParams.get("status");
  const barberId = searchParams.get("barberId");

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("appointments")
    .select(
      "*, barbers(id, name, title), profiles!appointments_customer_id_fkey(id, full_name, email, phone, no_show_count, requires_owner_approval), appointment_services(service_name, duration_min, price_inr)"
    )
    .order("starts_at", { ascending: true })
    .limit(150);

  if (date) {
    const startUtc = zonedWallTimeToUtc(date, "00:00", SHOP_CONFIG.timezone);
    const stopDate = endDate ?? date;
    const endUtc = zonedWallTimeToUtc(
      addDaysToDateString(stopDate, 1),
      "00:00",
      SHOP_CONFIG.timezone
    );
    query = query
      .gte("starts_at", startUtc.toISOString())
      .lt("starts_at", endUtc.toISOString());
  }

  if (status && status !== "all") {
    query = query.eq("status", status);
  }
  if (barberId && barberId !== "all") {
    query = query.eq("barber_id", barberId);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ appointments: data ?? [] });
}

export async function POST(request: Request) {
  const guard = await requireApiRole(["owner"]);
  if (!guard.ok) return guard.response;

  const body = await request.json();
  const parsed = walkInBookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid booking payload", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const { tokenHash } = generateManageToken();
    const result = await createAtomicBooking({
      customerId: parsed.data.customerId ?? null,
      guestName: parsed.data.guestName,
      guestEmail: parsed.data.guestEmail,
      guestPhone: parsed.data.guestPhone || null,
      barberId: parsed.data.barberId,
      serviceIds: parsed.data.serviceIds,
      startsAtUtc: parsed.data.startsAtUtc,
      notes: parsed.data.notes,
      manageTokenHash: tokenHash,
      source: parsed.data.source,
    });

    return NextResponse.json({ ok: true, booking: result }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create booking";
    if (msg === "SLOT_TAKEN") {
      return NextResponse.json(
        { error: "That time slot is already occupied for the selected barber." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
