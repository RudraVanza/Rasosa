import * as webpush from "web-push";
import { SHOP_CONFIG } from "@/config/shop";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  NotificationPayload,
  NotificationProvider,
  NotificationRecipient,
  NotificationSendResult,
} from "./types";

function hasSupabaseAdminEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export class ResendEmailProvider implements NotificationProvider {
  readonly channel = "email" as const;

  async send(
    recipient: NotificationRecipient,
    payload: NotificationPayload
  ): Promise<NotificationSendResult> {
    if (!recipient.email) {
      return { channel: this.channel, delivered: false, skipped: true, reason: "No recipient email" };
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return {
        channel: this.channel,
        delivered: false,
        skipped: true,
        reason: "RESEND_API_KEY not configured",
      };
    }

    const from =
      process.env.RESEND_FROM_EMAIL ??
      `${SHOP_CONFIG.name} <onboarding@resend.dev>`;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [recipient.email],
        subject: payload.title,
        html:
          payload.html ??
          `<div style="font-family:sans-serif;max-width:560px;margin:auto;padding:24px;background:#0B0B0C;color:#F5F2EB;border:1px solid #C89B54;border-radius:12px;">
            <p style="color:#C89B54;letter-spacing:2px;font-size:11px;text-transform:uppercase;margin:0;">${SHOP_CONFIG.name}</p>
            <h2 style="margin:12px 0 8px;">${payload.title}</h2>
            <p style="color:#B5AFA3;line-height:1.6;">${payload.body}</p>
          </div>`,
      }),
    });

    if (!res.ok) {
      return {
        channel: this.channel,
        delivered: false,
        reason: `Resend HTTP ${res.status}`,
      };
    }

    return { channel: this.channel, delivered: true };
  }
}

export class InAppNotificationProvider implements NotificationProvider {
  readonly channel = "in_app" as const;

  async send(
    recipient: NotificationRecipient,
    payload: NotificationPayload
  ): Promise<NotificationSendResult> {
    if (!recipient.userId || !hasSupabaseAdminEnv()) {
      return { channel: this.channel, delivered: false, skipped: true, reason: "No userId or DB" };
    }

    const admin = createSupabaseAdminClient();
    const { error } = await admin.from("notifications").insert({
      user_id: recipient.userId,
      type: payload.type,
      title: payload.title,
      body: payload.body,
      metadata: {
        ...(payload.metadata ?? {}),
        ...(payload.url ? { url: payload.url } : {}),
      },
    });

    if (error) {
      return { channel: this.channel, delivered: false, reason: error.message };
    }

    return { channel: this.channel, delivered: true };
  }
}

export class WebPushProvider implements NotificationProvider {
  readonly channel = "push" as const;

  private ensureVapidConfigured(): boolean {
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    const subject = process.env.VAPID_SUBJECT ?? `mailto:${SHOP_CONFIG.email}`;
    if (!publicKey || !privateKey) return false;
    webpush.setVapidDetails(subject, publicKey, privateKey);
    return true;
  }

  async send(
    recipient: NotificationRecipient,
    payload: NotificationPayload
  ): Promise<NotificationSendResult> {
    if (!recipient.userId || !hasSupabaseAdminEnv()) {
      return { channel: this.channel, delivered: false, skipped: true, reason: "No userId or DB" };
    }

    if (!this.ensureVapidConfigured()) {
      return { channel: this.channel, delivered: false, skipped: true, reason: "VAPID keys not set" };
    }

    const admin = createSupabaseAdminClient();
    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("user_id", recipient.userId);

    if (!subs || subs.length === 0) {
      return { channel: this.channel, delivered: false, skipped: true, reason: "No push subscriptions" };
    }

    let deliveredCount = 0;
    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify({
            title: payload.title,
            body: payload.body,
            url: payload.url ?? "/account",
          })
        );
        deliveredCount += 1;
      } catch (err: unknown) {
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode: number }).statusCode)
            : 0;
        // Prune expired or revoked browser push endpoints
        if (statusCode === 404 || statusCode === 410) {
          await admin.from("push_subscriptions").delete().eq("id", sub.id);
        }
      }
    }

    return {
      channel: this.channel,
      delivered: deliveredCount > 0,
      ...(deliveredCount === 0 ? { reason: "All push deliveries failed" } : {}),
    };
  }
}

/**
 * WhatsApp stays stubbed until Phase 7 email & in-app are verified
 * and WhatsApp Cloud API / Twilio credentials are configured.
 */
export class WhatsAppStubProvider implements NotificationProvider {
  readonly channel = "whatsapp" as const;

  async send(
    recipient: NotificationRecipient,
    payload: NotificationPayload
  ): Promise<NotificationSendResult> {
    const providerMode = process.env.WHATSAPP_PROVIDER ?? "stub";
    if (!SHOP_CONFIG.notifications.whatsappEnabled || providerMode === "stub") {
      return {
        channel: this.channel,
        delivered: false,
        skipped: true,
        reason: `WhatsApp stubbed (target: ${recipient.phone ?? "none"}, title: ${payload.title})`,
      };
    }

    return {
      channel: this.channel,
      delivered: false,
      skipped: true,
      reason: "WhatsApp Cloud API credentials missing",
    };
  }
}
