import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  resolvePointsAwardOnComplete,
  updateAppointmentAdminSchema,
} from "@/lib/validation/admin";
import { dispatchNotification } from "@/lib/notifications/dispatcher";
import { notifyWaitlistForOpening } from "@/lib/booking/waitlist";
import { SHOP_CONFIG } from "@/config/shop";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApiRole(["owner"]);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = updateAppointmentAdminSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await admin
    .from("appointments")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr || !existing) {
    return NextResponse.json({ error: "Appointment not found." }, { status: 404 });
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.status) {
    updates.status = parsed.data.status;
    if (parsed.data.status === "cancelled") {
      updates.cancelled_at = new Date().toISOString();
      updates.cancel_reason = parsed.data.cancelReason ?? "Cancelled by owner";
    }
  }
  if (parsed.data.barberId) {
    updates.barber_id = parsed.data.barberId;
  }
  if (parsed.data.startsAtUtc) {
    const startMs = new Date(parsed.data.startsAtUtc).getTime();
    updates.starts_at = parsed.data.startsAtUtc;
    updates.ends_at = new Date(
      startMs + existing.total_duration_min * 60_000
    ).toISOString();
  }

  if (Object.keys(updates).length > 0) {
    const { error: updateErr } = await admin
      .from("appointments")
      .update(updates)
      .eq("id", id);

    if (updateErr) {
      if (updateErr.code === "23P01") {
        return NextResponse.json(
          { error: "Slot conflict: another active appointment occupies that time." },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: updateErr.message }, { status: 400 });
    }
  }

  // Handle points confirmation / auto_award_points setting
  const targetStatus = parsed.data.status ?? existing.status;
  if (targetStatus === "completed" && !existing.points_confirmed_at) {
    const { data: settings } = await admin
      .from("shop_settings")
      .select("auto_award_points")
      .eq("id", 1)
      .maybeSingle();

    const resolution = resolvePointsAwardOnComplete({
      autoAwardPoints: Boolean(settings?.auto_award_points),
      hasCustomerAccount: Boolean(existing.customer_id),
      pointsSuggested: existing.points_suggested,
      explicitOwnerPoints: parsed.data.confirmPoints,
    });

    if (resolution.awardNow) {
      const { error: ptsErr } = await admin.rpc("confirm_appointment_points", {
        p_appointment_id: id,
        p_points: resolution.pointsToAward,
        p_actor_id: guard.auth.userId,
      });
      if (ptsErr) {
        return NextResponse.json({ error: ptsErr.message }, { status: 400 });
      }
      if (existing.customer_id && resolution.pointsToAward > 0) {
        const { data: prof } = await admin
          .from("profiles")
          .select("id, full_name, email, notification_prefs")
          .eq("id", existing.customer_id)
          .maybeSingle();
        if (prof) {
          void dispatchNotification(
            {
              userId: prof.id,
              email: prof.email,
              name: prof.full_name,
              prefs: prof.notification_prefs,
            },
            {
              type: "points_earned",
              title: `+${resolution.pointsToAward} Royal Points Earned!`,
              body: `Thanks for visiting ${SHOP_CONFIG.name}. Your points are ready to redeem.`,
              url: "/account",
            }
          );
        }
      }
    }
  }

  if (parsed.data.status === "cancelled") {
    void notifyWaitlistForOpening(existing.starts_at, existing.barber_id);
  }

  // Notify customer on admin reschedule or cancellation
  if (
    (parsed.data.status === "cancelled" || parsed.data.startsAtUtc) &&
    existing.customer_id
  ) {
    const { data: prof } = await admin
      .from("profiles")
      .select("id, full_name, email, notification_prefs")
      .eq("id", existing.customer_id)
      .maybeSingle();

    if (prof) {
      const isCancelled = parsed.data.status === "cancelled";
      void dispatchNotification(
        {
          userId: prof.id,
          email: prof.email,
          name: prof.full_name,
          prefs: prof.notification_prefs,
        },
        {
          type: isCancelled ? "booking_cancelled" : "booking_rescheduled",
          title: isCancelled
            ? "Appointment Cancelled"
            : "Appointment Rescheduled",
          body: isCancelled
            ? `Your appointment at ${SHOP_CONFIG.name} was cancelled.`
            : `Your appointment was moved to ${new Date(
                parsed.data.startsAtUtc!
              ).toLocaleString("en-IN", { timeZone: SHOP_CONFIG.timezone })}.`,
          url: "/account",
        }
      );
    }
  }

  await admin.from("audit_log").insert({
    actor_id: guard.auth.userId,
    action: "appointment_updated",
    entity_type: "appointment",
    entity_id: id,
    payload: parsed.data,
  });

  const { data: fresh } = await admin
    .from("appointments")
    .select("*")
    .eq("id", id)
    .single();

  return NextResponse.json({ ok: true, appointment: fresh });
}
