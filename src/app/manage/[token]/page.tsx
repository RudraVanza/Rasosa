import type { Metadata } from "next";
import Link from "next/link";
import { getManagedAppointment } from "@/lib/booking/service";
import { ManageBookingClient } from "@/components/booking/ManageBookingClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Manage Appointment",
  description: "View, reschedule, or cancel your Royal Cut Barbers booking.",
};

export default async function ManageBookingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const booking = await getManagedAppointment(token);

  return (
    <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      {!booking ? (
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-10 text-center">
          <h1 className="font-display text-3xl font-bold">Booking Not Found</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            This secure booking link may be invalid or expired.
          </p>
          <Link
            href="/book"
            className="mt-6 inline-block text-xs font-semibold uppercase tracking-widest text-[var(--accent-gold)] underline"
          >
            Book a New Appointment
          </Link>
        </div>
      ) : (
        <ManageBookingClient token={token} initialBooking={booking} />
      )}
    </main>
  );
}
