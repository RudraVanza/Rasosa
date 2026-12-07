import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`export:${ip}`, 5, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Please wait before requesting another export." },
      { status: 429 }
    );
  }

  const session = await getSessionContext();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();

  const [appointments, pointsLedger, redemptions, referrals, reviews, notifications] =
    await Promise.all([
      supabase
        .from("appointments")
        .select("id, barber_id, starts_at, ends_at, status, final_price_inr, points_awarded, created_at")
        .eq("customer_id", session.userId)
        .order("starts_at", { ascending: false }),
      supabase
        .from("points_ledger")
        .select("id, appointment_id, points, reason, created_at")
        .eq("customer_id", session.userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("redemptions")
        .select("id, reward_id, points_spent, code, status, created_at")
        .eq("customer_id", session.userId),
      supabase
        .from("referrals")
        .select("id, code_used, status, bonus_points, created_at")
        .or(`referrer_id.eq.${session.userId},referee_id.eq.${session.userId}`),
      supabase
        .from("reviews")
        .select("id, rating, comment, is_approved, created_at")
        .eq("customer_id", session.userId),
      supabase
        .from("notifications")
        .select("id, type, title, body, read_at, created_at")
        .eq("user_id", session.userId),
    ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    shop: "Royal Cut Barbers",
    profile: session.profile,
    appointments: appointments.data ?? [],
    pointsLedger: pointsLedger.data ?? [],
    redemptions: redemptions.data ?? [],
    referrals: referrals.data ?? [],
    reviews: reviews.data ?? [],
    notifications: notifications.data ?? [],
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="royal-cut-data-${session.userId.slice(0, 8)}.json"`,
    },
  });
}
