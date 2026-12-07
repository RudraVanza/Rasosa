import { NextResponse } from "next/server";
import { guestOtpRequestSchema } from "@/lib/validation/booking";
import { createGuestEmailOtpChallenge } from "@/lib/booking/tokens";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyTurnstileToken } from "@/lib/security/turnstile";
import { SHOP_CONFIG } from "@/config/shop";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`booking-otp:${ip}`, 5, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Too many code requests. Try again in ${limit.retryAfterSec}s.`,
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = guestOtpRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 }
      );
    }

    if (parsed.data.companyWebsite && parsed.data.companyWebsite.length > 0) {
      return NextResponse.json({ ok: true, challengeToken: "noop" });
    }

    const turnstile = await verifyTurnstileToken(body.turnstileToken, ip);
    if (!turnstile.ok) {
      return NextResponse.json(
        { error: "Bot verification failed. Please refresh and try again." },
        { status: 400 }
      );
    }

    const { otpCode, challengeToken } = createGuestEmailOtpChallenge(
      parsed.data.email
    );

    const resendKey = process.env.RESEND_API_KEY;
    if (resendKey) {
      const fromEmail =
        process.env.RESEND_FROM_EMAIL ??
        `${SHOP_CONFIG.name} <onboarding@resend.dev>`;

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [parsed.data.email],
          subject: `${otpCode} is your ${SHOP_CONFIG.name} verification code`,
          html: `<p>Your 6-digit booking verification code is <strong>${otpCode}</strong>. It expires in 10 minutes.</p>`,
        }),
      });

      if (!res.ok) {
        return NextResponse.json(
          { error: "Unable to deliver verification email right now." },
          { status: 502 }
        );
      }

      return NextResponse.json({
        ok: true,
        challengeToken,
        delivery: "email",
      });
    }

    // Local preview fallback when RESEND_API_KEY is not configured
    const isProd = process.env.NODE_ENV === "production";
    return NextResponse.json({
      ok: true,
      challengeToken,
      delivery: "preview",
      ...(isProd ? {} : { previewOtpHint: otpCode }),
    });
  } catch {
    return NextResponse.json(
      { error: "Could not send verification code." },
      { status: 400 }
    );
  }
}
