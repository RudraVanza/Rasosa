import type { Metadata } from "next";
import { getSessionContext } from "@/lib/auth/session";
import { getBookingCatalog } from "@/lib/booking/service";
import { BookingWizard } from "@/components/booking/BookingWizard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Book Appointment",
  description:
    "Reserve your haircut, beard trim, or groom package at Royal Cut Barbers.",
};

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string; barber?: string }>;
}) {
  const [params, catalog, session] = await Promise.all([
    searchParams,
    getBookingCatalog(),
    getSessionContext(),
  ]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-10">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[var(--accent-gold)]">
          Instant Online Reservation
        </p>
        <h1 className="font-display mt-2 text-4xl font-bold sm:text-5xl">
          Book Your Chair
        </h1>
      </div>

      <BookingWizard
        services={catalog.services}
        barbers={catalog.barbers}
        timezone={catalog.settings.timezone}
        bookingWindowDays={catalog.settings.bookingWindowDays}
        initialServiceSlug={params.service}
        initialBarberSlug={params.barber}
        signedInUser={
          session
            ? {
                id: session.userId,
                email: session.email,
                fullName: session.profile?.full_name ?? "",
              }
            : null
        }
      />
    </main>
  );
}
