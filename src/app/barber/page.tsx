import type { Metadata } from "next";
import { Scissors } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { BarberScheduleClient } from "@/components/dashboard/BarberScheduleClient";
import type { Appointment } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Barber Schedule",
  description: "Staff portal showing only appointments assigned to you.",
};

export default async function BarberPortalPage() {
  const session = await requireRole(["barber", "owner"], "/barber");
  const supabase = await createSupabaseServerClient();

  const { data: barberRow } = await supabase
    .from("barbers")
    .select("id, name, title")
    .eq("profile_id", session.userId)
    .maybeSingle();

  let appointments: Appointment[] = [];
  if (barberRow) {
    const { data } = await supabase
      .from("appointments")
      .select("*")
      .eq("barber_id", barberRow.id)
      .order("starts_at", { ascending: true })
      .limit(50);
    appointments = (data ?? []) as Appointment[];
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[var(--accent-gold)]">
            Staff Portal
          </p>
          <h1 className="font-display mt-2 text-4xl font-bold">
            {barberRow ? `${barberRow.name}'s Schedule` : "Barber Schedule"}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Scoped via Row Level Security to your assigned appointments only.
          </p>
        </div>
        <Scissors className="h-8 w-8 text-[var(--accent-gold)]" />
      </div>

      {!barberRow ? (
        <div className="mt-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8 text-center text-sm text-[var(--text-secondary)]">
          Your user profile is not linked to a barber record yet. Ask the owner to link <code>barbers.profile_id</code> to your user ID.
        </div>
      ) : (
        <BarberScheduleClient initialAppointments={appointments} />
      )}
    </main>
  );
}
