import { NextResponse } from "next/server";
import {
  cancelManagedAppointment,
  getManagedAppointment,
  rescheduleManagedAppointment,
} from "@/lib/booking/service";
import { notifyWaitlistForOpening } from "@/lib/booking/waitlist";
import {
  manageCancelSchema,
  manageRescheduleSchema,
} from "@/lib/validation/booking";
import { notifyOwners } from "@/lib/notifications/dispatcher";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const booking = await getManagedAppointment(token);
  if (!booking) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404 });
  }
  return NextResponse.json({ booking });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const body = await request.json();
  const parsed = manageRescheduleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid new slot time." }, { status: 400 });
  }

  const res = await rescheduleManagedAppointment(token, parsed.data.startsAtUtc);
  if (!res.ok) {
    return NextResponse.json(
      { error: res.error },
      { status: res.status ?? 400 }
    );
  }

  void notifyOwners({
    type: "owner_booking_rescheduled",
    title: "Appointment Rescheduled",
    body: `A booking was rescheduled to ${new Date(
      parsed.data.startsAtUtc
    ).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}.`,
    url: "/admin",
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  let reason: string | undefined;
  try {
    const body = await request.json();
    const parsed = manageCancelSchema.safeParse(body);
    if (parsed.success) reason = parsed.data.reason;
  } catch {
    // Optional body
  }

  const details = await getManagedAppointment(token);
  const res = await cancelManagedAppointment(token, reason);
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 400 });
  }

  if (details) {
    void notifyWaitlistForOpening(details.startsAtUtc, details.barberId);
  }

  void notifyOwners({
    type: "owner_booking_cancelled",
    title: "Appointment Cancelled",
    body: reason
      ? `A client cancelled their appointment (${reason}).`
      : "A client cancelled their appointment.",
    url: "/admin",
  });

  return NextResponse.json({ ok: true });
}
