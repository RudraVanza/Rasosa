import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { SHOP_CONFIG } from "@/config/shop";
import {
  addDaysToDateString,
  getZonedDateString,
  zonedWallTimeToUtc,
} from "@/lib/booking/timezone";
import { OwnerDashboardClient } from "@/components/dashboard/OwnerDashboardClient";
import type { Barber, Service, ShopSettings } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Owner Dashboard",
  description: "Owner operations center for Royal Cut Barbers.",
};

export default async function AdminPage() {
  await requireRole(["owner"], "/admin");

  const admin = createSupabaseAdminClient();
  const todayStr = getZonedDateString(new Date(), SHOP_CONFIG.timezone);
  const startUtc = zonedWallTimeToUtc(todayStr, "00:00", SHOP_CONFIG.timezone);
  const endUtc = zonedWallTimeToUtc(
    addDaysToDateString(todayStr, 1),
    "00:00",
    SHOP_CONFIG.timezone
  );

  const [apptsRes, servicesRes, barbersRes, settingsRes, timeOffRes] =
    await Promise.all([
      admin
        .from("appointments")
        .select(
          "*, barbers(id, name, title), profiles!appointments_customer_id_fkey(id, full_name, email, phone, no_show_count, requires_owner_approval), appointment_services(service_name, duration_min, price_inr)"
        )
        .gte("starts_at", startUtc.toISOString())
        .lt("starts_at", endUtc.toISOString())
        .order("starts_at", { ascending: true }),
      admin.from("services").select("*").is("deleted_at", null).order("sort_order"),
      admin.from("barbers").select("*").is("deleted_at", null).order("sort_order"),
      admin.from("shop_settings").select("*").eq("id", 1).maybeSingle(),
      admin
        .from("time_off")
        .select("*")
        .order("starts_at", { ascending: false })
        .limit(30),
    ]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <OwnerDashboardClient
        initialAppointments={apptsRes.data ?? []}
        initialServices={(servicesRes.data ?? []) as Service[]}
        initialBarbers={(barbersRes.data ?? []) as Barber[]}
        initialSettings={(settingsRes.data as ShopSettings | null) ?? null}
        initialTimeOff={timeOffRes.data ?? []}
      />
    </main>
  );
}
