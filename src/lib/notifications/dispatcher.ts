import { SHOP_CONFIG } from "@/config/shop";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { NotificationChannel, ReminderType } from "@/types/database";
import {
  InAppNotificationProvider,
  ResendEmailProvider,
  WebPushProvider,
  WhatsAppStubProvider,
} from "./providers";
import type {
  NotificationPayload,
  NotificationProvider,
  NotificationRecipient,
  NotificationSendResult,
  ReminderDispatchInput,
} from "./types";

const DEFAULT_PROVIDERS: NotificationProvider[] = [
  new ResendEmailProvider(),
  new InAppNotificationProvider(),
  new WebPushProvider(),
  new WhatsAppStubProvider(),
];

export function resolveEnabledChannels(
  recipient: NotificationRecipient,
  requestedChannels: NotificationChannel[] = ["email", "in_app", "push", "whatsapp"]
): NotificationChannel[] {
  return requestedChannels.filter((ch) => {
    if (ch === "whatsapp" && !SHOP_CONFIG.notifications.whatsappEnabled) {
      return false;
    }
    if (!recipient.prefs) {
      return ch !== "whatsapp";
    }
    return recipient.prefs[ch] ?? (ch !== "whatsapp");
  });
}

/**
 * Pure helper to determine whether an appointment falls inside a reminder target window.
 * e.g. for 24h reminder with 10-min cron cadence, triggers when time-to-start is in (23h40m, 24h05m].
 */
export function isWithinReminderWindow(
  startsAtIso: string,
  targetHoursBefore: number,
  now: Date = new Date(),
  windowWidthMinutes = 25
): boolean {
  const diffMin = (new Date(startsAtIso).getTime() - now.getTime()) / 60_000;
  const targetMin = targetHoursBefore * 60;
  return diffMin <= targetMin && diffMin > targetMin - windowWidthMinutes;
}

/**
 * Pure helper filtering out already-sent (appointmentId, reminderType, channel) tuples.
 */
export function filterUnsentChannels(
  enabledChannels: NotificationChannel[],
  alreadySent: { reminder_type: ReminderType; channel: NotificationChannel }[],
  reminderType: ReminderType
): NotificationChannel[] {
  const sentSet = new Set(
    alreadySent
      .filter((r) => r.reminder_type === reminderType)
      .map((r) => r.channel)
  );
  return enabledChannels.filter((ch) => !sentSet.has(ch));
}

export async function dispatchNotification(
  recipient: NotificationRecipient,
  payload: NotificationPayload,
  channels: NotificationChannel[] = ["email", "in_app", "push"],
  providers: NotificationProvider[] = DEFAULT_PROVIDERS
): Promise<NotificationSendResult[]> {
  const enabled = resolveEnabledChannels(recipient, channels);
  const activeProviders = providers.filter((p) => enabled.includes(p.channel));

  return Promise.all(
    activeProviders.map((provider) => provider.send(recipient, payload))
  );
}

/**
 * Sends a reminder with database-level deduplication via `reminders_sent`.
 * Inserts the dedup row first (or checks unique constraint) so concurrent cron runs
 * cannot send duplicate reminders.
 */
export async function sendReminderWithDedup(
  input: ReminderDispatchInput,
  providers: NotificationProvider[] = DEFAULT_PROVIDERS
): Promise<NotificationSendResult[]> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return [];
  }

  const admin = createSupabaseAdminClient();
  const enabled = resolveEnabledChannels(input.recipient, [
    "email",
    "in_app",
    "push",
    "whatsapp",
  ]);
  const results: NotificationSendResult[] = [];

  for (const channel of enabled) {
    const { error: dedupError } = await admin.from("reminders_sent").insert({
      appointment_id: input.appointmentId,
      reminder_type: input.reminderType,
      channel,
    });

    // Unique violation (23505) means this reminder+channel was already sent
    if (dedupError) {
      results.push({
        channel,
        delivered: false,
        skipped: true,
        reason: "Already sent (deduplicated)",
      });
      continue;
    }

    const provider = providers.find((p) => p.channel === channel);
    if (!provider) continue;

    const sendRes = await provider.send(input.recipient, input.payload);
    results.push(sendRes);
  }

  return results;
}

/**
 * Notifies all owner accounts (new booking, cancellation, etc.).
 */
export async function notifyOwners(payload: NotificationPayload): Promise<void> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return;
  }

  const admin = createSupabaseAdminClient();
  const { data: owners } = await admin
    .from("profiles")
    .select("id, full_name, email, notification_prefs")
    .eq("role", "owner")
    .is("deleted_at", null);

  for (const owner of owners ?? []) {
    await dispatchNotification(
      {
        userId: owner.id,
        email: owner.email,
        name: owner.full_name,
        prefs: owner.notification_prefs,
      },
      payload,
      ["email", "in_app", "push"]
    );
  }
}
