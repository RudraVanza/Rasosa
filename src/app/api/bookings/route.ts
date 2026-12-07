import { NextResponse } from "next/server";
import { createBookingSchema } from "@/lib/validation/booking";
import { getSessionContext } from "@/lib/auth/session";
import { createAtomicBooking } from "@/lib/booking/service";
import {
  generateManageToken,
  verifyGuestEmailOtpChallenge,
} from "@/lib/booking/tokens";
import { buildGoogleCalendarUrl, buildIcsContent } from "@/lib/calendar/ics";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { dispatchNotification, notifyOwners } from "@/lib/notifications/dispatcher";
import { SHOP_CONFIG } from "@/config/shop";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`book:${ip}`, 10, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Too many booking requests. Please wait ${limit.retryAfterSec}s.`,
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = createBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check your booking details.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    if (parsed.data.companyWebsite && parsed.data.companyWebsite.length > 0) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const session = await getSessionContext();
    const isGuest = !session;

    if (isGuest) {
      if (!parsed.data.guestName || !parsed.data.guestEmail) {
        return NextResponse.json(
          { error: "Guest name and email are required." },
          { status: 400 }
        );
      }
      if (!parsed.data.guestOtpCode || !parsed.data.guestChallengeToken) {
        return NextResponse.json(
          { error: "Please verify your email with the 6-digit OTP code." },
          { status: 400 }
        );
      }

      const otpCheck = verifyGuestEmailOtpChallenge(
        parsed.data.guestEmail,
        parsed.data.guestOtpCode,
        parsed.data.guestChallengeToken
      );

      if (!otpCheck.valid) {
        return NextResponse.json(
          { error: otpCheck.reason ?? "Invalid verification code." },
          { status: 400 }
        );
      }
    }

    const { rawToken, tokenHash } = generateManageToken();

    const result = await createAtomicBooking({
      customerId: session?.userId ?? null,
      guestName: isGuest ? parsed.data.guestName ?? null : null,
      guestPhone: isGuest ? parsed.data.guestPhone || null : null,
      guestEmail: isGuest ? parsed.data.guestEmail ?? null : null,
      barberId: parsed.data.barberId,
      serviceIds: parsed.data.serviceIds,
      startsAtUtc: parsed.data.startsAtUtc,
      couponCode: parsed.data.couponCode,
      giftCardCode: parsed.data.giftCardCode,
      notes: parsed.data.notes,
      manageTokenHash: tokenHash,
      source: "web",
    });

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;
    const manageUrl = `${appUrl}/manage/${rawToken}`;

    const calendarEvent = {
      id: result.appointmentId,
      title: `${SHOP_CONFIG.name} — ${result.serviceNames.join(", ")}`,
      description: `Barber: ${result.assignedBarberName}\nPay at Shop: ₹${result.finalPriceInr}\nManage booking: ${manageUrl}`,
      startsAtUtc: result.startsAtUtc,
      endsAtUtc: result.endsAtUtc,
    };

    const localTime = new Date(result.startsAtUtc).toLocaleString("en-IN", {
      timeZone: SHOP_CONFIG.timezone,
      dateStyle: "medium",
      timeStyle: "short",
    });

    // Fire confirmation & owner alerts without blocking the response on optional channels
    void dispatchNotification(
      {
        userId: session?.userId ?? null,
        email: session?.email ?? parsed.data.guestEmail ?? null,
        phone: session?.profile?.phone ?? parsed.data.guestPhone ?? null,
        name: session?.profile?.full_name ?? parsed.data.guestName ?? "Guest",
        prefs: session?.profile?.notification_prefs ?? null,
      },
      {
        type: "booking_confirmation",
        title: `Booking Confirmed — ${SHOP_CONFIG.name}`,
        body: `Your ${result.serviceNames.join(", ")} with ${result.assignedBarberName} is set for ${localTime}. Manage anytime: ${manageUrl}`,
        url: "/account",
      }
    );

    void notifyOwners({
      type: "owner_new_booking",
      title: "New Booking Received",
      body: `${session?.profile?.full_name ?? parsed.data.guestName ?? "Guest"} booked ${result.serviceNames.join(", ")} with ${result.assignedBarberName} on ${localTime}.`,
      url: "/admin",
    });

    return NextResponse.json({
      ok: true,
      booking: {
        ...result,
        manageToken: rawToken,
        manageUrl: `/manage/${rawToken}`,
        icsContent: buildIcsContent(calendarEvent),
        googleCalendarUrl: buildGoogleCalendarUrl(calendarEvent),
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Booking failed.";
    if (msg === "SLOT_TAKEN") {
      return NextResponse.json(
        {
          code: "SLOT_TAKEN",
          error:
            "That slot was just booked by someone else. Please pick another time.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
