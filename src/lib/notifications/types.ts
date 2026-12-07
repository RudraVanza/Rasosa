import type { NotificationChannel, ReminderType } from "@/types/database";

export interface NotificationRecipient {
  userId?: string | null;
  email?: string | null;
  phone?: string | null;
  name?: string | null;
  prefs?: Partial<Record<NotificationChannel, boolean>> | null;
}

export interface NotificationPayload {
  type: string;
  title: string;
  body: string;
  html?: string;
  url?: string;
  metadata?: Record<string, unknown>;
}

export interface NotificationSendResult {
  channel: NotificationChannel;
  delivered: boolean;
  skipped?: boolean;
  reason?: string;
}

/**
 * Single swappable provider interface for Email, In-App, Web Push, and WhatsApp.
 */
export interface NotificationProvider {
  readonly channel: NotificationChannel;
  send(
    recipient: NotificationRecipient,
    payload: NotificationPayload
  ): Promise<NotificationSendResult>;
}

export interface ReminderDispatchInput {
  appointmentId: string;
  reminderType: ReminderType;
  recipient: NotificationRecipient;
  payload: NotificationPayload;
}
