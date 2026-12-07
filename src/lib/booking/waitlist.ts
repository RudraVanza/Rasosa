import { SHOP_CONFIG } from "@/config/shop";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getZonedDateString } from "@/lib/booking/timezone";
import { dispatchNotification } from "@/lib/notifications/dispatcher";

/**
 * Notifies waiting waitlist entries when an appointment on that date opens up.
 */
export async function notifyWaitlistForOpening(
  startsAtIso: string,
  barberId: string
): Promise<number> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return 0;
  }

  const admin = createSupabaseAdminClient();
  const dateStr = getZonedDateString(new Date(startsAtIso), SHOP_CONFIG.timezone);

  const { data: waiting } = await admin
    .from("waitlist")
    .select("*")
    .eq("preferred_date", dateStr)
    .eq("status", "waiting")
    .or(`barber_id.is.null,barber_id.eq.${barberId}`)
    .order("created_at", { ascending: true })
    .limit(3);

  let notified = 0;
  for (const entry of waiting ?? []) {
    await dispatchNotification(
      {
        userId: entry.customer_id,
        email: entry.contact_email,
        phone: entry.contact_phone,
        name: entry.contact_name,
      },
      {
        type: "waitlist_opening",
        title: "A Slot Just Opened at Royal Cut Barbers!",
        body: `Hi ${entry.contact_name}, an appointment slot opened up on ${dateStr}. Book now before it's claimed!`,
        url: "/book",
      }
    );

    await admin
      .from("waitlist")
      .update({ status: "notified", notified_at: new Date().toISOString() })
      .eq("id", entry.id);

    notified += 1;
  }

  return notified;
}
