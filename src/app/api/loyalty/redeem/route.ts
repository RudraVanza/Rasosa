import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

const requestSchema = z.object({
  rewardId: z.string().uuid(),
});

export async function GET() {
  const session = await getSessionContext();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const [rewardsRes, redemptionsRes, ledgerRes, referralsRes, balanceRes, lifetimeRes] =
    await Promise.all([
      admin.from("rewards").select("*").eq("is_active", true).order("sort_order"),
      admin
        .from("redemptions")
        .select("*, rewards(title, reward_type, value)")
        .eq("customer_id", session.userId)
        .order("created_at", { ascending: false })
        .limit(25),
      admin
        .from("points_ledger")
        .select("*")
        .eq("customer_id", session.userId)
        .order("created_at", { ascending: false })
        .limit(40),
      admin
        .from("referrals")
        .select("id, code_used, status, bonus_points, completed_at, created_at")
        .eq("referrer_id", session.userId)
        .order("created_at", { ascending: false }),
      admin.rpc("get_points_balance", { p_customer_id: session.userId }),
      admin.rpc("get_lifetime_points", { p_customer_id: session.userId }),
    ]);

  return NextResponse.json({
    rewards: rewardsRes.data ?? [],
    redemptions: redemptionsRes.data ?? [],
    ledger: ledgerRes.data ?? [],
    referrals: referralsRes.data ?? [],
    pointsBalance: Number(balanceRes.data ?? 0),
    lifetimePoints: Number(lifetimeRes.data ?? 0),
  });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`redeem:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const session = await getSessionContext();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid reward selection" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("request_reward_redemption", {
    p_customer_id: session.userId,
    p_reward_id: parsed.data.rewardId,
  });

  if (error) {
    if (error.message.includes("INSUFFICIENT_POINTS")) {
      return NextResponse.json(
        { error: "You do not have enough points for this reward yet." },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const row = Array.isArray(data) ? data[0] : data;
  return NextResponse.json({ ok: true, redemption: row }, { status: 201 });
}
