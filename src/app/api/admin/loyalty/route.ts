import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  manualPointsAdjustSchema,
  redemptionActionSchema,
  rewardUpsertSchema,
} from "@/lib/loyalty/validation";
import { dispatchNotification } from "@/lib/notifications/dispatcher";

export async function GET() {
  const guard = await requireApiRole(["owner"]);
  if (!guard.ok) return guard.response;

  const admin = createSupabaseAdminClient();
  const [rewardsRes, redemptionsRes, referralsRes] = await Promise.all([
    admin.from("rewards").select("*").order("sort_order"),
    admin
      .from("redemptions")
      .select("*, rewards(title), profiles!redemptions_customer_id_fkey(full_name, email)")
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("referrals")
      .select("*, referrer:profiles!referrals_referrer_id_fkey(full_name, email)")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  return NextResponse.json({
    rewards: rewardsRes.data ?? [],
    redemptions: redemptionsRes.data ?? [],
    referrals: referralsRes.data ?? [],
  });
}

export async function POST(request: Request) {
  const guard = await requireApiRole(["owner"]);
  if (!guard.ok) return guard.response;

  const body = await request.json();
  const admin = createSupabaseAdminClient();

  if (body.kind === "reward") {
    const parsed = rewardUpsertSchema.safeParse(body.payload);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid reward payload" }, { status: 400 });
    }
    const { id, ...fields } = parsed.data;
    const { data, error } = id
      ? await admin.from("rewards").update(fields).eq("id", id).select("*").single()
      : await admin.from("rewards").insert(fields).select("*").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ reward: data });
  }

  if (body.kind === "adjust_points") {
    const parsed = manualPointsAdjustSchema.safeParse(body.payload);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid points adjustment", issues: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { error } = await admin.from("points_ledger").insert({
      customer_id: parsed.data.customerId,
      points: parsed.data.points,
      reason: parsed.data.reason,
      created_by: guard.auth.userId,
    });

    if (error) {
      if (error.message.includes("INSUFFICIENT_POINTS")) {
        return NextResponse.json(
          { error: "Cannot reduce balance below zero." },
          { status: 400 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await admin.from("audit_log").insert({
      actor_id: guard.auth.userId,
      action: "points_adjusted",
      entity_type: "profile",
      entity_id: parsed.data.customerId,
      payload: parsed.data,
    });

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}

export async function PATCH(request: Request) {
  const guard = await requireApiRole(["owner"]);
  if (!guard.ok) return guard.response;

  const body = await request.json();
  const parsed = redemptionActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid redemption action" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  let targetId = parsed.data.redemptionId;

  if (!targetId && parsed.data.code) {
    const { data: found } = await admin
      .from("redemptions")
      .select("id")
      .ilike("code", parsed.data.code.trim())
      .maybeSingle();
    targetId = found?.id;
  }

  if (!targetId) {
    return NextResponse.json({ error: "Redemption code not found" }, { status: 404 });
  }

  const { error } = await admin.rpc("process_redemption_status", {
    p_redemption_id: targetId,
    p_new_status: parsed.data.status,
    p_actor_id: guard.auth.userId,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (parsed.data.status === "approved") {
    const { data: redemp } = await admin
      .from("redemptions")
      .select("code, customer_id, rewards(title), profiles!redemptions_customer_id_fkey(id, full_name, email, notification_prefs)")
      .eq("id", targetId)
      .maybeSingle();
    const prof = Array.isArray(redemp?.profiles) ? redemp?.profiles[0] : redemp?.profiles;
    const rewardObj = Array.isArray(redemp?.rewards) ? redemp?.rewards[0] : redemp?.rewards;
    if (prof && redemp) {
      void dispatchNotification(
        {
          userId: prof.id,
          email: prof.email,
          name: prof.full_name,
          prefs: prof.notification_prefs,
        },
        {
          type: "reward_unlocked",
          title: "Your Royal Cut Reward Is Ready!",
          body: `Your reward "${rewardObj?.title ?? "Voucher"}" (${redemp.code}) is approved. Show it at the counter on your next visit.`,
          url: "/account",
        }
      );
    }
  }

  return NextResponse.json({ ok: true });
}
