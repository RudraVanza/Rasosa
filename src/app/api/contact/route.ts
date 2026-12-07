import { NextResponse } from "next/server";
import { contactInquirySchema } from "@/lib/validation/contact";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyTurnstileToken } from "@/lib/security/turnstile";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`contact:${ip}`, 5, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many messages. Please wait a minute before trying again." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = contactInquirySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid form submission", issues: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    // Honeypot triggered — silently accept to avoid tipping off bots
    if (parsed.data.companyWebsite && parsed.data.companyWebsite.length > 0) {
      return NextResponse.json({ ok: true });
    }

    const turnstile = await verifyTurnstileToken(body.turnstileToken, ip);
    if (!turnstile.ok) {
      return NextResponse.json(
        { error: "Bot verification failed. Please try again." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: "Thank you for reaching out. Our desk will reply shortly.",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process your message right now." },
      { status: 400 }
    );
  }
}
