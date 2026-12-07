import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  barberUpsertSchema,
  serviceUpsertSchema,
  shopSettingsUpdateSchema,
  timeOffCreateSchema,
} from "@/lib/validation/admin";

export async function GET() {
  const guard = await requireApiRole(["owner"]);
  if (!guard.ok) return guard.response;

  const admin = createSupabaseAdminClient();
  const [services, barbers, workingHours, timeOff, settings] = await Promise.all([
    admin.from("services").select("*").is("deleted_at", null).order("sort_order"),
    admin.from("barbers").select("*").is("deleted_at", null).order("sort_order"),
    admin.from("working_hours").select("*").order("day_of_week"),
    admin.from("time_off").select("*").order("starts_at", { ascending: false }).limit(50),
    admin.from("shop_settings").select("*").eq("id", 1).maybeSingle(),
  ]);

  return NextResponse.json({
    services: services.data ?? [],
    barbers: barbers.data ?? [],
    workingHours: workingHours.data ?? [],
    timeOff: timeOff.data ?? [],
    settings: settings.data ?? null,
  });
}

export async function POST(request: Request) {
  const guard = await requireApiRole(["owner"]);
  if (!guard.ok) return guard.response;

  const body = await request.json();
  const admin = createSupabaseAdminClient();

  if (body.kind === "service") {
    const parsed = serviceUpsertSchema.safeParse(body.payload);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid service data" }, { status: 400 });
    }
    const { id, ...fields } = parsed.data;
    const { data, error } = id
      ? await admin.from("services").update(fields).eq("id", id).select("*").single()
      : await admin.from("services").insert(fields).select("*").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ item: data });
  }

  if (body.kind === "barber") {
    const parsed = barberUpsertSchema.safeParse(body.payload);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid barber data" }, { status: 400 });
    }
    const { id, ...fields } = parsed.data;
    const { data, error } = id
      ? await admin.from("barbers").update(fields).eq("id", id).select("*").single()
      : await admin.from("barbers").insert(fields).select("*").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ item: data });
  }

  if (body.kind === "time_off") {
    const parsed = timeOffCreateSchema.safeParse(body.payload);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid time off range" }, { status: 400 });
    }
    const { data, error } = await admin
      .from("time_off")
      .insert({
        barber_id: parsed.data.barberId,
        starts_at: parsed.data.startsAtUtc,
        ends_at: parsed.data.endsAtUtc,
        reason: parsed.data.reason,
        created_by: guard.auth.userId,
      })
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ item: data });
  }

  if (body.kind === "settings") {
    const parsed = shopSettingsUpdateSchema.safeParse(body.payload);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid shop settings" }, { status: 400 });
    }
    const { data, error } = await admin
      .from("shop_settings")
      .update(parsed.data)
      .eq("id", 1)
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ settings: data });
  }

  return NextResponse.json({ error: "Unsupported catalog kind" }, { status: 400 });
}

export async function DELETE(request: Request) {
  const guard = await requireApiRole(["owner"]);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind");
  const id = searchParams.get("id");
  if (!kind || !id) {
    return NextResponse.json({ error: "kind and id required" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (kind === "time_off") {
    const { error } = await admin.from("time_off").delete().eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported delete kind" }, { status: 400 });
}
