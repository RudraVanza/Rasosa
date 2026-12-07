import { NextResponse } from "next/server";
import { SHOP_CONFIG } from "@/config/shop";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  isWithinReminderWindow,
  sendReminderWithDedup,
} from "@/lib/notifications/dispatcher";
import type { NotificationChannel } from "@/types/database";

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
  const horizonIso = new Date(now.getTime() + 25 * 60 * 60_000).toISOString();

  // Only confirmed appointments inside the next 25h; cancelled appointments are automatically skipped
  const { data: appointments, error } = await admin
    .from("appointments")
    .select(
      "id, customer_id, guest_name, guest_email, guest_phone, starts_at, barbers(name), profiles!appointments_customer_id_fkey(id, full_name, email, phone, notification_prefs)"
    )
    .eq("status", "confirmed")
    .gt("starts_at", now.toISOString())
    .lte("starts_at", horizonIso);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  let processed = 0;

  for (const appt of appointments ?? []) {
    const profile = Array.isArray(appt.profiles)
      ? appt.profiles[0]
      : appt.profiles;
    const barber = Array.isArray(appt.barbers) ? appt.barbers[0] : appt.barbers;

    const recipient = {
      userId: profile?.id ?? appt.customer_id,
      email: profile?.email ?? appt.guest_email,
      phone: profile?.phone ?? appt.guest_phone,
      name: profile?.full_name ?? appt.guest_name ?? "Guest",
      prefs: (profile?.notification_prefs ?? {
        email: true,
        in_app: Boolean(appt.customer_id),
        push: Boolean(appt.customer_id),
        whatsapp: false,
      }) as Partial<Record<NotificationChannel, boolean>>,
    };

    const localTime = new Date(appt.starts_at).toLocaleString("en-IN", {
      timeZone: SHOP_CONFIG.timezone,
      dateStyle: "medium",
      timeStyle: "short",
    });

    for (const hours of SHOP_CONFIG.notifications.reminderOffsetsHours) {
      if (isWithinReminderWindow(appt.starts_at, hours, now)) {
        const reminderType = hours === 24 ? ("24h" as const) : ("2h" as const);
        await sendReminderWithDedup({
          appointmentId: appt.id,
          reminderType,
          recipient,
          payload: {
            type: `reminder_${reminderType}`,
            title: `Reminder: Your Royal Cut appointment in ${hours} hours`,
            body: `Hi ${recipient.name}, your session with ${
              barber?.name ?? "your barber"
            } is scheduled for ${localTime}.`,
            url: "/account",
          },
        });
        processed += 1;
      }
    }
  }

  return NextResponse.json({ ok: true, processed });
}
