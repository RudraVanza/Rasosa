import { NextResponse } from "next/server";
import { SHOP_CONFIG } from "@/config/shop";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isBirthdayTodayInZone } from "@/lib/loyalty/validation";
import { dispatchNotification } from "@/lib/notifications/dispatcher";
import { utcToZonedParts } from "@/lib/booking/timezone";

function authorizeCron(request: Request): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected) return false;
  const provided =
    request.headers.get("x-cron-secret") ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  return provided === expected;
}

export async function POST(request: Request) {
  if (!authorizeCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const now = new Date();
  const { data: settings } = await admin
    .from("shop_settings")
    .select("timezone, birthday_bonus_points, points_expiry_days")
    .eq("id", 1)
    .maybeSingle();

  const tz = settings?.timezone ?? SHOP_CONFIG.timezone;
  const birthdayBonus =
    settings?.birthday_bonus_points ?? SHOP_CONFIG.loyalty.birthdayBonusPoints;
  const currentYear = utcToZonedParts(now, tz).year;

  const { data: customers } = await admin
    .from("profiles")
    .select("id, full_name, email, phone, birthday, notification_prefs")
    .eq("role", "customer")
    .is("deleted_at", null);

  let birthdaysAwarded = 0;
  let winBacksSent = 0;

  const cutoffMs =
    now.getTime() - SHOP_CONFIG.notifications.winBackDays * 24 * 60 * 60_000;

  for (const cust of customers ?? []) {
    // 1. Birthday Bonus (once per calendar year)
    if (isBirthdayTodayInZone(cust.birthday, now, tz) && birthdayBonus > 0) {
      const reason = `Birthday bonus ${currentYear}`;
      const { data: already } = await admin
        .from("points_ledger")
        .select("id")
        .eq("customer_id", cust.id)
        .eq("reason", reason)
        .maybeSingle();

      if (!already) {
        const expiresAt = settings?.points_expiry_days
          ? new Date(
              now.getTime() + settings.points_expiry_days * 86_400_000
            ).toISOString()
          : null;

        await admin.from("points_ledger").insert({
          customer_id: cust.id,
          points: birthdayBonus,
          reason,
          expires_at: expiresAt,
        });

        await dispatchNotification(
          {
            userId: cust.id,
            email: cust.email,
            name: cust.full_name,
            prefs: cust.notification_prefs,
          },
          {
            type: "birthday_bonus",
            title: `Happy Birthday from ${SHOP_CONFIG.name}!`,
            body: `We've added ${birthdayBonus} birthday bonus points to your Royal account.`,
            url: "/account",
          }
        );
        birthdaysAwarded += 1;
      }
    }

    // 2. 45-Day "We Miss You" win-back check
    const { data: lastVisit } = await admin
      .from("appointments")
      .select("starts_at")
      .eq("customer_id", cust.id)
      .eq("status", "completed")
      .order("starts_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (lastVisit && new Date(lastVisit.starts_at).getTime() <= cutoffMs) {
      const { data: recentWinBack } = await admin
        .from("notifications")
        .select("id")
        .eq("user_id", cust.id)
        .eq("type", "win_back")
        .gte("created_at", new Date(cutoffMs).toISOString())
        .limit(1)
        .maybeSingle();

      if (!recentWinBack) {
        await dispatchNotification(
          {
            userId: cust.id,
            email: cust.email,
            name: cust.full_name,
            prefs: cust.notification_prefs,
          },
          {
            type: "win_back",
            title: "We miss you at Royal Cut Barbers",
            body: "It's been 45+ days since your last session—book a fresh cut this week and keep your streak sharp.",
            url: "/book",
          }
        );
        winBacksSent += 1;
      }
    }
  }

  return NextResponse.json({ ok: true, birthdaysAwarded, winBacksSent });
}
